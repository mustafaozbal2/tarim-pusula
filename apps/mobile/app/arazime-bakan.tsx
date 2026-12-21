import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Button, Card, Chip, colors, Durum, fontFamily, fontSize, radius } from '@tarim/ui';
import type { FieldDto, HizmetBenimDto, HizmetKisiDto } from '../src/api/client';
import { ApiError } from '../src/api/client';
import { SayfaGorseli } from '../src/components/Gorsel';
import { GuvenliAlisveris } from '../src/components/GuvenliAlisveris';
import { SikayetDugmesi } from '../src/components/SikayetDugmesi';
import { adresAc, whatsappAdresi } from '../src/paylas/paylas';
import { Screen } from '../src/components/Screen';
import { BosDurum } from '../src/components/BosDurum';
import { SITE_ADRESI } from '../src/home/cizim';
import { paylasMenusu } from '../src/paylas/paylas';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import {
  ALET_ADI,
  bosForm,
  degistir,
  ekipmanSatiri,
  formuGonder,
  IS_ADI,
  islerSatiri,
  kartiForma,
  puanYazisi,
  telefonGoster,
  YARICAPLAR,
  yerSatiri,
  type FormDurumu,
} from '../src/hizmet/model';
import { withDeadline } from '../src/load/deadline';
import { expoLocation } from '../src/location/expoLocation';
import { kv } from '../src/offline/kvStore';
import { api } from '../src/session';
import { SELECTED } from '../src/today/load';

type Sekme = 'bul' | 'bakarim';

/** Telefonda arama ekranını açar. Web'de bağlantı tıklanır (sayfa gezinmesi takılı kalmasın). */
function telefonAc(t: string) {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const a = document.createElement('a');
    a.href = `tel:${t}`;
    a.click();
    return;
  }
  void Linking.openURL(`tel:${t}`);
}
const ALTIN = '#E0A21A';

/** 5 yıldız; `onSec` verilirse dokunulabilir (puan verme). */
function Yildizlar({
  deger,
  boyut = 18,
  onSec,
}: {
  deger: number;
  boyut?: number;
  onSec?: (n: number) => void;
}) {
  return (
    <View style={styles.yildizlar} accessibilityLabel={`5 üzerinden ${deger} yıldız`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const dolu = deger >= n - 0.25;
        const yildiz = (
          <Svg width={boyut} height={boyut} viewBox="0 0 24 24">
            <Path
              d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"
              fill={dolu ? ALTIN : 'none'}
              stroke={ALTIN}
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
          </Svg>
        );
        return onSec ? (
          <Pressable
            key={n}
            accessibilityRole="button"
            accessibilityLabel={`${n} yıldız`}
            onPress={() => onSec(n)}
            hitSlop={6}
            testID={`yildiz-${n}`}
            style={({ pressed }) => pressed && { transform: [{ scale: 1.2 }] }}
          >
            {yildiz}
          </Pressable>
        ) : (
          <View key={n}>{yildiz}</View>
        );
      })}
    </View>
  );
}

/** Bitişik iki düğme, ortada dik ayraç; seçili olan hafifçe yanar. */
function IkiliSecim({ deger, onDegis }: { deger: Sekme; onDegis: (s: Sekme) => void }) {
  const dugme = (k: Sekme, baslik: string, alt: string) => {
    const on = k === deger;
    return (
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={baslik}
        testID={`bakan-sekme-${k}`}
        onPress={() => onDegis(k)}
        style={({ pressed }) => [
          styles.ikiliDugme,
          on && styles.ikiliOn,
          pressed && { transform: [{ scale: 1.03 }] },
        ]}
      >
        <Text style={[styles.ikiliBaslik, on && styles.ikiliBaslikOn]}>{baslik}</Text>
        <Text style={[styles.ikiliAlt, on && styles.ikiliAltOn]}>{alt}</Text>
      </Pressable>
    );
  };
  return (
    <View style={styles.ikili}>
      {dugme('bul', 'Bakan Bul', 'Arazime biri baksın')}
      <View style={styles.ayrac} />
      {dugme('bakarim', 'Ben Bakarım', 'Traktörüm var, iş alırım')}
    </View>
  );
}

/** Yakındaki bir hizmet verenin kartı: ara, puan ver. */
function KisiKarti({
  k,
  fieldId,
  is,
  onPuanlandi,
}: {
  k: HizmetKisiDto;
  fieldId: string;
  is: string | null;
  onPuanlandi: () => void;
}) {
  const [aradi, setAradi] = useState(k.benimPuanim !== null);
  const [puanAcik, setPuanAcik] = useState(false);
  const [puan, setPuan] = useState(k.benimPuanim ?? 0);
  const [yorum, setYorum] = useState('');
  const [mesaj, setMesaj] = useState<string | null>(null);
  const ara = async (yol: 'tel' | 'whatsapp') => {
    try {
      const r = await api.hizmetIletisim(k.userId, { fieldId, ...(is ? { is } : {}) });
      setAradi(true);
      if (yol === 'tel') telefonAc(r.telefon);
      else
        adresAc(
          whatsappAdresi(
            r.telefon,
            `Merhaba ${k.ad}, Tarım Pusula'da Arazime Bakan kartını gördüm.${is ? ` ${IS_ADI[is] ?? ''} işi için` : ''} yazıyorum.`,
          ),
        );
    } catch (e) {
      setMesaj(e instanceof ApiError ? e.message : 'İnternet yok. Bağlantı gelince yeniden dene.');
    }
  };
  const gonder = async () => {
    if (puan < 1) return setMesaj('Önce yıldız seç.');
    try {
      await api.hizmetPuanla(k.userId, { puan, yorum: yorum.trim() || null });
      setPuanAcik(false);
      setMesaj('Puanın kaydedildi. Teşekkürler.');
      onPuanlandi();
    } catch (e) {
      setMesaj(e instanceof ApiError ? e.message : 'Gönderilemedi. Yeniden dene.');
    }
  };
  return (
    <Card style={styles.kisi} testID="bakan-kisi">
      <View style={styles.kisiUst}>
        <View style={styles.avatar}>
          <Text style={styles.avatarYazi}>{k.ad.trim().charAt(0).toLocaleUpperCase('tr-TR')}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.kisiAd}>{k.ad}</Text>
          <Text style={styles.kucuk}>{yerSatiri(k.yer, k.mesafeKm)}</Text>
          <View style={styles.puanSatir}>
            <Yildizlar deger={k.puan.ortalama ?? 0} boyut={15} />
            <Text style={styles.kucuk}>{puanYazisi(k.puan)}</Text>
          </View>
          <Text style={styles.kucuk}>{k.goruntulenme} kişi baktı</Text>
        </View>
      </View>
      <View style={styles.etiketler}>
        {k.isler.map((i) => (
          <View key={i} style={styles.etiket}>
            <Text style={styles.etiketYazi}>{IS_ADI[i] ?? i}</Text>
          </View>
        ))}
      </View>
      {ekipmanSatiri(k.ekipman) ? (
        <Text style={styles.govde}>{ekipmanSatiri(k.ekipman)}</Text>
      ) : null}
      {k.aciklama ? <Text style={styles.kucuk}>{k.aciklama}</Text> : null}
      {k.yorumlar.map((y, i) => (
        <View key={i} style={styles.yorum}>
          <Yildizlar deger={y.puan} boyut={12} />
          <Text style={styles.yorumYazi}>{y.yorum}</Text>
        </View>
      ))}
      <View style={styles.dugmeler}>
        <Button
          label={`Ara · ${telefonGoster(k.telefon)}`}
          onPress={() => void ara('tel')}
          style={{ flex: 1 }}
          testID="bakan-ara"
        />
      </View>
      <Button
        label="WhatsApp'tan yaz"
        variant="secondary"
        onPress={() => void ara('whatsapp')}
        testID="bakan-whatsapp"
      />
      {aradi ? (
        <Button
          label={k.benimPuanim ? 'Puanımı değiştir' : 'İş bitti mi? Puan ver'}
          variant="secondary"
          onPress={() => setPuanAcik(!puanAcik)}
          testID="bakan-puan-ac"
        />
      ) : null}
      {puanAcik ? (
        <View style={styles.puanKutu}>
          <Text style={styles.govde}>Yaptığı işi puanla</Text>
          <Yildizlar deger={puan} boyut={34} onSec={setPuan} />
          <TextInput
            value={yorum}
            onChangeText={setYorum}
            placeholder="Kısa yorum (isteğe bağlı): zamanında geldi mi, iş temiz miydi?"
            placeholderTextColor={colors.textMuted}
            maxLength={300}
            multiline
            style={styles.girdi}
            testID="bakan-yorum"
          />
          <Button label="Puanı gönder" onPress={() => void gonder()} testID="bakan-puan-gonder" />
        </View>
      ) : null}
      {mesaj ? <Text style={styles.mesaj}>{mesaj}</Text> : null}
      <SikayetDugmesi hedefTur="hizmet" hedefId={k.userId} />
    </Card>
  );
}

function BakanBul({ araziler }: { araziler: FieldDto[] }) {
  const router = useRouter();
  const konumlu = araziler.filter((f) => f.lat !== null && f.lon !== null);
  const [secili, setSecili] = useState<string | null>(null);
  const [is, setIs] = useState<string | null>(null);
  const [veri, setVeri] = useState<HizmetKisiDto[] | null | 'hata'>(null);
  const arazi = konumlu.find((f) => f.id === secili) ?? konumlu[0];
  const araziId = arazi?.id;

  const yukle = useCallback(async () => {
    if (!araziId) return;
    setVeri(null);
    try {
      const r = await withDeadline(api.hizmetYakin(araziId, is ?? undefined));
      setVeri(r.kisiler);
    } catch {
      setVeri('hata');
    }
  }, [araziId, is]);

  // Ana sayfada seçili arazi varsa o açılır.
  useEffect(() => {
    void kv.get(SELECTED).then((s) => {
      if (s) setSecili((x) => x ?? s);
    });
  }, []);
  useFocusEffect(
    useCallback(() => {
      void yukle();
    }, [yukle]),
  );

  if (!arazi)
    return (
      <Durum
        kind="bos"
        text="Önce arazini haritada işaretle; yakınındaki traktörlü çiftçileri ona göre bulalım."
        action={{ label: 'Arazi ekle', onPress: () => router.push('/tarla-ekle') }}
      />
    );
  return (
    <>
      <Text style={styles.baslik}>Hangi arazin için?</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.serit}
      >
        {konumlu.map((f) => (
          <Chip
            key={f.id}
            label={f.name}
            selected={f.id === arazi.id}
            onPress={() => setSecili(f.id)}
          />
        ))}
      </ScrollView>
      <Text style={styles.baslik}>Hangi iş?</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.serit}
      >
        <Chip label="Hepsi" selected={is === null} onPress={() => setIs(null)} />
        {Object.entries(IS_ADI).map(([k, ad]) => (
          <Chip
            key={k}
            label={ad}
            selected={is === k}
            onPress={() => setIs(k)}
            testID={`bakan-is-${k}`}
          />
        ))}
      </ScrollView>
      {veri === null ? <Iskelet rows={2} /> : null}
      {veri === 'hata' ? <YuklemeHatasi onRetry={() => void yukle()} /> : null}
      {Array.isArray(veri) && veri.length === 0 ? (
        <Card style={styles.bos} testID="bakan-bos">
          <BosDurum
            baslik={
              is
                ? `${arazi.name} çevresinde "${IS_ADI[is]}" yapan kayıtlı çiftçi henüz yok`
                : `${arazi.name} çevresinde kayıtlı hizmet veren henüz yok`
            }
            metin="Kart açıldıkça burada görünür. Şöyle çalışır:"
            adimlar={[
              'Traktörü, ekipmanı ya da işçiliği olan "Ben Bakarım" sekmesinden kartını açar.',
              'Arazisine bakacak biri arayan, "Bakan Bul" ile yakınındakileri uzaklığa göre görür ve arar.',
              'İş bitince puan verilir; puanı yüksek olan öne çıkar.',
            ]}
            ornek={{
              baslik: 'Ahmet U. · Çift sürme, Ekim',
              satirlar: ['4 km · 4,8 puan (12 oy)', 'Traktör var · hafta içi müsait'],
            }}
            eylemler={[
              {
                etiket: 'Köyündeki traktör sahibini davet et',
                onPress: () =>
                  void paylasMenusu(
                    `Traktörün ya da ekipmanın varsa Tarım Pusula'da kartını aç, çevrendeki çiftçiler seni bulsun. ${SITE_ADRESI}`,
                    'Tarım Pusula',
                  ),
                testID: 'bakan-davet',
              },
            ]}
          />
        </Card>
      ) : null}
      {Array.isArray(veri)
        ? veri.map((k) => (
            <KisiKarti
              key={k.userId}
              k={k}
              fieldId={arazi.id}
              is={is}
              onPuanlandi={() => void yukle()}
            />
          ))
        : null}
      <Text style={styles.not}>Arazinin tam yeri karşı tarafa gösterilmez.</Text>
      <GuvenliAlisveris tur="hizmet" />
    </>
  );
}

function BenBakarim({ araziler }: { araziler: FieldDto[] }) {
  const [benim, setBenim] = useState<HizmetBenimDto | null | 'hata'>(null);
  const [form, setForm] = useState<FormDurumu | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [mesgul, setMesgul] = useState(false);

  const yukle = useCallback(async () => {
    try {
      setBenim(await withDeadline(api.hizmetBenim()));
    } catch {
      setBenim('hata');
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void yukle();
    }, [yukle]),
  );

  const set = (p: Partial<FormDurumu>) => setForm((f) => (f ? { ...f, ...p } : f));
  const telefonKonumu = async () => {
    setHata(null);
    if ((await expoLocation.requestPermission().catch(() => 'denied')) !== 'granted')
      return setHata('Konum izni verilmedi. Bir arazini seçebilirsin.');
    const p = await expoLocation.currentPosition().catch(() => null);
    if (!p) return setHata('Konum alınamadı. Bir arazini seçebilirsin.');
    set({ konum: { lat: p.lat, lon: p.lon, ad: 'Telefonumun şu anki yeri' } });
  };
  const kaydet = async () => {
    if (!form) return;
    const r = formuGonder(form);
    if (!r.ok) return setHata(r.hata);
    setMesgul(true);
    setHata(null);
    try {
      setBenim(await api.hizmetKaydet(r.govde));
      setForm(null);
    } catch (e) {
      setHata(e instanceof ApiError ? e.message : 'İnternet yok. Kaydedilmedi; yeniden dene.');
    } finally {
      setMesgul(false);
    }
  };

  if (benim === null) return <Iskelet rows={2} />;
  if (benim === 'hata') return <YuklemeHatasi onRetry={() => void yukle()} />;

  if (form) {
    return (
      <Card style={styles.form} testID="bakan-form">
        <Text style={styles.baslik}>Hizmet kartın</Text>
        <Alan
          etiket="Adın soyadın"
          deger={form.ad}
          onDegis={(ad) => set({ ad })}
          testID="bakan-ad"
        />
        <Alan
          etiket="Cep telefonun (arayanlar bunu görür)"
          deger={form.telefon}
          onDegis={(telefon) => set({ telefon })}
          klavye="phone-pad"
          testID="bakan-telefon"
        />
        <Text style={styles.etiketBaslik}>Hangi işleri yaparsın?</Text>
        <View style={styles.cokluSecim}>
          {Object.entries(IS_ADI).map(([k, ad]) => (
            <Chip
              key={k}
              label={ad}
              selected={form.isler.includes(k)}
              onPress={() => set({ isler: degistir(form.isler, k) })}
              testID={`bakan-form-is-${k}`}
            />
          ))}
        </View>
        <Text style={styles.etiketBaslik}>Traktörün</Text>
        <View style={styles.yanYana}>
          <View style={{ flex: 1 }}>
            <Alan
              etiket="Marka"
              deger={form.traktorMarka}
              onDegis={(traktorMarka) => set({ traktorMarka })}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Alan
              etiket="Model"
              deger={form.traktorModel}
              onDegis={(traktorModel) => set({ traktorModel })}
            />
          </View>
        </View>
        <Alan
          etiket="Beygir gücü (isteğe bağlı)"
          deger={form.beygir}
          onDegis={(beygir) => set({ beygir })}
          klavye="numeric"
        />
        <Text style={styles.etiketBaslik}>Aletlerin</Text>
        <View style={styles.cokluSecim}>
          {Object.entries(ALET_ADI).map(([k, ad]) => (
            <Chip
              key={k}
              label={ad}
              selected={form.aletler.includes(k)}
              onPress={() => set({ aletler: degistir(form.aletler, k) })}
            />
          ))}
        </View>
        <Text style={styles.etiketBaslik}>Nereden çıkarsın?</Text>
        <View style={styles.cokluSecim}>
          <Chip
            label="Telefonumun yeri"
            selected={form.konum?.ad === 'Telefonumun şu anki yeri'}
            onPress={() => void telefonKonumu()}
          />
          {araziler
            .filter((f) => f.lat !== null && f.lon !== null)
            .map((f) => (
              <Chip
                key={f.id}
                label={f.name}
                selected={form.konum?.ad === f.name}
                onPress={() => set({ konum: { lat: f.lat!, lon: f.lon!, ad: f.name } })}
              />
            ))}
        </View>
        {form.konum ? <Text style={styles.kucuk}>Seçilen yer: {form.konum.ad}</Text> : null}
        <Text style={styles.etiketBaslik}>Ne kadar uzağa gidersin?</Text>
        <View style={styles.cokluSecim}>
          {YARICAPLAR.map((km) => (
            <Chip
              key={km}
              label={`${km} km`}
              selected={form.yaricapKm === km}
              onPress={() => set({ yaricapKm: km })}
            />
          ))}
        </View>
        <Alan
          etiket="Kısa not (isteğe bağlı): hangi günler müsaitsin, nelere bakarsın"
          deger={form.aciklama}
          onDegis={(aciklama) => set({ aciklama })}
          cokSatir
        />
        <View style={styles.cokluSecim}>
          <Chip
            label="Şu an iş alıyorum"
            selected={form.aktif}
            onPress={() => set({ aktif: true })}
          />
          <Chip
            label="Şimdilik kapalı"
            selected={!form.aktif}
            onPress={() => set({ aktif: false })}
          />
        </View>
        <Text style={styles.not}>
          Telefonun yalnız bu kartta, yakınındaki arazi sahiplerine görünür. Kartı istediğin an
          kapatırsın. Arayanlar iş bitince seni 5 yıldız üzerinden puanlar; puanın sonraki iş
          verenlere görünür.
        </Text>
        {hata ? (
          <Text style={styles.hata} testID="bakan-hata">
            {hata}
          </Text>
        ) : null}
        <Button
          label={mesgul ? 'Kaydediliyor...' : 'Kartımı kaydet'}
          onPress={() => void kaydet()}
          testID="bakan-kaydet"
        />
        <Button label="Vazgeç" variant="secondary" onPress={() => setForm(null)} />
      </Card>
    );
  }

  const k = benim.kart;
  if (!k) {
    return (
      <Card style={styles.form} testID="bakan-kart-yok">
        <Text style={styles.baslik}>Traktörün mü var?</Text>
        <Text style={styles.govde}>
          Hizmet kartını aç; yakınındaki arazisine bakamayan kişiler seni bulsun, arasın. İş başına
          ücreti siz konuşursunuz.
        </Text>
        <Text style={styles.kucuk}>
          İşler, traktörün, aletlerin ve ne kadar uzağa gittiğini yazman yeter.
        </Text>
        <Button
          label="Hizmet kartımı oluştur"
          onPress={() => setForm(bosForm())}
          testID="bakan-olustur"
        />
      </Card>
    );
  }
  return (
    <>
      <Card style={styles.form} testID="bakan-kartim">
        <View style={styles.kisiUst}>
          <View style={styles.avatar}>
            <Text style={styles.avatarYazi}>
              {k.ad.trim().charAt(0).toLocaleUpperCase('tr-TR')}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.kisiAd}>{k.ad}</Text>
            <Text style={styles.kucuk}>{telefonGoster(k.telefon)}</Text>
          </View>
          <View style={[styles.durumRozet, !k.aktif && styles.durumKapali]}>
            <Text style={styles.durumYazi}>{k.aktif ? 'İş alıyor' : 'Kapalı'}</Text>
          </View>
        </View>
        <View style={styles.ozetler}>
          <Ozet
            baslik="Güven puanı"
            deger={benim.puan.ortalama !== null ? benim.puan.ortalama.toLocaleString('tr-TR') : '-'}
            alt={`${benim.puan.sayi} puan`}
          />
          <Ozet baslik="Kartına bakan" deger={String(k.goruntulenme)} alt="kişi" />
          <Ozet baslik="Seni arayan" deger={String(benim.arayanSayisi)} alt="kişi" />
          <Ozet
            baslik="Gittiğin yer"
            deger={`${k.yaricapKm} km`}
            alt={[...new Set([k.koy, k.ilce].filter(Boolean))].join(', ') || '-'}
          />
        </View>
        <Yildizlar deger={benim.puan.ortalama ?? 0} boyut={22} />
        <Text style={styles.govde}>{islerSatiri(k.isler)}</Text>
        {ekipmanSatiri(k.ekipman) ? (
          <Text style={styles.kucuk}>{ekipmanSatiri(k.ekipman)}</Text>
        ) : null}
        {k.aciklama ? <Text style={styles.kucuk}>{k.aciklama}</Text> : null}
        <Button
          label="Kartımı düzenle"
          onPress={() => setForm(kartiForma(k))}
          testID="bakan-duzenle"
        />
      </Card>
      {benim.yorumlar.length > 0 ? (
        <>
          <Text style={styles.baslik}>Hakkında yazılanlar</Text>
          {benim.yorumlar.map((y, i) => (
            <Card key={i} style={styles.yorum}>
              <Yildizlar deger={y.puan} boyut={14} />
              <Text style={styles.yorumYazi}>{y.yorum}</Text>
            </Card>
          ))}
        </>
      ) : null}
    </>
  );
}

function Ozet({ baslik, deger, alt }: { baslik: string; deger: string; alt: string }) {
  return (
    <View style={styles.ozet}>
      <Text style={styles.kucuk}>{baslik}</Text>
      <Text style={styles.ozetDeger}>{deger}</Text>
      <Text style={styles.kucuk} numberOfLines={1}>
        {alt}
      </Text>
    </View>
  );
}

function Alan({
  etiket,
  deger,
  onDegis,
  klavye,
  cokSatir,
  testID,
}: {
  etiket: string;
  deger: string;
  onDegis: (s: string) => void;
  klavye?: 'numeric' | 'phone-pad';
  cokSatir?: boolean;
  testID?: string;
}) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.etiketBaslik}>{etiket}</Text>
      <TextInput
        accessibilityLabel={etiket}
        value={deger}
        onChangeText={onDegis}
        keyboardType={klavye}
        multiline={cokSatir}
        maxLength={cokSatir ? 300 : 60}
        style={[styles.girdi, cokSatir && { minHeight: 70 }]}
        testID={testID}
      />
    </View>
  );
}

/**
 * Arazime Bakan (15.12.2026, hocalar onayladı): "Bakan Bul" arazinin yakınındaki traktörlü çiftçileri
 * uzaklık ve güven puanıyla gösterir; "Ben Bakarım" çiftçinin kendi hizmet kartı (işler, traktör, aletler,
 * yarıçap, telefon) ve aldığı puanlar. Kim hizmet veren, kim iş veren: kartı olan hizmet verir.
 */
export default function ArazimeBakan() {
  const [sekme, setSekme] = useState<Sekme>('bul');
  const [araziler, setAraziler] = useState<FieldDto[] | null>(null);
  useFocusEffect(
    useCallback(() => {
      void api.fields().then(setAraziler, () => setAraziler([]));
    }, []),
  );
  return (
    <Screen title="Arazime Bakan">
      <SayfaGorseli
        image="genis_hizmet.jpg"
        focusY={0.45}
        text="Arazine bakamıyor musun? Yakınındaki traktörlü çiftçiyi bul. Traktörün varsa iş al."
      />
      <IkiliSecim deger={sekme} onDegis={setSekme} />
      {araziler === null ? (
        <Iskelet rows={2} />
      ) : sekme === 'bul' ? (
        <BakanBul araziler={araziler} />
      ) : (
        <BenBakarim araziler={araziler} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  ikili: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: radius.card,
    borderWidth: 1.5,
    borderColor: colors.forest,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    shadowColor: '#0B3B3C',
    shadowOpacity: 0.2,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  ikiliDugme: { flex: 1, paddingVertical: 12, paddingHorizontal: 8, alignItems: 'center', gap: 2 },
  ikiliOn: { backgroundColor: colors.forest },
  ikiliBaslik: { fontFamily: fontFamily.extrabold, fontSize: 17, color: colors.forest },
  ikiliBaslikOn: { color: '#FFFFFF' },
  ikiliAlt: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
  },
  ikiliAltOn: { color: '#DDF1EE' },
  ayrac: { width: 2, backgroundColor: ALTIN, marginVertical: 8, borderRadius: 1 },
  baslik: {
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.row,
    color: colors.forest,
    marginTop: 4,
  },
  serit: { gap: 6, paddingVertical: 2, paddingRight: 6 },
  bos: { gap: 6 },
  kisi: { gap: 8 },
  kisiUst: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.forest,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: ALTIN,
  },
  avatarYazi: { fontFamily: fontFamily.extrabold, fontSize: 20, color: '#FFFFFF' },
  kisiAd: { fontFamily: fontFamily.extrabold, fontSize: 17, color: colors.forest },
  puanSatir: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  yildizlar: { flexDirection: 'row', gap: 2 },
  etiketler: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  etiket: {
    backgroundColor: colors.pistachio,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  etiketYazi: { fontFamily: fontFamily.bold, fontSize: 12, color: colors.forest },
  govde: { fontFamily: fontFamily.semibold, fontSize: fontSize.body, color: colors.forest },
  kucuk: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.textMuted },
  yorum: { gap: 4, padding: 8, borderRadius: 8, backgroundColor: '#F7FAF9' },
  yorumYazi: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.forest },
  dugmeler: { flexDirection: 'row', gap: 8 },
  puanKutu: {
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#FFF8E6',
    alignItems: 'stretch',
  },
  girdi: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.body,
    color: colors.forest,
    backgroundColor: colors.surface,
    textAlignVertical: 'top',
  },
  mesaj: { fontFamily: fontFamily.bold, fontSize: fontSize.small, color: colors.forest },
  hata: { fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.brick },
  not: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.textMuted, marginTop: 4 },
  form: { gap: 10 },
  etiketBaslik: { fontFamily: fontFamily.bold, fontSize: fontSize.small, color: colors.forest },
  cokluSecim: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  yanYana: { flexDirection: 'row', gap: 8 },
  ozetler: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ozet: {
    flexBasis: '47%',
    flexGrow: 1,
    padding: 8,
    borderRadius: 10,
    backgroundColor: colors.pistachio,
    alignItems: 'center',
    gap: 1,
  },
  ozetDeger: { fontFamily: fontFamily.extrabold, fontSize: 20, color: colors.forest },
  durumRozet: {
    backgroundColor: '#2E9E57',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  durumKapali: { backgroundColor: colors.textMuted },
  durumYazi: { fontFamily: fontFamily.bold, fontSize: 12, color: '#FFFFFF' },
});
