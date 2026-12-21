import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Card, Chip, colors, fontFamily, fontSize, radius } from '@tarim/ui';
import type { FieldDto, KiralikDto, KiralikSuzgecDto } from '../src/api/client';
import { ApiError } from '../src/api/client';
import { SayfaGorseli } from '../src/components/Gorsel';
import { GuvenliAlisveris } from '../src/components/GuvenliAlisveris';
import { PaylasDugmesi } from '../src/components/PaylasDugmesi';
import { Screen } from '../src/components/Screen';
import { SikayetDugmesi } from '../src/components/SikayetDugmesi';
import { BosDurum } from '../src/components/BosDurum';
import { SITE_ADRESI } from '../src/home/cizim';
import { paylasMenusu } from '../src/paylas/paylas';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { telefonGoster } from '../src/hizmet/model';
import {
  araziden,
  bedelSatiri,
  bosKiraForm,
  ilaniForma,
  kiraFormuGonder,
  ozellikSatiri,
  UZAKLIKLAR,
  yerSatiri,
  type KiraForm,
} from '../src/kiralama/model';
import { withDeadline } from '../src/load/deadline';
import { expoLocation } from '../src/location/expoLocation';
import { kv } from '../src/offline/kvStore';
import { adresAc, whatsappAdresi } from '../src/paylas/paylas';
import { api } from '../src/session';
import { SELECTED } from '../src/today/load';

type Sekme = 'bul' | 'ver';
const ALTIN = '#E0A21A';
const TELEFON_YERI = 'Telefonumun şu anki yeri';

/** Bitişik iki düğme (Arazime Bakan ile aynı görünüm). */
function IkiliSecim({ deger, onDegis }: { deger: Sekme; onDegis: (s: Sekme) => void }) {
  const dugme = (k: Sekme, baslik: string, alt: string) => {
    const on = k === deger;
    return (
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={baslik}
        testID={`kira-sekme-${k}`}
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
      {dugme('bul', 'Kiralık Araziler', 'Arazi kirala, ortak ol')}
      <View style={styles.ayrac} />
      {dugme('ver', 'Arazimi Kiraya Ver', 'Boş arazin değerlensin')}
    </View>
  );
}

function telefonAc(t: string) {
  adresAc(`tel:${t}`);
}

/** Kiralık arazi kartı: dokununca açılır (görüntülenme o an sayılır), ara / WhatsApp / paylaş. */
function KiralikKarti({ k }: { k: KiralikDto }) {
  const [acik, setAcik] = useState(false);
  const [ayrinti, setAyrinti] = useState<KiralikDto>(k);
  const [mesaj, setMesaj] = useState<string | null>(null);
  const ac = async () => {
    setAcik(!acik);
    if (!acik && !k.benim) {
      const r = await api.kiralikAyrinti(k.id).catch(() => null);
      if (r) setAyrinti({ ...r, mesafeKm: k.mesafeKm });
    }
  };
  const iletisim = async (yol: 'tel' | 'whatsapp') => {
    try {
      const r = await api.kiralikIletisim(k.id);
      if (yol === 'tel') telefonAc(r.telefon);
      else
        adresAc(
          whatsappAdresi(
            r.telefon,
            `Merhaba ${k.ad}, Tarım Pusula'daki ${k.dekar.toLocaleString('tr-TR')} dekarlık arazi ilanınız için yazıyorum (ilan no ${k.ilanNo}).`,
          ),
        );
    } catch (e) {
      setMesaj(e instanceof ApiError ? e.message : 'İnternet yok. Bağlantı gelince yeniden dene.');
    }
  };
  return (
    <Card style={styles.kart} testID="kira-kart">
      <Pressable accessibilityRole="button" onPress={() => void ac()} style={{ gap: 4 }}>
        <View style={styles.ustSatir}>
          <View style={[styles.etiket, k.tur === 'ortakcilik' && styles.etiketAltin]}>
            <Text style={styles.etiketYazi}>{k.tur === 'kira' ? 'Kiralık' : 'Ortakçılık'}</Text>
          </View>
          <Text style={styles.dekar}>{k.dekar.toLocaleString('tr-TR')} dekar</Text>
        </View>
        <Text style={styles.govde}>{bedelSatiri(k)}</Text>
        <Text style={styles.kucuk}>{yerSatiri(k)}</Text>
        <Text style={styles.kucuk}>{ozellikSatiri(k)}</Text>
        <Text style={styles.kucuk}>
          İlan no {k.ilanNo} · {ayrinti.goruntulenme} kişi baktı · {acik ? 'Kapat' : 'Ayrıntı'}
        </Text>
      </Pressable>
      {acik ? (
        <View style={{ gap: 8 }}>
          {ayrinti.adres ? <Text style={styles.govde}>Yer tarifi: {ayrinti.adres}</Text> : null}
          {ayrinti.aciklama ? <Text style={styles.govde}>{ayrinti.aciklama}</Text> : null}
          <Text style={styles.kucuk}>Arazi sahibi: {k.ad}</Text>
          {!k.benim ? (
            <>
              <Button
                label={`Ara · ${telefonGoster(k.telefon)}`}
                onPress={() => void iletisim('tel')}
                testID="kira-ara"
              />
              <Button
                label="WhatsApp'tan yaz"
                variant="secondary"
                onPress={() => void iletisim('whatsapp')}
                testID="kira-whatsapp"
              />
            </>
          ) : null}
          <PaylasDugmesi girdi={{ tur: 'kiralik', id: k.id }} etiket="Paylaş (komşuna gönder)" />
          {mesaj ? <Text style={styles.mesaj}>{mesaj}</Text> : null}
          {!k.benim ? <SikayetDugmesi hedefTur="kiralik" hedefId={k.id} /> : null}
        </View>
      ) : null}
    </Card>
  );
}

function KiralikBul({ araziler }: { araziler: FieldDto[] }) {
  const konumlu = araziler.filter((f) => f.lat !== null && f.lon !== null);
  const [yer, setYer] = useState<{ lat: number; lon: number; ad: string } | null>(null);
  const [tur, setTur] = useState<'kira' | 'ortakcilik' | null>(null);
  const [km, setKm] = useState<number | null>(null);
  const [sulu, setSulu] = useState<'evet' | 'hayir' | null>(null);
  const [dekarMin, setDekarMin] = useState('');
  const [dekarMax, setDekarMax] = useState('');
  const [fiyatMax, setFiyatMax] = useState('');
  const [ara, setAra] = useState('');
  const [suzgecAcik, setSuzgecAcik] = useState(false);
  const [uygulanan, setUygulanan] = useState<KiralikSuzgecDto>({});
  const [veri, setVeri] = useState<KiralikDto[] | null | 'hata'>(null);
  const [hata, setHata] = useState<string | null>(null);

  // Başlangıç: ana sayfada seçili arazi, yoksa ilk konumlu arazi.
  useEffect(() => {
    void kv.get(SELECTED).then((s) => {
      const a = konumlu.find((f) => f.id === s) ?? konumlu[0];
      if (a) setYer((y) => y ?? { lat: a.lat!, lon: a.lon!, ad: a.name });
    });
  }, []);

  const yukle = useCallback(async () => {
    setVeri(null);
    try {
      setVeri(
        await withDeadline(
          api.kiralikListe({
            ...uygulanan,
            ...(yer ? { lat: yer.lat, lon: yer.lon } : {}),
            ...(yer && km ? { yaricapKm: km } : {}),
            ...(tur ? { tur } : {}),
            ...(sulu ? { sulu } : {}),
          }),
        ),
      );
    } catch {
      setVeri('hata');
    }
  }, [uygulanan, yer, km, tur, sulu]);
  useFocusEffect(
    useCallback(() => {
      void yukle();
    }, [yukle]),
  );

  const telefonYeri = async () => {
    setHata(null);
    if ((await expoLocation.requestPermission().catch(() => 'denied')) !== 'granted')
      return setHata('Konum izni verilmedi. Bir arazini seçebilirsin.');
    const p = await expoLocation.currentPosition().catch(() => null);
    if (!p) return setHata('Konum alınamadı. Bir arazini seçebilirsin.');
    setYer({ lat: p.lat, lon: p.lon, ad: TELEFON_YERI });
  };
  const sayi = (s: string) => {
    const n = Number(s.replace(/\./g, '').replace(',', '.'));
    return s.trim() && Number.isFinite(n) && n > 0 ? n : undefined;
  };
  const uygula = () =>
    setUygulanan({
      dekarMin: sayi(dekarMin),
      dekarMax: sayi(dekarMax),
      fiyatMax: sayi(fiyatMax),
      q: ara.trim() || undefined,
    });

  return (
    <>
      <Text style={styles.baslik}>Nereden başlayalım?</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.serit}
      >
        {konumlu.map((f) => (
          <Chip
            key={f.id}
            label={f.name}
            selected={yer?.ad === f.name}
            onPress={() => setYer({ lat: f.lat!, lon: f.lon!, ad: f.name })}
          />
        ))}
        <Chip
          label="Telefonumun yeri"
          selected={yer?.ad === TELEFON_YERI}
          onPress={() => void telefonYeri()}
        />
        <Chip label="Tüm Türkiye" selected={yer === null} onPress={() => setYer(null)} />
      </ScrollView>
      {hata ? <Text style={styles.hata}>{hata}</Text> : null}
      {yer ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.serit}
        >
          <Chip label="Yakından uzağa" selected={km === null} onPress={() => setKm(null)} />
          {UZAKLIKLAR.map((u) => (
            <Chip key={u} label={`${u} km içinde`} selected={km === u} onPress={() => setKm(u)} />
          ))}
        </ScrollView>
      ) : null}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.serit}
      >
        <Chip label="Hepsi" selected={tur === null} onPress={() => setTur(null)} />
        <Chip
          label="Kiralık"
          selected={tur === 'kira'}
          onPress={() => setTur('kira')}
          testID="kira-tur-kira"
        />
        <Chip
          label="Ortakçılık"
          selected={tur === 'ortakcilik'}
          onPress={() => setTur('ortakcilik')}
          testID="kira-tur-ortak"
        />
        <Chip
          label="Sulu"
          selected={sulu === 'evet'}
          onPress={() => setSulu(sulu === 'evet' ? null : 'evet')}
        />
        <Chip
          label="Kuru"
          selected={sulu === 'hayir'}
          onPress={() => setSulu(sulu === 'hayir' ? null : 'hayir')}
        />
      </ScrollView>
      <Button
        label={suzgecAcik ? 'Süzgeci kapat' : 'Süzgeç: dekar, bedel, kelime'}
        variant="secondary"
        onPress={() => setSuzgecAcik(!suzgecAcik)}
      />
      {suzgecAcik ? (
        <Card style={styles.form}>
          <View style={styles.yanYana}>
            <View style={{ flex: 1 }}>
              <Alan etiket="En az dekar" deger={dekarMin} onDegis={setDekarMin} klavye="numeric" />
            </View>
            <View style={{ flex: 1 }}>
              <Alan etiket="En çok dekar" deger={dekarMax} onDegis={setDekarMax} klavye="numeric" />
            </View>
          </View>
          <Alan
            etiket="Yıllık bedel en çok (TL)"
            deger={fiyatMax}
            onDegis={setFiyatMax}
            klavye="numeric"
          />
          <Alan etiket="Kelime ya da ilan no (ürün, köy, ilçe)" deger={ara} onDegis={setAra} />
          <Button label="Süzgeci uygula" onPress={uygula} testID="kira-suz" />
        </Card>
      ) : null}
      {veri === null ? <Iskelet rows={2} /> : null}
      {veri === 'hata' ? <YuklemeHatasi onRetry={() => void yukle()} /> : null}
      {Array.isArray(veri) && veri.length === 0 ? (
        <Card style={styles.bos} testID="kira-bos">
          <BosDurum
            baslik="Bu süzgeçte kiralık arazi yok"
            metin="Uzaklığı artır ya da Tüm Türkiye'yi seç. İlan çıktıkça liste dolar. Şöyle çalışır:"
            adimlar={[
              'Boş arazisi olan "Arazimi Kiraya Ver" sekmesinden ilan açar; dekar ve yer araziden gelir.',
              'Arazi arayan yakınındaki ilanları uzaklığa göre görür, süzer ve ilan sahibini doğrudan arar.',
              'Tarım Pusula yalnız tanıştırır; ödeme ve sözleşme taraflar arasındadır.',
            ]}
            ornek={{
              baslik: '24 dekar · Kiralık · Sulu',
              satirlar: ['Yıllık 48.000 TL · dekarı 2.000 TL', 'Şehitkamil, Gaziantep · 6 km'],
            }}
            eylemler={[
              {
                etiket: 'Komşunu davet et',
                onPress: () =>
                  void paylasMenusu(
                    `Boş arazini kiraya ver ya da yakınındaki araziyi bul: Tarım Pusula. ${SITE_ADRESI}`,
                    'Tarım Pusula',
                  ),
                testID: 'kira-davet',
              },
            ]}
          />
        </Card>
      ) : null}
      {Array.isArray(veri) ? veri.map((k) => <KiralikKarti key={k.id} k={k} />) : null}
      <GuvenliAlisveris tur="kiralama" />
    </>
  );
}

function KiraFormu({
  araziler,
  baslangic,
  id,
  onBitti,
}: {
  araziler: FieldDto[];
  baslangic: KiraForm;
  id: string | null;
  onBitti: () => void;
}) {
  const [form, setForm] = useState<KiraForm>(baslangic);
  const [hata, setHata] = useState<string | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const set = (p: Partial<KiraForm>) => setForm((f) => ({ ...f, ...p }));
  const telefonKonumu = async () => {
    setHata(null);
    if ((await expoLocation.requestPermission().catch(() => 'denied')) !== 'granted')
      return setHata('Konum izni verilmedi. Arazini seçebilirsin.');
    const p = await expoLocation.currentPosition().catch(() => null);
    if (!p) return setHata('Konum alınamadı. Arazini seçebilirsin.');
    set({ fieldId: null, konum: { lat: p.lat, lon: p.lon, ad: TELEFON_YERI } });
  };
  const kaydet = async () => {
    const r = kiraFormuGonder(form);
    if (!r.ok) return setHata(r.hata);
    setMesgul(true);
    setHata(null);
    try {
      if (id) await api.kiralikGuncelle(id, r.govde);
      else await api.kiralikOlustur(r.govde);
      onBitti();
    } catch (e) {
      setHata(e instanceof ApiError ? e.message : 'İnternet yok. Kaydedilmedi; yeniden dene.');
    } finally {
      setMesgul(false);
    }
  };
  const konumlu = araziler.filter((f) => f.lat !== null && f.lon !== null);
  return (
    <Card style={styles.form} testID="kira-form">
      <Text style={styles.baslik}>{id ? 'İlanı düzenle' : 'Arazini kiraya ver'}</Text>
      <Text style={styles.etiketBaslik}>Hangi arazin?</Text>
      <View style={styles.cokluSecim}>
        {konumlu.map((f) => (
          <Chip
            key={f.id}
            label={f.name}
            selected={form.fieldId === f.id}
            onPress={() => setForm((x) => araziden(x, f))}
            testID={`kira-arazi-${f.id}`}
          />
        ))}
        <Chip
          label="Telefonumun yeri"
          selected={form.konum?.ad === TELEFON_YERI}
          onPress={() => void telefonKonumu()}
        />
      </View>
      {form.konum ? (
        <Text style={styles.kucuk}>
          Yer: {form.konum.ad}. Dekar ve yer tarifi araziden geldi; istersen değiştir.
        </Text>
      ) : null}
      <View style={styles.yanYana}>
        <View style={{ flex: 1 }}>
          <Alan
            etiket="Dekar"
            deger={form.dekar}
            onDegis={(dekar) => set({ dekar })}
            klavye="numeric"
            testID="kira-dekar"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Alan
            etiket="Kaç yıllık"
            deger={form.sureYil}
            onDegis={(sureYil) => set({ sureYil })}
            klavye="numeric"
          />
        </View>
      </View>
      <Alan
        etiket="Yer tarifi (köy, mevki)"
        deger={form.adres}
        onDegis={(adres) => set({ adres })}
      />
      <Text style={styles.etiketBaslik}>Nasıl vereceksin?</Text>
      <View style={styles.cokluSecim}>
        <Chip
          label="Kiraya (yıllık bedel)"
          selected={form.tur === 'kira'}
          onPress={() => set({ tur: 'kira' })}
        />
        <Chip
          label="Ortakçılığa (ürünü paylaşırız)"
          selected={form.tur === 'ortakcilik'}
          onPress={() => set({ tur: 'ortakcilik' })}
          testID="kira-form-ortak"
        />
      </View>
      {form.tur === 'kira' ? (
        <Alan
          etiket="Yıllık kira bedeli (TL)"
          deger={form.fiyat}
          onDegis={(fiyat) => set({ fiyat })}
          klavye="numeric"
          testID="kira-fiyat"
        />
      ) : (
        <Alan
          etiket="Ürünün yüzde kaçı senin olacak?"
          deger={form.pay}
          onDegis={(pay) => set({ pay })}
          klavye="numeric"
          testID="kira-pay"
        />
      )}
      <Text style={styles.etiketBaslik}>Su durumu</Text>
      <View style={styles.cokluSecim}>
        <Chip label="Sulu" selected={form.sulu === true} onPress={() => set({ sulu: true })} />
        <Chip label="Kuru" selected={form.sulu === false} onPress={() => set({ sulu: false })} />
        <Chip label="Belirtme" selected={form.sulu === null} onPress={() => set({ sulu: null })} />
      </View>
      <Alan
        etiket="Son ekilen ürün (isteğe bağlı)"
        deger={form.urun}
        onDegis={(urun) => set({ urun })}
      />
      <Alan
        etiket="Kısa not: yol, kuyu, elektrik, toprak durumu"
        deger={form.aciklama}
        onDegis={(aciklama) => set({ aciklama })}
        cokSatir
      />
      <Alan etiket="Adın soyadın" deger={form.ad} onDegis={(ad) => set({ ad })} testID="kira-ad" />
      <Alan
        etiket="Cep telefonun (ilanda görünür)"
        deger={form.telefon}
        onDegis={(telefon) => set({ telefon })}
        klavye="phone-pad"
        testID="kira-telefon"
      />
      <Text style={styles.not}>
        Telefonun ilanda görünür; arayanlar seni bu numaradan bulur. Arazinin tam yeri gösterilmez,
        yalnız köy, ilçe ve uzaklık görünür. İlanı istediğin an kaldırırsın.
      </Text>
      {hata ? (
        <Text style={styles.hata} testID="kira-hata">
          {hata}
        </Text>
      ) : null}
      <Button
        label={mesgul ? 'Kaydediliyor...' : 'İlanı yayınla'}
        onPress={() => void kaydet()}
        testID="kira-kaydet"
      />
      <Button label="Vazgeç" variant="secondary" onPress={onBitti} />
    </Card>
  );
}

function KiraVer({ araziler }: { araziler: FieldDto[] }) {
  const [ilanlar, setIlanlar] = useState<KiralikDto[] | null | 'hata'>(null);
  const [form, setForm] = useState<{ f: KiraForm; id: string | null } | null>(null);
  const yukle = useCallback(async () => {
    try {
      setIlanlar(await withDeadline(api.kiralikBenim()));
    } catch {
      setIlanlar('hata');
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void yukle();
    }, [yukle]),
  );
  if (form)
    return (
      <KiraFormu
        araziler={araziler}
        baslangic={form.f}
        id={form.id}
        onBitti={() => {
          setForm(null);
          void yukle();
        }}
      />
    );
  if (ilanlar === null) return <Iskelet rows={2} />;
  if (ilanlar === 'hata') return <YuklemeHatasi onRetry={() => void yukle()} />;
  const yeni = () => {
    const ilk = araziler.find((f) => f.lat !== null && f.lon !== null);
    setForm({ f: ilk ? araziden(bosKiraForm(), ilk) : bosKiraForm(), id: null });
  };
  return (
    <>
      {ilanlar.length === 0 ? (
        <Card style={styles.form} testID="kira-ilan-yok">
          <Text style={styles.baslik}>Boş arazin mi var?</Text>
          <Text style={styles.govde}>
            Kiraya ya da ortakçılığa ver; yakınında arazi arayan çiftçiler seni bulsun, arasın.
          </Text>
          <Text style={styles.kucuk}>
            Dekar ve yer kayıtlı arazinden gelir; bedeli sen yazarsın.
          </Text>
        </Card>
      ) : null}
      <Button label="Yeni arazi ilanı ver" onPress={yeni} testID="kira-yeni" />
      {ilanlar.map((k) => (
        <Card key={k.id} style={styles.form} testID="kira-ilanim">
          <View style={styles.ustSatir}>
            <View style={[styles.etiket, k.tur === 'ortakcilik' && styles.etiketAltin]}>
              <Text style={styles.etiketYazi}>{k.tur === 'kira' ? 'Kiralık' : 'Ortakçılık'}</Text>
            </View>
            <Text style={styles.dekar}>{k.dekar.toLocaleString('tr-TR')} dekar</Text>
            <View style={[styles.durum, !k.aktif && styles.durumKapali]}>
              <Text style={styles.durumYazi}>
                {k.kiralandiAt ? 'Kiralandı' : k.aktif ? 'Yayında' : 'Kapalı'}
              </Text>
            </View>
          </View>
          <Text style={styles.govde}>{bedelSatiri(k)}</Text>
          <Text style={styles.kucuk}>
            {yerSatiri(k)} · İlan no {k.ilanNo}
          </Text>
          <View style={styles.ozetler}>
            <Ozet baslik="Bakan" deger={String(k.goruntulenme)} />
            <Ozet baslik="Arayan" deger={String(k.arayanSayisi ?? 0)} />
          </View>
          {k.aktif ? (
            <>
              <View style={styles.yanYana}>
                <View style={{ flex: 1 }}>
                  <Button
                    label="Düzenle"
                    variant="secondary"
                    onPress={() => setForm({ f: ilaniForma(k), id: k.id })}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <PaylasDugmesi girdi={{ tur: 'kiralik', id: k.id }} etiket="Paylaş" />
                </View>
              </View>
              <View style={styles.yanYana}>
                <View style={{ flex: 1 }}>
                  <Button
                    label="Kiralandı"
                    variant="secondary"
                    onPress={() => void api.kiralikKiralandi(k.id).then(yukle, yukle)}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    label="İlanı kaldır"
                    variant="secondary"
                    onPress={() => void api.kiralikKaldir(k.id).then(yukle, yukle)}
                  />
                </View>
              </View>
            </>
          ) : null}
        </Card>
      ))}
      <GuvenliAlisveris tur="kiralama" />
    </>
  );
}

function Ozet({ baslik, deger }: { baslik: string; deger: string }) {
  return (
    <View style={styles.ozet}>
      <Text style={styles.kucuk}>{baslik}</Text>
      <Text style={styles.ozetDeger}>{deger}</Text>
      <Text style={styles.kucuk}>kişi</Text>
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
        maxLength={cokSatir ? 500 : 60}
        style={[styles.girdi, cokSatir && { minHeight: 70 }]}
        testID={testID}
      />
    </View>
  );
}

/**
 * Arazi Kiralama (G44, Mustafa 15.12.2026): "Kiralık Araziler" kiralamak ya da ortakçılık yapmak isteyene
 * seçtiği yerden başlayarak yakından uzağa arazileri gösterir (süzgeçli); "Arazimi Kiraya Ver" arazi
 * sahibinin ilanı: dekar ve yer kayıtlı araziden gelir, bedel ya da ürün payını sahibi yazar.
 */
export default function AraziKirala() {
  const [sekme, setSekme] = useState<Sekme>('bul');
  const [araziler, setAraziler] = useState<FieldDto[] | null>(null);
  useFocusEffect(
    useCallback(() => {
      void api.fields().then(setAraziler, () => setAraziler([]));
    }, []),
  );
  return (
    <Screen title="Arazi Kiralama">
      <SayfaGorseli
        image="genis_tarla.jpg"
        focusY={0.5}
        text="Boş arazini kiraya ya da ortakçılığa ver. Arazi arıyorsan yakınındakileri gör, ara."
      />
      <IkiliSecim deger={sekme} onDegis={setSekme} />
      {araziler === null ? (
        <Iskelet rows={2} />
      ) : sekme === 'bul' ? (
        <KiralikBul araziler={araziler} />
      ) : (
        <KiraVer araziler={araziler} />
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
  ikiliBaslik: { fontFamily: fontFamily.extrabold, fontSize: 16, color: colors.forest },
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
  kart: { gap: 8 },
  ustSatir: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dekar: { fontFamily: fontFamily.extrabold, fontSize: 18, color: colors.forest, flex: 1 },
  etiket: {
    backgroundColor: colors.pistachio,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  etiketAltin: { backgroundColor: '#FCE9B8' },
  etiketYazi: { fontFamily: fontFamily.bold, fontSize: 12, color: colors.forest },
  govde: { fontFamily: fontFamily.semibold, fontSize: fontSize.body, color: colors.forest },
  kucuk: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.textMuted },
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
  ozetler: { flexDirection: 'row', gap: 8 },
  ozet: {
    flex: 1,
    padding: 8,
    borderRadius: 10,
    backgroundColor: colors.pistachio,
    alignItems: 'center',
    gap: 1,
  },
  ozetDeger: { fontFamily: fontFamily.extrabold, fontSize: 20, color: colors.forest },
  durum: { backgroundColor: '#2E9E57', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  durumKapali: { backgroundColor: colors.textMuted },
  durumYazi: { fontFamily: fontFamily.bold, fontSize: 12, color: '#FFFFFF' },
});
