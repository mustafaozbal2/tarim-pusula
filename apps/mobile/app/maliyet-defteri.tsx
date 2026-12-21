import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MALIYET_KATEGORILERI, maliyetKategorisi } from '@tarim/agro-core';
import {
  Button,
  Card,
  Chip,
  colors,
  Durum,
  FormAlani,
  fontFamily,
  fontSize,
  SekmeAnahtari,
} from '@tarim/ui';
import type { MaliyetDefteriDto, MaliyetTarlalarDto } from '../src/api/client';
import { Screen } from '../src/components/Screen';
import { BosDurum } from '../src/components/BosDurum';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { gunTr } from '../src/haftalik/view';
import { withDeadline } from '../src/load/deadline';
import { halCumlesi, raporHtml, tl, tutarOku, verimKilo } from '../src/maliyet/view';
import { listen } from '../src/pusula/voice';
import { api } from '../src/session';
import { hedefRef } from '../src/tanitim/hedef';

type Tur = 'gider' | 'gelir';

const bugunStr = () => {
  const d = new Date(Date.now() + 3 * 3_600_000);
  return d.toISOString().slice(0, 10);
};
const dunStr = () => new Date(Date.now() + 3 * 3_600_000 - 86_400_000).toISOString().slice(0, 10);

/**
 * Çiftçi Maliyet Defteri: tarla ve sezon başına gider/gelir, kâr-zarar, dekar ve kilo maliyeti (başa baş fiyatı),
 * hal fiyatıyla karşılaştırma ve sezon raporu (PDF). Kayıt elle ya da sesle ("2 dekara gübre attım 4.200 lira")
 * girilir; sesle gelen kayıt kaydedilmeden önce ekranda gösterilir.
 */
export default function MaliyetDefteri() {
  const [sezon, setSezon] = useState<string>(bugunStr().slice(0, 4));
  const [secim, setSecim] = useState<string | null>(null); // null: tüm tarlalar, 'genel': tarlasız
  const [genel, setGenel] = useState<MaliyetTarlalarDto | null>(null);
  const [defter, setDefter] = useState<MaliyetDefteriDto | null>(null);
  const [failed, setFailed] = useState(false);
  const [formAcik, setFormAcik] = useState(false);
  const [raporHata, setRaporHata] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [g, d] = await Promise.all([
        withDeadline(api.maliyetTarlalar(sezon)),
        withDeadline(api.maliyet({ sezon, field: secim ?? undefined })),
      ]);
      setGenel(g);
      setDefter(d);
    } catch {
      setFailed(true);
    }
  }, [sezon, secim]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const sil = async (id: string) => {
    await api.maliyetSil(id).catch(() => undefined);
    void load();
  };

  const rapor = async () => {
    if (!defter) return;
    try {
      const Print = await import('expo-print');
      const Sharing = await import('expo-sharing');
      const { uri } = await Print.printToFileAsync({
        html: raporHtml(defter, (k) => maliyetKategorisi(k)?.ad ?? k, bugunStr()),
      });
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Sezon raporu' });
    } catch {
      setRaporHata(true);
    }
  };

  const o = defter?.ozet;
  return (
    <Screen title="Maliyet defteri">
      <Text style={styles.small}>Masrafını ve satışını yaz; kâr-zararını gör.</Text>

      {genel ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.araziSerit}
          ref={hedefRef('maliyet.tarla')}
        >
          <AraziKarti
            ad="Tüm tarlalar"
            alt={`${genel.tarlalar.length} tarla`}
            net={genel.genel.net}
            secili={secim === null}
            onPress={() => setSecim(null)}
          />
          {genel.tarlalar.map((t) => (
            <AraziKarti
              key={t.id}
              ad={t.name}
              alt={[t.cropName, t.area ? `${t.area.toLocaleString('tr-TR')} dönüm` : null]
                .filter(Boolean)
                .join(' · ')}
              net={t.kayit ? t.net : null}
              secili={secim === t.id}
              onPress={() => setSecim(t.id)}
            />
          ))}
          {genel.tarlasiz.kayit ? (
            <AraziKarti
              ad="Tarlasız kayıtlar"
              alt={`${genel.tarlasiz.kayit} kayıt`}
              net={genel.tarlasiz.net}
              secili={secim === 'genel'}
              onPress={() => setSecim('genel')}
            />
          ) : null}
        </ScrollView>
      ) : null}
      {defter && defter.sezonlar.length > 1 ? (
        <View style={styles.chipler}>
          {defter.sezonlar.map((s) => (
            <Chip
              key={s}
              label={`${s} sezonu`}
              selected={s === sezon}
              onPress={() => setSezon(s)}
            />
          ))}
        </View>
      ) : null}

      {!defter && !failed ? <Iskelet /> : null}
      {failed ? <YuklemeHatasi onRetry={() => void load()} /> : null}

      {defter && o ? (
        <>
          <Card style={styles.card} ref={hedefRef('maliyet.ozet')}>
            <Text style={styles.ad}>
              {defter.tarla
                ? defter.tarla.name
                : secim === 'genel'
                  ? 'Tarlasız kayıtlar'
                  : 'Tüm tarlalar'}{' '}
              · {defter.sezon}
            </Text>
            <View style={styles.ozetSatir}>
              <Kutu ad="Gider" deger={tl(o.toplamGider)} renk={colors.brick} />
              <Kutu ad="Gelir" deger={tl(o.toplamGelir)} renk={colors.forest} />
              <Kutu
                ad={o.net >= 0 ? 'Kâr' : 'Zarar'}
                deger={tl(Math.abs(o.net))}
                renk={o.net >= 0 ? colors.forest : colors.brick}
              />
            </View>
            {o.dekarBasiGider !== null ? (
              <Text style={styles.body}>Dönüm başına masraf: {tl(o.dekarBasiGider)}</Text>
            ) : null}
            {o.kiloMaliyeti !== null ? (
              <Text style={styles.body}>
                Kilo maliyetiniz: {tl(o.kiloMaliyeti)}/kg
                {o.verimKaynagi === 'tahmin' ? ' (beklenen verime göre)' : ''}. Bu fiyatın altında
                satarsanız zarar edersiniz.
              </Text>
            ) : defter.tarla ? (
              <Text style={styles.small}>
                Kilo maliyetini görmek için satış kaydı girin ya da aşağıya beklenen verimi yazın.
              </Text>
            ) : null}
            {halCumlesi(defter) ? (
              <Text
                style={[
                  styles.body,
                  {
                    color:
                      defter.hal?.karsilastirma?.durum === 'zarar' ? colors.brick : colors.forest,
                  },
                ]}
              >
                {halCumlesi(defter)}
              </Text>
            ) : null}
            {defter.hal ? (
              <Text style={styles.small}>
                Hal fiyatı kaynağı: {defter.hal.kaynak}, {gunTr(defter.hal.tarih)}. Hal fiyatı
                toptan fiyattır; elinize geçen fiyat komisyon ve nakliye kadar düşüktür.
              </Text>
            ) : defter.tarla?.cropId ? (
              <Text style={styles.small}>Bu ürün için güncel hal fiyatı bulunamadı.</Text>
            ) : null}
          </Card>

          {defter.tarla ? <VerimAlani defter={defter} onKaydet={() => void load()} /> : null}

          <View style={styles.dugmeler}>
            <Button
              label="Kayıt ekle"
              onPress={() => setFormAcik((x) => !x)}
              testID="maliyet-ekle"
            />
            <Button label="Sezon raporu (PDF)" variant="secondary" onPress={() => void rapor()} />
          </View>
          {raporHata ? (
            <Durum
              kind="hata"
              text="Rapor bu telefonda hazırlanamadı. Uygulamayı güncelleyip yeniden deneyin."
            />
          ) : null}
          {formAcik ? (
            <KayitFormu
              fieldId={secim && secim !== 'genel' ? secim : null}
              sezon={sezon}
              onBitti={() => {
                setFormAcik(false);
                void load();
              }}
            />
          ) : null}

          {o.kategoriler.length ? (
            <>
              <Text style={styles.baslik}>Nereye harcadınız</Text>
              <Card style={styles.card}>
                {o.kategoriler.map((k) => (
                  <View key={`${k.tur}-${k.kod}`} style={{ gap: 3 }}>
                    <View style={styles.satir}>
                      <Text style={[styles.body, { flex: 1 }]}>
                        {k.tur === 'gelir' ? 'Gelir: ' : ''}
                        {k.ad}
                      </Text>
                      <Text style={styles.body}>
                        {tl(k.tutar)} · %{k.pay.toLocaleString('tr-TR')}
                      </Text>
                    </View>
                    <View style={styles.bar}>
                      <View
                        style={[
                          styles.barDolu,
                          {
                            width: `${Math.max(2, Math.min(100, k.pay))}%`,
                            backgroundColor: k.tur === 'gider' ? colors.brick : colors.forest,
                          },
                        ]}
                      />
                    </View>
                  </View>
                ))}
              </Card>
            </>
          ) : null}

          <Text style={styles.baslik}>Kayıtlar</Text>
          {defter.kayitlar.length === 0 ? (
            <BosDurum
              baslik="Bu sezon için henüz kayıt yok"
              metin="Masrafını ve satışını yazdıkça kâr-zararını, dekar ve kilo başına maliyetini hesaplarım."
              adimlar={[
                'Kayıt ekle düğmesiyle gübre, ilaç, işçilik gibi masrafını yaz.',
                'Hasat sonrası satışını gelir olarak ekle.',
                'Başa baş fiyatını Pazar fiyatıyla karşılaştır; ne zaman satacağına karar ver.',
              ]}
              ornek={{
                baslik: 'Örnek sezon: 40 dekar Antep fıstığı',
                satirlar: [
                  'Gider 21.000 TL · Gelir 62.000 TL · Kâr 41.000 TL',
                  'Dekar maliyeti 525 TL',
                ],
              }}
              testID="maliyet-bos"
            />
          ) : null}
          <View style={styles.liste}>
            {defter.kayitlar.map((k) => (
              <KayitSatiri key={k.id} k={k} onSil={() => void sil(k.id)} />
            ))}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

function AraziKarti({
  ad,
  alt,
  net,
  secili,
  onPress,
}: {
  ad: string;
  alt: string;
  net: number | null;
  secili: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: secili }}
      accessibilityLabel={ad}
      onPress={onPress}
      style={({ pressed }) => [
        styles.arazi,
        secili && styles.araziSecili,
        pressed && { transform: [{ scale: 1.04 }] },
      ]}
    >
      <Text style={[styles.araziAd, secili && styles.araziAdSecili]} numberOfLines={1}>
        {ad}
      </Text>
      {alt ? (
        <Text style={[styles.small, secili && styles.araziAltSecili]} numberOfLines={1}>
          {alt}
        </Text>
      ) : null}
      {net !== null ? (
        <Text
          style={[
            styles.araziNet,
            { color: secili ? '#FFFFFF' : net >= 0 ? colors.forest : colors.brick },
          ]}
        >
          {net >= 0 ? 'Kâr ' : 'Zarar '}
          {tl(Math.abs(net))}
        </Text>
      ) : (
        <Text style={[styles.small, secili && styles.araziAltSecili]}>Kayıt yok</Text>
      )}
    </Pressable>
  );
}

function Kutu({ ad, deger, renk }: { ad: string; deger: string; renk: string }) {
  return (
    <View style={styles.kutu}>
      <Text style={styles.small}>{ad}</Text>
      <Text style={[styles.kutuDeger, { color: renk }]}>{deger}</Text>
    </View>
  );
}

function KayitSatiri({
  k,
  onSil,
}: {
  k: MaliyetDefteriDto['kayitlar'][number];
  onSil: () => void;
}) {
  const [emin, setEmin] = useState(false);
  return (
    <Card style={styles.satirKart}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.body}>{maliyetKategorisi(k.kategori)?.ad ?? k.kategori}</Text>
        <Text style={styles.small}>
          {gunTr(k.tarih)}
          {k.miktar ? ` · ${k.miktar.toLocaleString('tr-TR')} ${k.birim ?? 'kg'}` : ''}
          {k.aciklama ? ` · ${k.aciklama}` : ''}
        </Text>
      </View>
      <Text style={[styles.ad, { color: k.tur === 'gider' ? colors.brick : colors.forest }]}>
        {k.tur === 'gider' ? '-' : '+'}
        {tl(k.tutar)}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={emin ? 'Silmeyi onayla' : 'Sil'}
        onPress={() => (emin ? onSil() : setEmin(true))}
        style={styles.sil}
      >
        <Text style={[styles.small, { color: colors.brick }]}>
          {emin ? 'Emin misiniz? Sil' : 'Sil'}
        </Text>
      </Pressable>
    </Card>
  );
}

function VerimAlani({ defter, onKaydet }: { defter: MaliyetDefteriDto; onKaydet: () => void }) {
  const alan = defter.tarla?.area ?? null;
  // Çiftçi kilo kilo saymaz: ya toplam ton ya da dönüm başına kilo yazar; sunucuya toplam kilo gider.
  const [birim, setBirim] = useState<'ton' | 'donum'>(alan ? 'donum' : 'ton');
  const ilk = (kg: number | null | undefined) =>
    !kg ? '' : birim === 'ton' || !alan ? String(kg / 1000) : String(Math.round(kg / alan));
  const [v, setV] = useState(ilk(defter.verimKg));
  const [durum, setDurum] = useState<string | null>(null);
  useEffect(() => setV(ilk(defter.verimKg)), [defter.verimKg, birim]);
  const toplamKg = verimKilo(tutarOku(v), birim, alan);
  const kaydet = async () => {
    if (!toplamKg || !defter.tarla) return setDurum('Geçerli bir sayı yazın.');
    try {
      await api.maliyetVerim(defter.tarla.id, defter.sezon, toplamKg);
      setDurum('Kaydedildi.');
      onKaydet();
    } catch {
      setDurum('Kaydedilemedi; bağlantıyı kontrol edin.');
    }
  };
  return (
    <Card style={styles.card}>
      <Text style={styles.body}>Bu sezon ne kadar ürün bekliyorsun?</Text>
      {alan ? (
        <SekmeAnahtari
          options={[
            { key: 'donum', label: 'Dönüm başına kilo' },
            { key: 'ton', label: 'Toplam ton' },
          ]}
          value={birim}
          onChange={setBirim}
        />
      ) : null}
      <FormAlani
        label={birim === 'ton' || !alan ? 'Toplam (ton)' : `Dönüm başına (kg), ${alan} dönüm`}
        value={v}
        onChangeText={setV}
        keyboardType="numeric"
        placeholder={birim === 'ton' || !alan ? 'ör. 4' : 'ör. 350'}
      />
      {toplamKg ? (
        <Text style={styles.small}>
          Toplam {(toplamKg / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} ton ürün.
        </Text>
      ) : null}
      <Button label="Verimi kaydet" variant="secondary" onPress={() => void kaydet()} />
      {durum ? <Text style={styles.small}>{durum}</Text> : null}
    </Card>
  );
}

function KayitFormu({
  fieldId,
  sezon,
  onBitti,
}: {
  fieldId: string | null;
  sezon: string;
  onBitti: () => void;
}) {
  const [tur, setTur] = useState<Tur>('gider');
  const [kategori, setKategori] = useState('gubre');
  const [tutar, setTutar] = useState('');
  const [miktar, setMiktar] = useState('');
  const [aciklama, setAciklama] = useState('');
  const [tarih, setTarih] = useState(bugunStr());
  const [mesaj, setMesaj] = useState<string | null>(null);
  const [dinliyor, setDinliyor] = useState(false);
  const kategoriler = MALIYET_KATEGORILERI.filter((k) => k.tur === tur);

  const turSec = (t: Tur) => {
    setTur(t);
    setKategori(t === 'gider' ? 'gubre' : 'urun-satisi');
  };

  const sesle = async () => {
    setMesaj(null);
    setDinliyor(true);
    try {
      const r = await listen();
      if (r.kind !== 'text') {
        setMesaj(
          r.kind === 'unsupported'
            ? 'Bu telefonda sesle yazma yok; elle girin.'
            : r.kind === 'denied'
              ? 'Mikrofon izni verilmedi.'
              : 'Sizi duyamadım, yeniden deneyin.',
        );
        return;
      }
      const t = await api.maliyetSesten(r.text);
      setTur(t.tur);
      setKategori(t.kategori);
      if (t.tutar) setTutar(t.tutar.toLocaleString('tr-TR'));
      if (t.miktar) setMiktar(String(t.miktar * (t.birim === 'ton' ? 1000 : 1)));
      setAciklama(t.aciklama);
      setTarih(t.tarih);
      setMesaj(
        t.tam
          ? `Anladığım: "${r.text}". Kontrol edip kaydedin.`
          : `Anladığım: "${r.text}". Eksikleri tamamlayın.`,
      );
    } catch {
      setMesaj('Ses çözülemedi; elle girin.');
    } finally {
      setDinliyor(false);
    }
  };

  const kaydet = async () => {
    const n = tutarOku(tutar);
    if (!n) return setMesaj('Tutarı yazın (ör. 4.200).');
    const kg = kategori === 'urun-satisi' ? tutarOku(miktar) : null;
    try {
      await api.maliyetEkle({
        fieldId,
        tur,
        kategori,
        tutar: n,
        miktar: kg,
        birim: kg ? 'kg' : null,
        aciklama: aciklama.trim() || null,
        tarih: tarih.startsWith(sezon) ? tarih : `${sezon}-${tarih.slice(5)}`,
      });
      onBitti();
    } catch {
      setMesaj('Kaydedilemedi; bağlantıyı kontrol edin.');
    }
  };

  return (
    <Card style={styles.card} testID="maliyet-form">
      <Button
        label={dinliyor ? 'Dinliyorum…' : 'Sesle söyle'}
        variant="secondary"
        disabled={dinliyor}
        onPress={() => void sesle()}
      />
      <Text style={styles.small}>
        Örnek: "Bugün 2 dönüme gübre attım 4.200 lira" ya da "500 kilo domates sattım 6 bin lira".
      </Text>
      <SekmeAnahtari
        options={[
          { key: 'gider', label: 'Masraf' },
          { key: 'gelir', label: 'Gelir' },
        ]}
        value={tur}
        onChange={turSec}
      />
      <View style={styles.chipler}>
        {kategoriler.map((k) => (
          <Chip
            key={k.kod}
            label={k.ad}
            selected={kategori === k.kod}
            onPress={() => setKategori(k.kod)}
          />
        ))}
      </View>
      <FormAlani
        label="Tutar (TL)"
        value={tutar}
        onChangeText={setTutar}
        keyboardType="numeric"
        placeholder="ör. 4.200"
      />
      {kategori === 'urun-satisi' ? (
        <FormAlani
          label="Satılan miktar (kg)"
          value={miktar}
          onChangeText={setMiktar}
          keyboardType="numeric"
          placeholder="ör. 500"
        />
      ) : null}
      <FormAlani
        label="Not (isteğe bağlı)"
        value={aciklama}
        onChangeText={setAciklama}
        placeholder="ör. 3 çuval DAP"
      />
      <View style={styles.chipler}>
        <Chip label="Bugün" selected={tarih === bugunStr()} onPress={() => setTarih(bugunStr())} />
        <Chip label="Dün" selected={tarih === dunStr()} onPress={() => setTarih(dunStr())} />
        {tarih !== bugunStr() && tarih !== dunStr() ? <Chip label={gunTr(tarih)} selected /> : null}
      </View>
      {mesaj ? <Text style={styles.small}>{mesaj}</Text> : null}
      <Button label="Kaydet" onPress={() => void kaydet()} testID="maliyet-kaydet" />
    </Card>
  );
}

const styles = StyleSheet.create({
  liste: { gap: 8 },
  card: { gap: 8 },
  chipler: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  araziSerit: { gap: 8, paddingVertical: 4, paddingRight: 4 },
  arazi: {
    width: 150,
    gap: 2,
    padding: 10,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomWidth: 3,
    borderBottomColor: '#BFDCD7',
    shadowColor: '#0B3B3C',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  araziSecili: {
    backgroundColor: colors.forest,
    borderColor: colors.forest,
    borderBottomColor: '#14504F',
  },
  araziAd: { fontFamily: fontFamily.extrabold, fontSize: fontSize.body, color: colors.forest },
  araziAdSecili: { color: '#FFFFFF' },
  araziAltSecili: { color: '#DDF1EE' },
  araziNet: { fontFamily: fontFamily.bold, fontSize: fontSize.small },
  dugmeler: { gap: 8 },
  ozetSatir: { flexDirection: 'row', gap: 8 },
  kutu: { flex: 1, backgroundColor: colors.surface, borderRadius: 10, padding: 8, gap: 2 },
  kutuDeger: { fontFamily: fontFamily.extrabold, fontSize: fontSize.body },
  satir: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  satirKart: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
  barDolu: { height: 6, borderRadius: 3 },
  sil: { paddingHorizontal: 6, paddingVertical: 8 },
  baslik: {
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.body,
    color: colors.forest,
    marginTop: 8,
  },
  ad: { fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.forest },
  body: { fontFamily: fontFamily.semibold, fontSize: fontSize.body, color: colors.forest },
  small: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.textMuted },
});
