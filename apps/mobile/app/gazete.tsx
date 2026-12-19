import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import type { CropDto, FieldDto, HaftalikOzetDto } from '../src/api/client';
import { ImageSlot } from '../src/components/ImageSlot';
import { Screen } from '../src/components/Screen';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import {
  gazeteSayfalari,
  gazeteTarihi,
  sayiNo,
  type GazeteBlok,
  type GazeteHaberi,
  type GazeteRenk,
  type GazeteSayfasi,
} from '../src/gazete/model';
import { gazeteHtml, gazeteMetni } from '../src/gazete/pdf';
import { SITE_ADRESI } from '../src/home/cizim';
import { localIso } from '../src/home/model';
import { paylasMenusu } from '../src/paylas/paylas';
import { withDeadline } from '../src/load/deadline';
import { kv } from '../src/offline/kvStore';
import { api } from '../src/session';
import { loadAnnouncements } from '../src/today/announcements';
import { gosterilir } from '../src/today/duyuru';
import { SELECTED } from '../src/today/load';

const KAGIT = '#F4ECD8';
const KAGIT_KENAR = '#E6D9B8';
const MUREKKEP = '#1F1A14';
const SOLUK = '#5F5546';
const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' });
const RENK: Record<GazeteRenk, string> = {
  yesil: '#1F6B3A',
  kirmizi: '#B3261E',
  mavi: '#1F4E8C',
  turuncu: '#C2620A',
  turkuaz: '#0F766E',
};
/** Çevirme süresi (ms). */
const SURE = 780;
const EASE = Easing.bezier(0.45, 0.05, 0.2, 1);
/** Dönen sayfanın sağ kenarının x oranı: cos(açı) örnekleri (f = 0, 0.1 ... 0.5, 1). */
const KENAR_GIRIS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 1];
const KENAR_CIKIS = [1, 0.95, 0.81, 0.59, 0.31, 0, 0];

function Foto({ h, yuk, renk }: { h: GazeteHaberi; yuk: number; renk: string }) {
  if (!h.foto) return null;
  return (
    <View style={[s.fotoKutu, { borderColor: renk }]}>
      <ImageSlot
        name={h.foto.ad}
        uri={h.foto.uri}
        label={`${h.baslik} fotoğrafı`}
        style={{ width: '100%', height: yuk }}
      />
    </View>
  );
}

function Haber({
  h,
  buyuk,
  renk,
  onAc,
}: {
  h: GazeteHaberi;
  buyuk?: boolean;
  renk: string;
  onAc: (id: string) => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => h.id && onAc(h.id)}
      style={({ pressed }) => [{ gap: 5 }, pressed && { opacity: 0.7 }]}
    >
      <Foto h={h} yuk={buyuk ? 168 : 96} renk={renk} />
      {h.neden ? (
        <Text style={[s.neden, { color: renk }]}>{h.neden.toLocaleUpperCase('tr-TR')}</Text>
      ) : null}
      <Text style={buyuk ? s.manset : s.haberBaslik}>{h.baslik}</Text>
      <Text style={[s.metin, buyuk && s.metinBuyuk]}>{h.ozet}</Text>
      <Text style={s.kaynak}>
        {h.kaynak}
        {h.tarih ? ` · ${gazeteTarihi(h.tarih).split(' ').slice(0, 2).join(' ')}` : ''}
      </Text>
    </Pressable>
  );
}

function Blok({ b, renk, onAc }: { b: GazeteBlok; renk: string; onAc: (id: string) => void }) {
  const sol = b.haberler.filter((_, i) => i % 2 === 0);
  const sag = b.haberler.filter((_, i) => i % 2 === 1);
  return (
    <View style={{ gap: 10 }}>
      {b.etiket ? (
        <View style={s.etiketSatir}>
          <View style={[s.etiketKutu, { backgroundColor: renk }]}>
            <Text style={s.etiketYazi}>{b.etiket}</Text>
          </View>
          <View style={[s.etiketCizgi, { backgroundColor: renk }]} />
        </View>
      ) : null}
      {b.manset ? <Haber h={b.manset} buyuk renk={renk} onAc={onAc} /> : null}
      {b.haberler.length ? (
        <View style={s.sutunlar}>
          <View style={s.sutun}>
            {sol.map((h, i) => (
              <Haber key={i} h={h} renk={renk} onAc={onAc} />
            ))}
          </View>
          {sag.length ? <View style={s.sutunAyraci} /> : null}
          {sag.length ? (
            <View style={s.sutun}>
              {sag.map((h, i) => (
                <Haber key={i} h={h} renk={renk} onAc={onAc} />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Tek gazete sayfası: renkli bölüm bandı, fotoğraflı manşet, iki sütun, renkli başlıklı kutular. */
function Sayfa({
  p,
  no,
  toplam,
  kunye,
  onAc,
}: {
  p: GazeteSayfasi;
  no: number;
  toplam: number;
  kunye: { tarih: string; sayi: number; baski: string };
  onAc: (id: string) => void;
}) {
  const renk = RENK[p.renk];
  const bos = p.bloklar.every((b) => !b.manset && !b.haberler.length) && !p.kutular.length;
  return (
    <ScrollView
      style={s.sayfa}
      contentContainerStyle={s.sayfaIc}
      showsVerticalScrollIndicator={false}
      nestedScrollEnabled
    >
      {no === 1 ? (
        <View style={s.kunye}>
          <View style={s.cizgiKalin} />
          <Text style={s.gazeteAdi} adjustsFontSizeToFit numberOfLines={1}>
            TARIM PUSULA GAZETESİ
          </Text>
          <View style={[s.kurdele, { backgroundColor: renk }]}>
            <Text style={s.kurdeleYazi}>
              Haftalık Gazete · {kunye.baski} okuyucusuna özel ön sayfa
            </Text>
          </View>
          <View style={s.kunyeSatir}>
            <Text style={s.kunyeYazi}>{kunye.tarih}</Text>
            <Text style={s.kunyeYazi}>Sayı {kunye.sayi}</Text>
          </View>
          <View style={s.cizgiCift} />
        </View>
      ) : (
        <View style={s.ustBaslik}>
          <Text style={s.ustAd} numberOfLines={1}>
            TARIM PUSULA GAZETESİ
          </Text>
          <Text style={s.kunyeYazi}>{kunye.tarih}</Text>
        </View>
      )}
      <View style={[s.bolumBandi, { backgroundColor: renk }]}>
        <Text style={s.bolum}>{p.bolum.toLocaleUpperCase('tr-TR')}</Text>
      </View>
      {bos ? (
        <Text style={s.metin}>
          Bu sayıda bölgeniz için yeni haber bulunmuyor. Resmî kaynaklar günde beş kez taranır; yeni
          haberler bir sonraki sayıda yer alır.
        </Text>
      ) : null}
      {p.bloklar.map((b, i) => (
        <Blok key={i} b={b} renk={renk} onAc={onAc} />
      ))}
      {p.kutular.map((k, i) => (
        <View key={i} style={[s.kutu, { borderColor: renk }]}>
          <View style={[s.kutuUst, { backgroundColor: renk }]}>
            <Text style={s.kutuBaslik}>{k.baslik}</Text>
          </View>
          <View style={{ padding: 10, gap: 5 }}>
            {k.satirlar.map((x, j) => (
              <Text key={j} style={s.kutuSatir}>
                {`▪ ${x}`}
              </Text>
            ))}
            {k.kaynak ? <Text style={s.kaynak}>Kaynak: {k.kaynak}</Text> : null}
          </View>
        </View>
      ))}
      <Text style={s.sayfaNo}>
        {no} / {toplam}
      </Text>
    </ScrollView>
  );
}

/**
 * Pusula Gazete: haberler ve haftalık özet gazete sayfaları olarak (en çok 4 sayfa). Sayfa çevirme tek bir
 * "çevrilme" değeri f (0 = sayfa düz, 1 = çevrilmiş) ile sürülür: sol kenar menteşesinde perspektifli dönüş,
 * dönen sayfada ışık ve gölge, altındaki sayfaya düşen gölge. İleri f 0→1, geri f 1→0 gider (aynı animasyon
 * tersine); sayfanın yalnız ön yüzü çizilir, bu yüzden geri giderken de sayfa tam okunur. Yalnız RN Animated.
 */
/** Gazete tarlaya uyanlara ek olarak başka bölgenin duyurularını da ister; ulaşılamazsa tarlaya uyanlarla yetinir. */
async function gazeteDuyurulari(fieldId: string) {
  try {
    return (await api.announcements(fieldId, true)).announcements;
  } catch {
    return loadAnnouncements(api, kv, fieldId);
  }
}

export default function Gazete() {
  const router = useRouter();
  const ekran = useWindowDimensions();
  const [veri, setVeri] = useState<
    { sayfalar: GazeteSayfasi[]; baski: string; fieldId: string | null } | null | 'hata'
  >(null);
  const [i, setI] = useState(0);
  const [yon, setYon] = useState<'ileri' | 'geri' | null>(null);
  const [w, setW] = useState(360);
  const f = useRef(new Animated.Value(0)).current;
  const mesgul = useRef(false);

  const yukle = useCallback(async () => {
    setVeri(null);
    try {
      const r = await withDeadline(
        (async () => {
          const alanlar: FieldDto[] = await api.fields().catch(() => []);
          const secili = await kv.get(SELECTED);
          const ilk = alanlar.find((x) => x.id === secili) ?? alanlar[0] ?? null;
          const [listeler, ozet, urunler] = await Promise.all([
            Promise.all(alanlar.map((a) => gazeteDuyurulari(a.id))),
            api.haftalikOzet().catch((): HaftalikOzetDto | null => null),
            api.crops().catch((): CropDto[] => []),
          ]);
          const ad = new Map(urunler.map((u) => [u.id, u.nameTr]));
          const okuyucu = {
            ilceler: [...new Set(alanlar.map((a) => a.district).filter((x): x is string => !!x))],
            urunler: [
              ...new Set(
                alanlar
                  .map((a) => (a.cropId ? ad.get(a.cropId) : undefined))
                  .filter((x): x is string => !!x),
              ),
            ],
          };
          return {
            sayfalar: gazeteSayfalari(listeler.flat().filter(gosterilir), ozet, okuyucu),
            baski: okuyucu.ilceler[0] ?? ilk?.province ?? 'Türkiye',
            fieldId: ilk?.id ?? null,
          };
        })(),
      );
      setVeri(r);
      setI(0);
    } catch {
      setVeri('hata');
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void yukle();
    }, [yukle]),
  );

  const toplam = veri && veri !== 'hata' ? veri.sayfalar.length : 0;
  const bugun = localIso();
  const kunye = useMemo(
    () => ({
      tarih: gazeteTarihi(bugun),
      sayi: sayiNo(bugun),
      baski: veri && veri !== 'hata' ? veri.baski : '',
    }),
    [bugun, veri],
  );

  /** f'yi hedefe götürür; bitince sayfa değişir (ileri: +1, geri: -1) ya da eski haline döner. */
  const bitir = useCallback(
    (y: 'ileri' | 'geri', tamam: boolean) => {
      const hedef = y === 'ileri' ? (tamam ? 1 : 0) : tamam ? 0 : 1;
      Animated.timing(f, {
        toValue: hedef,
        duration: tamam ? SURE : 320,
        easing: EASE,
        useNativeDriver: true,
      }).start(() => {
        if (tamam) setI((x) => x + (y === 'ileri' ? 1 : -1));
        f.setValue(0);
        setYon(null);
        mesgul.current = false;
      });
    },
    [f],
  );
  const cevir = (y: 'ileri' | 'geri') => {
    if (mesgul.current) return;
    if (y === 'ileri' ? i >= toplam - 1 : i <= 0) return;
    mesgul.current = true;
    f.setValue(y === 'ileri' ? 0 : 1);
    setYon(y);
    bitir(y, true);
  };

  const durum = useRef({ i, toplam });
  useEffect(() => {
    durum.current = { i, toplam };
  }, [i, toplam]);
  const genislik = useRef(w);
  const surukle = useRef<'ileri' | 'geri' | null>(null);
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        !mesgul.current && Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderGrant: () => {
        mesgul.current = true;
        surukle.current = null;
      },
      onPanResponderMove: (_, g) => {
        const { i: n, toplam: t } = durum.current;
        const y = g.dx < 0 ? 'ileri' : 'geri';
        if ((y === 'ileri' && n >= t - 1) || (y === 'geri' && n <= 0)) return;
        if (!surukle.current) {
          surukle.current = y;
          setYon(y);
        }
        if (surukle.current !== y) return;
        const p = Math.min(1, Math.abs(g.dx) / (genislik.current * 0.85));
        f.setValue(y === 'ileri' ? p : 1 - p);
      },
      onPanResponderRelease: (_, g) => {
        const y = surukle.current;
        if (!y) {
          mesgul.current = false;
          return;
        }
        const yol = Math.abs(g.dx) / genislik.current;
        bitir(y, yol > 0.3 || Math.abs(g.vx) > 0.5);
      },
      onPanResponderTerminate: () => {
        if (surukle.current) bitir(surukle.current, false);
        else mesgul.current = false;
      },
    }),
  ).current;
  const [paylasiyor, setPaylasiyor] = useState(false);
  const [paylasNotu, setPaylasNotu] = useState<string | null>(null);
  /** Gazeteyi PDF yapıp paylaşım menüsünü açar; PDF olmazsa (web) manşetleri metin olarak paylaşır. */
  const paylas = async () => {
    if (!veri || veri === 'hata') return;
    setPaylasiyor(true);
    setPaylasNotu(null);
    try {
      const Print = await import('expo-print');
      const Sharing = await import('expo-sharing');
      const { uri } = await Print.printToFileAsync({ html: gazeteHtml(veri.sayfalar, kunye) });
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Pusula Gazete' });
    } catch {
      try {
        const r = await paylasMenusu(
          gazeteMetni(veri.sayfalar, kunye, SITE_ADRESI),
          'Tarım Pusula Gazetesi',
        );
        if (r === 'kopyalandi') setPaylasNotu('Metin kopyalandı; istediğin yere yapıştır.');
      } catch {
        setPaylasNotu('Paylaşılamadı. Biraz sonra yeniden dene.');
      }
    } finally {
      setPaylasiyor(false);
    }
  };
  const olc = (e: LayoutChangeEvent) => {
    setW(e.nativeEvent.layout.width);
    genislik.current = e.nativeEvent.layout.width;
  };

  if (veri === null)
    return (
      <Screen title="Pusula Gazete">
        <Iskelet rows={3} />
      </Screen>
    );
  if (veri === 'hata')
    return (
      <Screen title="Pusula Gazete">
        <YuklemeHatasi onRetry={() => void yukle()} />
      </Screen>
    );

  const ac = (id: string) =>
    router.push(
      `/haber?id=${encodeURIComponent(id)}${veri.fieldId ? `&fieldId=${veri.fieldId}` : ''}`,
    );
  const sayfa = (n: number) => (
    <Sayfa p={veri.sayfalar[n]!} no={n + 1} toplam={toplam} kunye={kunye} onAc={ac} />
  );

  // İleri: dönen sayfa i, altta i+1. Geri: dönen sayfa i-1, altta i.
  const donenNo = yon === 'geri' ? i - 1 : i;
  const altNo = yon === 'ileri' ? i + 1 : i;
  const aci = f.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-180deg'] });
  const kenarX = f.interpolate({
    inputRange: KENAR_GIRIS,
    outputRange: KENAR_CIKIS.map((c) => c * w),
  });
  const donus = {
    transform: [
      { perspective: 1500 },
      { translateX: -w / 2 },
      { rotateY: aci },
      { translateX: w / 2 },
    ],
    // Yalnız ön yüz: yarıdan sonra sayfa ekranın solunda kalır, çizilmez.
    opacity: f.interpolate({ inputRange: [0, 0.499, 0.5, 1], outputRange: [1, 1, 0, 0] }),
  };
  const altKarart = f.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.32, 0.12, 0] });
  const isik = f.interpolate({ inputRange: [0, 0.18, 0.4, 0.5], outputRange: [0, 0.22, 0.06, 0] });
  const koyu = f.interpolate({ inputRange: [0, 0.2, 0.5], outputRange: [0, 0.05, 0.55] });
  const golgeGorunur = f.interpolate({
    inputRange: [0, 0.04, 0.5, 0.56],
    outputRange: [0, 1, 1, 0],
  });
  const katlama = f.interpolate({ inputRange: [0, 0.12, 0.45], outputRange: [0, 0.4, 0.1] });
  const sahneYuk = Math.max(500, ekran.height - 285);

  return (
    <Screen title="Pusula Gazete">
      <View
        style={[s.sahne, { height: sahneYuk }]}
        onLayout={olc}
        {...pan.panHandlers}
        testID="gazete"
      >
        {yon ? (
          <View style={StyleSheet.absoluteFill}>
            {sayfa(altNo)}
            <Animated.View
              pointerEvents="none"
              style={[s.kaplama, { backgroundColor: '#000', opacity: altKarart }]}
            />
            <Animated.View
              pointerEvents="none"
              style={[s.dusenGolge, { opacity: golgeGorunur, transform: [{ translateX: kenarX }] }]}
            >
              {[0.3, 0.22, 0.15, 0.1, 0.06, 0.03].map((o, k) => (
                <View key={k} style={{ width: 9, backgroundColor: `rgba(0,0,0,${o})` }} />
              ))}
            </Animated.View>
          </View>
        ) : null}
        <Animated.View style={[StyleSheet.absoluteFill, yon ? donus : null]}>
          {sayfa(yon ? donenNo : i)}
          {yon ? (
            <>
              <Animated.View
                pointerEvents="none"
                style={[s.kaplama, { backgroundColor: '#FFF', opacity: isik }]}
              />
              <Animated.View
                pointerEvents="none"
                style={[s.kaplama, { backgroundColor: '#1A1208', opacity: koyu }]}
              />
              <Animated.View pointerEvents="none" style={[s.katlama, { opacity: katlama }]}>
                <View style={{ width: 10, backgroundColor: 'rgba(255,255,255,0.28)' }} />
                <View style={{ width: 14, backgroundColor: 'rgba(0,0,0,0.16)' }} />
              </Animated.View>
            </>
          ) : null}
          <View pointerEvents="none" style={s.sirt} />
        </Animated.View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Gazeteyi paylaş"
        onPress={() => void paylas()}
        style={s.paylas}
        testID="gazete-paylas"
      >
        <Text style={s.paylasYazi}>{paylasiyor ? 'Hazırlanıyor...' : 'Gazeteyi paylaş'}</Text>
      </Pressable>
      {paylasNotu ? <Text style={s.paylasNot}>{paylasNotu}</Text> : null}
      <View style={s.alt}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Önceki sayfa"
          disabled={i <= 0}
          onPress={() => cevir('geri')}
          style={[s.dugme, i <= 0 && { opacity: 0.35 }]}
        >
          <Text style={s.dugmeYazi}>‹ Önceki</Text>
        </Pressable>
        <Text style={s.altYazi}>
          {i + 1} / {toplam}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sonraki sayfa"
          disabled={i >= toplam - 1}
          onPress={() => cevir('ileri')}
          style={[s.dugme, i >= toplam - 1 && { opacity: 0.35 }]}
          testID="gazete-sonraki"
        >
          <Text style={s.dugmeYazi}>Sonraki ›</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  sahne: { borderRadius: 6, overflow: 'hidden', backgroundColor: '#2B3033' },
  kaplama: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  dusenGolge: { position: 'absolute', left: 0, top: 0, bottom: 0, flexDirection: 'row' },
  katlama: { position: 'absolute', right: 0, top: 0, bottom: 0, flexDirection: 'row' },
  sayfa: { flex: 1, backgroundColor: KAGIT, borderWidth: 5, borderColor: KAGIT_KENAR },
  sayfaIc: { flexGrow: 1, padding: 14, paddingLeft: 20, paddingBottom: 24, gap: 12 },
  kunye: { alignItems: 'center', gap: 5 },
  gazeteAdi: { fontFamily: SERIF, fontSize: 26, fontWeight: '900', color: MUREKKEP },
  kurdele: { alignSelf: 'stretch', paddingVertical: 4, paddingHorizontal: 8, alignItems: 'center' },
  kurdeleYazi: { fontFamily: SERIF, fontSize: 12, fontWeight: '700', color: '#FFF' },
  kunyeSatir: { flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch' },
  kunyeYazi: { fontFamily: SERIF, fontSize: 12, color: SOLUK, fontStyle: 'italic' },
  ustBaslik: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    borderBottomWidth: 2,
    borderColor: MUREKKEP,
    paddingBottom: 4,
    gap: 8,
  },
  ustAd: { fontFamily: SERIF, fontSize: 13, fontWeight: '900', color: MUREKKEP, flexShrink: 1 },
  cizgiKalin: { alignSelf: 'stretch', height: 3, backgroundColor: MUREKKEP },
  cizgiCift: {
    alignSelf: 'stretch',
    height: 5,
    borderTopWidth: 2,
    borderBottomWidth: 1,
    borderColor: MUREKKEP,
  },
  bolumBandi: { paddingVertical: 5, paddingHorizontal: 10 },
  bolum: { fontFamily: SERIF, fontSize: 13, fontWeight: '800', color: '#FFF', letterSpacing: 2 },
  etiketSatir: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  etiketKutu: { paddingHorizontal: 8, paddingVertical: 2 },
  etiketYazi: {
    fontFamily: SERIF,
    fontSize: 12,
    fontWeight: '800',
    color: '#FFF',
    letterSpacing: 1.5,
  },
  etiketCizgi: { flex: 1, height: 2 },
  fotoKutu: { borderWidth: 1.5, padding: 2, backgroundColor: '#FFFDF7' },
  manset: { fontFamily: SERIF, fontSize: 25, lineHeight: 30, fontWeight: '900', color: MUREKKEP },
  haberBaslik: {
    fontFamily: SERIF,
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '800',
    color: MUREKKEP,
  },
  metin: { fontFamily: SERIF, fontSize: 13, lineHeight: 18, color: MUREKKEP },
  metinBuyuk: { fontSize: 14, lineHeight: 20, textAlign: 'justify' },
  neden: { fontFamily: SERIF, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  kaynak: { fontFamily: SERIF, fontSize: 12, color: SOLUK, fontStyle: 'italic' },
  sutunlar: { flexDirection: 'row', gap: 10 },
  sutun: { flex: 1, gap: 14 },
  sutunAyraci: { width: 1, backgroundColor: MUREKKEP, opacity: 0.5 },
  kutu: { borderWidth: 2, backgroundColor: '#FBF5E4' },
  kutuUst: { paddingVertical: 5, paddingHorizontal: 10 },
  kutuBaslik: { fontFamily: SERIF, fontSize: 14, fontWeight: '800', color: '#FFF' },
  kutuSatir: { fontFamily: SERIF, fontSize: 13, lineHeight: 18, color: MUREKKEP },
  sayfaNo: { fontFamily: SERIF, fontSize: 12, color: SOLUK, textAlign: 'center', marginTop: 4 },
  sirt: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 12,
    backgroundColor: 'rgba(40,30,15,0.12)',
  },
  paylas: {
    marginTop: 10,
    borderWidth: 1.5,
    borderColor: MUREKKEP,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  paylasYazi: { fontFamily: SERIF, fontSize: 14, fontWeight: '700', color: MUREKKEP },
  paylasNot: { fontFamily: SERIF, fontSize: 12, color: SOLUK, marginTop: 4 },
  alt: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
  },
  dugme: {
    backgroundColor: MUREKKEP,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  dugmeYazi: { fontFamily: SERIF, fontSize: 14, fontWeight: '700', color: KAGIT },
  altYazi: { fontFamily: SERIF, fontSize: 14, color: MUREKKEP },
});
