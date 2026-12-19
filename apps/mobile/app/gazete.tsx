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
import { Screen } from '../src/components/Screen';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import {
  gazeteSayfalari,
  gazeteTarihi,
  sayiNo,
  type GazeteHaberi,
  type GazeteSayfasi,
} from '../src/gazete/model';
import { localIso } from '../src/home/model';
import { withDeadline } from '../src/load/deadline';
import { kv } from '../src/offline/kvStore';
import { api } from '../src/session';
import { loadAnnouncements } from '../src/today/announcements';
import { gosterilir } from '../src/today/duyuru';
import { SELECTED } from '../src/today/load';

const KAGIT = '#EADFC6';
const KAGIT_KOYU = '#DCCDAB';
const MUREKKEP = '#2B2118';
const SOLUK = '#5E4F3E';
const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' });

function Haber({
  h,
  buyuk,
  onAc,
}: {
  h: GazeteHaberi;
  buyuk?: boolean;
  onAc: (id: string) => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => h.id && onAc(h.id)}
      style={({ pressed }) => [{ gap: 4 }, pressed && { opacity: 0.7 }]}
    >
      {h.neden ? <Text style={s.neden}>{h.neden.toLocaleUpperCase('tr-TR')}</Text> : null}
      <Text style={buyuk ? s.manset : s.haberBaslik}>{h.baslik}</Text>
      <Text style={[s.metin, buyuk ? s.metinBuyuk : { textAlign: 'left' }]}>{h.ozet}</Text>
      <Text style={s.kaynak}>
        {h.kaynak}
        {h.tarih ? ` · ${gazeteTarihi(h.tarih).split(' ').slice(0, 2).join(' ')}` : ''}
      </Text>
    </Pressable>
  );
}

/** Tek gazete sayfası: başlık (ön sayfada künye), manşet, iki sütun haber, kutu. */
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
  const sol = p.haberler.filter((_, i) => i % 2 === 0);
  const sag = p.haberler.filter((_, i) => i % 2 === 1);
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
          <View style={s.kunyeSatir}>
            <Text style={s.kunyeYazi}>{kunye.tarih}</Text>
            <Text style={s.kunyeYazi}>Sayı {kunye.sayi}</Text>
          </View>
          <View style={s.cizgiCift} />
          <Text style={s.baski}>
            Haftalık Gazete · {kunye.baski} okuyucusuna özel ön sayfa · Resmî kaynaklardan
            derlenmiştir
          </Text>
        </View>
      ) : (
        <View style={s.ustBaslik}>
          <Text style={s.ustAd} numberOfLines={1}>
            TARIM PUSULA GAZETESİ
          </Text>
          <Text style={s.kunyeYazi}>{kunye.tarih}</Text>
        </View>
      )}
      <View style={s.bolumKutu}>
        <View style={s.cizgiInce} />
        <Text style={s.bolum}>{p.bolum.toLocaleUpperCase('tr-TR')}</Text>
        <View style={s.cizgiInce} />
      </View>
      {p.manset ? <Haber h={p.manset} buyuk onAc={onAc} /> : null}
      {!p.manset && !p.haberler.length && !p.kutu ? (
        <Text style={s.metin}>
          Bugünkü sayıda bölgeniz için yeni haber bulunmuyor. Resmî kaynaklar günde beş kez taranır;
          yeni haberler bir sonraki sayıda yer alır.
        </Text>
      ) : null}
      {p.haberler.length ? (
        <>
          <View style={s.ayirac} />
          <View style={s.sutunlar}>
            <View style={s.sutun}>
              {sol.map((h, i) => (
                <Haber key={i} h={h} onAc={onAc} />
              ))}
            </View>
            {sag.length ? <View style={s.sutunAyraci} /> : null}
            {sag.length ? (
              <View style={s.sutun}>
                {sag.map((h, i) => (
                  <Haber key={i} h={h} onAc={onAc} />
                ))}
              </View>
            ) : null}
          </View>
        </>
      ) : null}
      {p.kutu ? (
        <View style={s.kutu}>
          <Text style={s.kutuBaslik}>{p.kutu.baslik}</Text>
          {p.kutu.satirlar.map((x, i) => (
            <Text key={i} style={s.kutuSatir}>
              {`▪ ${x}`}
            </Text>
          ))}
          {p.kutu.kaynak ? <Text style={s.kaynak}>Kaynak: {p.kutu.kaynak}</Text> : null}
        </View>
      ) : null}
      <Text style={s.sayfaNo}>
        Sayfa {no} / {toplam}
      </Text>
    </ScrollView>
  );
}

/**
 * Pusula Gazete (19.12.2026): haberler ve haftalık özet eski usul gazete sayfaları olarak. Sayfa parmakla
 * sürüklenerek ya da düğmeyle 3B çevrilir (sol kenardan perspektifli dönüş, gölge). Yalnız RN Animated:
 * yeni yerel modül yok, OTA ile gider. Ana sayfadaki haber şeridi ve akış değişmez.
 */
export default function Gazete() {
  const router = useRouter();
  const ekran = useWindowDimensions();
  const [veri, setVeri] = useState<
    { sayfalar: GazeteSayfasi[]; baski: string; fieldId: string | null } | null | 'hata'
  >(null);
  const [i, setI] = useState(0);
  const [yon, setYon] = useState<'ileri' | 'geri' | null>(null);
  const [w, setW] = useState(360);
  const ilerleme = useRef(new Animated.Value(0)).current;
  const mesgul = useRef(false);

  const yukle = useCallback(async () => {
    setVeri(null);
    try {
      const r = await withDeadline(
        (async () => {
          const alanlar: FieldDto[] = await api.fields().catch(() => []);
          const secili = await kv.get(SELECTED);
          const f = alanlar.find((x) => x.id === secili) ?? alanlar[0] ?? null;
          const [listeler, ozet, urunler] = await Promise.all([
            Promise.all(alanlar.map((a) => loadAnnouncements(api, kv, a.id))),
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
            baski: okuyucu.ilceler[0] ?? f?.province ?? 'Türkiye',
            fieldId: f?.id ?? null,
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

  /** Çevirmeyi bitirir (ya da geri bırakır); `tamam` ise sayfa değişir. */
  const bitir = useCallback(
    (y: 'ileri' | 'geri', tamam: boolean) => {
      Animated.timing(ilerleme, {
        toValue: tamam ? 1 : 0,
        duration: tamam ? 520 : 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        if (tamam) setI((x) => x + (y === 'ileri' ? 1 : -1));
        ilerleme.setValue(0);
        setYon(null);
        mesgul.current = false;
      });
    },
    [ilerleme],
  );
  const cevir = (y: 'ileri' | 'geri') => {
    if (mesgul.current) return;
    if (y === 'ileri' ? i >= toplam - 1 : i <= 0) return;
    mesgul.current = true;
    setYon(y);
    bitir(y, true);
  };

  const durum = useRef({ i, toplam });
  useEffect(() => {
    durum.current = { i, toplam };
  }, [i, toplam]);
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        !mesgul.current && Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderGrant: () => {
        mesgul.current = true;
      },
      onPanResponderMove: (_, g) => {
        const { i: n, toplam: t } = durum.current;
        const y = g.dx < 0 ? 'ileri' : 'geri';
        if ((y === 'ileri' && n >= t - 1) || (y === 'geri' && n <= 0)) return;
        setYon((o) => o ?? y);
        ilerleme.setValue(Math.min(1, Math.abs(g.dx) / (genislik.current * 0.9)));
      },
      onPanResponderRelease: (_, g) => {
        const { i: n, toplam: t } = durum.current;
        const y = g.dx < 0 ? 'ileri' : 'geri';
        if ((y === 'ileri' && n >= t - 1) || (y === 'geri' && n <= 0)) {
          mesgul.current = false;
          return;
        }
        bitir(y, Math.abs(g.dx) > genislik.current * 0.3 || Math.abs(g.vx) > 0.6);
      },
      onPanResponderTerminate: () => bitir('ileri', false),
    }),
  ).current;
  const genislik = useRef(w);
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

  // İleri: üstteki sayfa (i) 0° → -180° döner, altta i+1 görünür. Geri: üstteki (i-1) -180° → 0° gelir.
  const ustNo = yon === 'geri' ? i - 1 : i;
  const altNo = yon === 'ileri' ? i + 1 : i;
  const aci = ilerleme.interpolate({
    inputRange: [0, 1],
    outputRange: yon === 'geri' ? ['-180deg', '0deg'] : ['0deg', '-180deg'],
  });
  const ustGolge = ilerleme.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: yon === 'geri' ? [0, 0.35, 0] : [0, 0.35, 0.35],
  });
  const altGolge = ilerleme.interpolate({
    inputRange: [0, 1],
    outputRange: yon === 'geri' ? [0, 0.3] : [0.3, 0],
  });
  const donus = {
    transform: [
      { perspective: 1600 },
      { translateX: -w / 2 },
      { rotateY: aci },
      { translateX: w / 2 },
    ],
  };

  return (
    <Screen title="Pusula Gazete">
      <View
        style={[s.sahne, { height: Math.max(480, ekran.height - 250) }]}
        onLayout={olc}
        {...pan.panHandlers}
        testID="gazete"
      >
        {yon ? (
          <View style={StyleSheet.absoluteFill}>
            {sayfa(altNo)}
            <Animated.View pointerEvents="none" style={[s.golge, { opacity: altGolge }]} />
          </View>
        ) : null}
        <Animated.View
          style={[StyleSheet.absoluteFill, yon ? donus : null, { backfaceVisibility: 'hidden' }]}
        >
          {sayfa(yon ? ustNo : i)}
          <Animated.View pointerEvents="none" style={[s.golge, { opacity: yon ? ustGolge : 0 }]} />
          <View pointerEvents="none" style={s.sirt} />
        </Animated.View>
      </View>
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
  sahne: { borderRadius: 6, overflow: 'hidden', backgroundColor: '#3B3127' },
  sayfa: { flex: 1, backgroundColor: KAGIT, borderWidth: 6, borderColor: KAGIT_KOYU },
  sayfaIc: { flexGrow: 1, padding: 16, paddingLeft: 22, paddingBottom: 28, gap: 10 },
  kunye: { alignItems: 'center', gap: 4 },
  gazeteAdi: {
    fontFamily: SERIF,
    fontSize: 22,
    fontWeight: '900',
    color: MUREKKEP,
  },
  kunyeSatir: { flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch' },
  kunyeYazi: { fontFamily: SERIF, fontSize: 12, color: SOLUK, fontStyle: 'italic' },
  baski: { fontFamily: SERIF, fontSize: 12, color: SOLUK },
  ustBaslik: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    borderBottomWidth: 2,
    borderColor: MUREKKEP,
    paddingBottom: 4,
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
  ayirac: { height: 1, alignSelf: 'stretch', backgroundColor: MUREKKEP },
  cizgiInce: { flex: 1, height: 1, backgroundColor: MUREKKEP, alignSelf: 'center' },
  bolumKutu: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 2 },
  bolum: { fontFamily: SERIF, fontSize: 13, fontWeight: '700', color: MUREKKEP, letterSpacing: 2 },
  manset: { fontFamily: SERIF, fontSize: 25, lineHeight: 30, fontWeight: '900', color: MUREKKEP },
  haberBaslik: {
    fontFamily: SERIF,
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '700',
    color: MUREKKEP,
  },
  metin: { fontFamily: SERIF, fontSize: 13, lineHeight: 18, color: MUREKKEP, textAlign: 'justify' },
  metinBuyuk: { fontSize: 14, lineHeight: 20 },
  neden: { fontFamily: SERIF, fontSize: 12, fontWeight: '700', color: '#8A2B1D', letterSpacing: 1 },
  kaynak: { fontFamily: SERIF, fontSize: 12, color: SOLUK, fontStyle: 'italic' },
  sutunlar: { flexDirection: 'row', gap: 10 },
  sutun: { flex: 1, gap: 14 },
  sutunAyraci: { width: 1, backgroundColor: MUREKKEP, opacity: 0.6 },
  kutu: {
    borderWidth: 1.5,
    borderColor: MUREKKEP,
    padding: 10,
    gap: 4,
    backgroundColor: '#E3D6B8',
  },
  kutuBaslik: { fontFamily: SERIF, fontSize: 15, fontWeight: '900', color: MUREKKEP },
  kutuSatir: { fontFamily: SERIF, fontSize: 13, lineHeight: 18, color: MUREKKEP },
  sayfaNo: { fontFamily: SERIF, fontSize: 12, color: SOLUK, textAlign: 'center', marginTop: 6 },
  golge: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#000' },
  sirt: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 14,
    backgroundColor: 'rgba(60,40,20,0.18)',
  },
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
