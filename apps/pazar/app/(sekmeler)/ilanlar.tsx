import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../../src/Metin';
import {
  api,
  KATEGORILER,
  type AramaKosulu,
  type IlanSuzgec,
  type Ilan,
  type Kategori,
  type Sira,
  type Sure,
} from '../../src/api';
import { sayi, tl } from '../../src/bicim';
import { Ikon } from '../../src/Ikon';
import { IlanIzgara, IlanSeridi } from '../../src/IlanKarti';
import { kategoriRengi } from '../../src/IlanFoto';
import { useOlcek } from '../../src/ayar';
import { alarmKurulur } from '../../src/arama';
import { useOturum } from '../../src/oturum';
import { YerSec } from '../../src/Sec';
import {
  Alan,
  Baslik,
  Bos,
  Dugme,
  Hata,
  Kart,
  Not,
  r,
  Sayfa,
  Secim,
  useOdak,
  useVeri,
  Yanyana,
  Yazi,
  yazi,
  Yukleniyor,
} from '../../src/ui';
import { Ust } from '../../src/Ust';

const SURELER: readonly (readonly ['' | Sure, string])[] = [
  ['', 'Her zaman'],
  ['48s', 'Son 48 saat'],
  ['1h', 'Son 1 hafta'],
  ['1a', 'Son 1 ay'],
];
const DURUMLAR = [
  ['', 'Hepsi'],
  ['ikinci-el', 'İkinci el'],
  ['sifir', 'Sıfır'],
] as const;
const SIRALAR = [
  ['yeni', 'En yeni'],
  ['ucuz', 'Ucuzdan pahalıya'],
  ['pahali', 'Pahalıdan ucuza'],
] as const;

/** Bir sayfadaki ilan sayısı (iki sütun). */
const SAYFA = 24;
const BOS = { il: '', ilce: '', min: '', max: '', sure: '' as Sure | '', durum: '' as const };

/**
 * İlan Pazarı: arama (kelime ya da ilan numarası), kategori, süzgeç ve "Size önerilen" (arazideki ürüne ve ilçeye
 * göre). Tüm illerdeki tüm ilanlar her zaman açıktır.
 */
export default function Ilanlar() {
  const router = useRouter();
  const p = useLocalSearchParams<{ kategori?: string }>();
  const { profil, aramaYeni } = useOturum();
  const olcek = useOlcek();
  const [kayit, setKayit] = useState<{ anahtar: string; metin: string; hata?: boolean } | null>(
    null,
  );
  const [kategori, setKategori] = useState<Kategori | ''>('');
  const [ara, setAra] = useState('');
  const [f, setF] = useState<Omit<typeof BOS, 'durum'> & { durum: '' | 'sifir' | 'ikinci-el' }>(
    BOS,
  );
  const [sira, setSira] = useState<Sira>('yeni');
  const [acik, setAcik] = useState(false);
  const [suzgec, setSuzgec] = useState<IlanSuzgec>({});

  // Ana sayfadan "Satılık ürün" ile gelince kategori seçili açılır.
  useEffect(() => {
    if (KATEGORILER.some(([k]) => k === p.kategori)) setKategori(p.kategori as Kategori);
  }, [p.kategori]);

  const uygula = (y = f) => {
    setSuzgec({
      q: ara.trim() || undefined,
      il: y.il || undefined,
      ilce: y.ilce || undefined,
      fiyatMin: sayi(y.min) ?? undefined,
      fiyatMax: sayi(y.max) ?? undefined,
      sure: y.sure || undefined,
      durumUrun: y.durum || undefined,
    });
    setAcik(false);
  };
  const temizle = () => {
    setAra('');
    setF(BOS);
    setSuzgec({});
    setKategori('');
    setAcik(false);
  };
  const cek = (son?: Ilan) =>
    api.ilanlar({
      ...suzgec,
      kategori: kategori || undefined,
      sira,
      adet: SAYFA,
      ...(son ? { sonNo: son.ilanNo, sonFiyat: son.fiyatTl } : {}),
    });
  const { veri: ilk, hata, yukleniyor, yenile } = useVeri(() => cek(), [kategori, suzgec, sira]);
  // Sonraki sayfalar ilk sayfaya bağlıdır: süzgeç, sıra ya da ilk sayfa değişince eskisi kendiliğinden düşer.
  const [ek, setEk] = useState<{ ilk: Ilan[]; ilanlar: Ilan[]; bitti: boolean } | null>(null);
  const [ekleniyor, setEkleniyor] = useState(false);
  const [ekHata, setEkHata] = useState<string | null>(null);
  const gecerliEk = ek && ek.ilk === ilk ? ek : null;
  const liste = ilk && gecerliEk ? [...ilk, ...gecerliEk.ilanlar] : ilk;
  const devamVar = !!ilk && (gecerliEk ? !gecerliEk.bitti : ilk.length === SAYFA);
  const dahaFazla = async () => {
    if (!ilk || !liste?.length) return;
    setEkleniyor(true);
    setEkHata(null);
    try {
      const yeni = await cek(liste.at(-1));
      // Sayfa beklenirken fiyatı değişen ilan ikinci kez gelmesin.
      const var_ = new Set(liste.map((i) => i.id));
      setEk({
        ilk,
        ilanlar: [...(gecerliEk?.ilanlar ?? []), ...yeni.filter((i) => !var_.has(i.id))],
        bitti: yeni.length < SAYFA,
      });
    } catch (e) {
      setEkHata((e as Error).message);
    } finally {
      setEkleniyor(false);
    }
  };
  const oneri = useVeri(() => api.ilanOneri().catch(() => []));
  useOdak(yenile);
  const verebilir = profil?.profil?.rol !== 'esnaf' && profil?.profil?.durum === 'onayli';
  const { q: aranan, ...digerleri } = suzgec;
  const suzgecSayisi = Object.values(digerleri).filter((v) => v !== undefined).length;
  const suzgecVar = !!aranan || suzgecSayisi > 0 || !!kategori;
  const ozet = [
    aranan && `"${aranan}"`,
    [suzgec.ilce, suzgec.il].filter(Boolean).join(', '),
    suzgec.fiyatMin && `en az ${tl(suzgec.fiyatMin)}`,
    suzgec.fiyatMax && `en çok ${tl(suzgec.fiyatMax)}`,
    SURELER.find(([k]) => k && k === suzgec.sure)?.[1],
    DURUMLAR.find(([k]) => k && k === suzgec.durumUrun)?.[1],
  ]
    .filter(Boolean)
    .join(' · ');

  const kosul: AramaKosulu = {
    kategori: kategori || null,
    kelime: aranan ?? null,
    il: suzgec.il ?? null,
    ilce: suzgec.ilce ?? null,
    durumUrun: (suzgec.durumUrun as 'sifir' | 'ikinci-el' | undefined) ?? null,
    fiyatMin: suzgec.fiyatMin ?? null,
    fiyatMax: suzgec.fiyatMax ?? null,
  };
  // Kaydedildi yazısı yalnız o arama ekrandayken durur.
  const anahtar = JSON.stringify(kosul);
  const alarmKur = async () => {
    try {
      const x = await api.aramaKaydet(kosul);
      setKayit({
        anahtar,
        metin: x.yeni
          ? 'Kaydedildi. Uygun ilan çıkınca İlanlar sayfasında görürsünüz.'
          : 'Bu arama zaten kayıtlı.',
      });
    } catch (e) {
      setKayit({ anahtar, metin: (e as Error).message, hata: true });
    }
  };
  const alarm =
    alarmKurulur(kosul) && profil?.profil?.durum === 'onayli' ? (
      kayit?.anahtar === anahtar ? (
        <>
          <Not ton={kayit.hata ? 'hata' : 'bilgi'}>{kayit.metin}</Not>
          <Dugme
            etiket="Kayıtlı aramalarım"
            tur="ikinci"
            onPress={() => router.push('/aradiklarim')}
          />
        </>
      ) : (
        <Dugme etiket="Çıkınca haber ver" ikon="zil" tur="ikinci" onPress={() => void alarmKur()} />
      )
    ) : null;

  return (
    <Sayfa
      yenile={() => Promise.all([yenile(), oneri.yenile()])}
      ust={
        <Ust
          baslik="İlanlar"
          sag={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Favorilerim"
              onPress={() => router.push('/favoriler')}
              style={s.ustDugme}
            >
              <Ikon ad="kalp" renk="#FFFFFF" />
            </Pressable>
          }
        >
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={s.ara}>
              <Ikon ad="ara" boy={19} renk={r.textMuted} />
              <TextInput
                accessibilityLabel="İlan ara"
                value={ara}
                onChangeText={setAra}
                placeholder="Pulluk, fide ya da ilan no"
                placeholderTextColor="#6F8180"
                onSubmitEditing={() => uygula()}
                returnKeyType="search"
                style={s.araYazi}
              />
              {ara ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Aramayı temizle"
                  onPress={() => {
                    setAra('');
                    setSuzgec((x) => ({ ...x, q: undefined }));
                  }}
                  style={s.araSil}
                >
                  <Ikon ad="kapat" boy={16} renk={r.textMuted} />
                </Pressable>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={suzgecSayisi ? `Süzgeç, ${suzgecSayisi} seçili` : 'Süzgeç'}
              accessibilityState={{ expanded: acik }}
              onPress={() => setAcik(!acik)}
              style={[s.suzgec, (acik || suzgecSayisi > 0) && { backgroundColor: r.wheat }]}
            >
              <Ikon ad="suzgec" renk={r.ink} />
              <Text style={s.suzgecSayi}>{suzgecSayisi ? `Süz (${suzgecSayisi})` : 'Süz'}</Text>
            </Pressable>
          </View>
        </Ust>
      }
      alt={
        verebilir ? (
          <Dugme
            etiket="İlan ver"
            ikon="arti"
            onPress={() => router.push(`/ilan-ver${kategori ? `?kategori=${kategori}` : ''}`)}
          />
        ) : undefined
      }
    >
      {acik ? (
        <Kart>
          <YerSec
            hepsi
            il={f.il}
            ilce={f.ilce}
            degisti={(il, ilce) => setF((x) => ({ ...x, il, ilce }))}
          />
          <Yanyana>
            {[
              <Alan
                key="a"
                etiket="En az fiyat"
                ek="TL"
                value={f.min}
                onChangeText={(min) => setF((x) => ({ ...x, min }))}
                keyboardType="decimal-pad"
              />,
              <Alan
                key="c"
                etiket="En çok fiyat"
                ek="TL"
                value={f.max}
                onChangeText={(max) => setF((x) => ({ ...x, max }))}
                keyboardType="decimal-pad"
              />,
            ]}
          </Yanyana>
          <Yazi kalin>İlan tarihi</Yazi>
          <Secim
            secenekler={SURELER}
            deger={f.sure}
            sec={(sure) => setF((x) => ({ ...x, sure }))}
          />
          {kategori !== 'mahsul' ? (
            <>
              <Yazi kalin>Durumu</Yazi>
              <Secim
                secenekler={DURUMLAR}
                deger={f.durum}
                sec={(durum) => setF((x) => ({ ...x, durum }))}
              />
            </>
          ) : null}
          <Yanyana>
            {[
              <Dugme key="t" etiket="Temizle" tur="ikinci" onPress={temizle} />,
              <Dugme key="u" etiket="Uygula" onPress={() => uygula()} />,
            ]}
          </Yanyana>
        </Kart>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -16 }}
        contentContainerStyle={{ gap: 6, paddingHorizontal: 12 }}
      >
        {KATEGORILER.map(([k, ad]) => {
          const secili = k === kategori;
          const [zemin, cizgi] = kategoriRengi(k);
          return (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityState={{ selected: secili }}
              accessibilityLabel={ad}
              onPress={() => setKategori(secili ? '' : k)}
              style={({ pressed }) => [
                s.kategori,
                { width: 76 * olcek },
                pressed && { opacity: 0.8 },
              ]}
            >
              <View style={[s.daire, { backgroundColor: secili ? r.forest : zemin }]}>
                <Ikon ad={k} boy={27} renk={secili ? '#FFFFFF' : cizgi} kalinlik={1.8} />
              </View>
              <Text
                numberOfLines={1}
                style={[s.kategoriAd, secili && { color: r.forest, fontFamily: yazi.extrabold }]}
              >
                {ad}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {aramaYeni && !suzgecVar ? (
        <Dugme
          etiket={`Aradığınız ${aramaYeni} yeni ilan çıktı`}
          ikon="zil"
          onPress={() => router.push('/aradiklarim')}
        />
      ) : null}

      {!suzgecVar && oneri.veri?.length ? (
        <>
          <Baslik>Size önerilen</Baslik>
          <IlanSeridi ilanlar={oneri.veri} />
        </>
      ) : null}

      <View style={s.listeUst}>
        <View style={{ flex: 1 }}>
          <Baslik>
            {kategori ? KATEGORILER.find(([k]) => k === kategori)![1] : 'Tüm ilanlar'}
          </Baslik>
          <Yazi soluk>
            {liste ? `${liste.length}${devamVar ? '+' : ''} ilan` : ' '}
            {ozet ? ` · ${ozet}` : ''}
          </Yazi>
        </View>
        {suzgecVar ? <Dugme etiket="Temizle" tur="yazi" onPress={temizle} /> : null}
      </View>
      {alarm}
      {(liste?.length ?? 0) > 1 ? (
        <Secim kaydir secenekler={SIRALAR} deger={sira} sec={setSira} />
      ) : null}
      {hata ? (
        <Hata metin={hata} yenile={yenile} />
      ) : !liste && yukleniyor ? (
        <Yukleniyor />
      ) : liste?.length ? (
        <>
          <IlanIzgara ilanlar={liste} />
          {ekHata ? <Not>{ekHata}</Not> : null}
          {devamVar ? (
            <Dugme
              etiket="Daha fazla göster"
              tur="ikinci"
              mesgul={ekleniyor}
              onPress={() => void dahaFazla()}
            />
          ) : null}
        </>
      ) : (
        <Bos
          ikon="etiket"
          baslik={suzgecVar ? 'Aradığınız ilan yok' : 'Henüz ilan yok'}
          eylem={
            suzgecVar
              ? { etiket: 'Tüm ilanları göster', onPress: temizle }
              : verebilir
                ? { etiket: 'İlk ilanı verin', onPress: () => router.push('/ilan-ver') }
                : undefined
          }
        >
          {suzgecVar ? 'Süzgeci genişletin ya da başka bir kelime deneyin.' : undefined}
        </Bos>
      )}
    </Sayfa>
  );
}

const s = StyleSheet.create({
  ustDugme: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ara: {
    flex: 1,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    gap: 8,
  },
  araYazi: {
    flex: 1,
    height: 48,
    minWidth: 0,
    fontFamily: yazi.semibold,
    fontSize: 15,
    color: r.ink,
  },
  araSil: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  suzgec: {
    minWidth: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 10,
  },
  suzgecSayi: { fontFamily: yazi.extrabold, color: r.ink, fontSize: 14 },
  kategori: { width: 76, alignItems: 'center', gap: 5 },
  daire: {
    width: 58,
    height: 58,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kategoriAd: { fontFamily: yazi.semibold, fontSize: 12, color: r.ink },
  listeUst: { flexDirection: 'row', alignItems: 'center' },
});
