import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  scrollTo,
  useAnimatedRef,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, fontFamily, homeColors, Yayli } from '@tarim/ui';
import { DemoBadge } from '../components/DemoBadge';
import { HOME_ICONS, HomeIconButton } from '../components/HomeIcons';
import { ImageSlot } from '../components/ImageSlot';
import { HavaEfekti } from '../design/HavaEfekti';
import { AcilirGovde, YAY } from '../design/Hareket';
import type { HavaSahne } from '../design/havaSahne';
import { tr } from '../i18n/tr';
import { hedefRef } from '../tanitim/hedef';
import { YardimDugmesi } from '../tanitim/YardimDugmesi';
import type { useTanitimKaydirici } from '../tanitim/useKaydirici';
import {
  CARD_INTERVAL_MS,
  dateBox,
  emptyText,
  fitFontSize,
  HOME_TABS,
  MAX_CARDS,
  nextCardIndex,
  type HomeCard,
  type HomeRow,
  type HomeTab,
} from './model';

const t = tr.home;

/** Kartın bir sonrakine kayma süresi (ms): göz takip edebilsin diye yavaş. */
const KAYIS_MS = 1000;

/**
 * Hedef görselden (docs/referans/anasayfa_hedef.png) ölçülen yerleşim, 390 px genişlik için. Ekran
 * genişliğiyle orantılı ölçeklenir (en çok 430 px). Ölçüm yöntemi ve sapmalar: docs/gorsel/ANASAYFA_FARK.md.
 */
export const HOME_LAYOUT = {
  bandH: 125,
  emblem: { x: 7, y: 3, w: 77, h: 97 },
  // G23 (Mustafa): ikonlar ve slayt kartları hedeften "bir tık" büyük.
  icon: { cx0: 105.8, pitch: 43.2, cy: 46.1, d: 42 },
  // 13.12 (Mustafa): ekranda tam 4 kart, daha büyük resim ve yazı.
  strip: { top: 8, pad: 6, gap: 5, perView: 4, title: 62 },
  farmer: { x: 84.3, w: 44, h: 86 },
  name: { w: 185.4, padTop: 31 },
  tabs: { gap: 7.7, ml: 8.7, mr: 7.4, headH: 52.6 },
  rows: { padL: 8.6, padR: 8.1, padTop: 7.4, gap: 12.6, h: 61, date: 61.3, between: 5.6 },
} as const;

/** Ölçek: ekran genişliği / 390 (en çok 430 px'e göre). */
export function useHomeScale(): number {
  const { width } = useWindowDimensions();
  return Math.min(width, 430) / 390;
}

const L = HOME_LAYOUT;

/** Kısa ekran: alt listeye yer kalsın diye kart ve arazi bloğu küçülür. */
const useKisaEkran = () => useWindowDimensions().height < 740;

/**
 * Tüm ana sayfaya yayılan hava katmanı (MP-4): güneşli → sıcak ışık, yağmurlu → ekran boyunca yağmur, karlı → kar,
 * bulutlu → süzülen bulut, sisli → sis. Dokunuşu engellemez; üst bandın altından başlar (bantta kendi efekti var).
 */
export function GovdeHavasi({ sahne }: { sahne: HavaSahne }) {
  const insets = useSafeAreaInsets();
  const k = useHomeScale();
  const { width, height } = useWindowDimensions();
  const ust = L.bandH * k + insets.top;
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, right: 0, top: ust, bottom: 0 }}
    >
      <HavaEfekti sahne={sahne} w={width} h={Math.max(0, height - ust)} govde />
    </View>
  );
}

/** Üst bant: amblem + 7 yuvarlak ikon. Üst boşluk safe-area'dan gelir (saat/çentik ile karışmaz). */
export function TopBand({
  unread,
  sahne = 'yok',
  onMenu,
}: {
  unread: number;
  sahne?: HavaSahne;
  onMenu?: () => void;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const k = useHomeScale();
  const { width } = useWindowDimensions();
  const top = insets.top;
  const d = L.icon.d * k;
  return (
    <View style={[styles.band, { height: L.bandH * k + top }]} testID="ana-bant">
      <LinearGradient
        colors={['#5CC3C3', homeColors.band, '#45ABAC']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Hedefteki açık bölge: üstte x≈210'dan sağ kenarda y≈115'e inen köşegenin sağı. */}
      <View
        style={[
          styles.stripe,
          { left: 140 * k, top: top - 298 * k, width: 600 * k, height: 400 * k },
        ]}
        pointerEvents="none"
      />
      {/* G26: o günün havası bantta (güneş ışığı, yağmur, kar, bulut, gece yıldızları). */}
      <HavaEfekti sahne={sahne} w={Math.min(width, 430)} h={L.bandH * k + top} />
      <ImageSlot
        name="amblem.png"
        label={`${t.emblem}: ${tr.app.name}`}
        style={{
          position: 'absolute',
          left: L.emblem.x * k,
          top: top + L.emblem.y * k,
          width: L.emblem.w * k,
          height: L.emblem.h * k,
          zIndex: 2,
        }}
        testID="amblem"
      />
      {HOME_ICONS.map((item, i) => (
        <HomeIconButton
          key={item.key}
          item={item}
          size={d}
          pitch={44}
          badge={item.key === 'bildirim' ? unread : undefined}
          onPress={() => (item.route === '#menu' ? onMenu?.() : router.push(item.route as never))}
          style={{
            position: 'absolute',
            left: (L.icon.cx0 + i * L.icon.pitch) * k - 22,
            top: top + L.icon.cy * k - 22,
            zIndex: 2,
          }}
        />
      ))}
      {/* Mavi ampul: menü düğmesinin hemen altında; ana sayfanın tanıtımını yeniden açar. */}
      <YardimDugmesi
        boyut={32}
        sesStyle={{
          position: 'absolute',
          left: (L.icon.cx0 + (HOME_ICONS.length - 1) * L.icon.pitch) * k - 22 - 46,
          top: top + L.icon.cy * k + 20,
          zIndex: 3,
        }}
        style={{
          position: 'absolute',
          left: (L.icon.cx0 + (HOME_ICONS.length - 1) * L.icon.pitch) * k - 22,
          top: top + L.icon.cy * k + 20,
          zIndex: 3,
        }}
      />
      <View style={styles.demo} pointerEvents="none">
        <DemoBadge />
      </View>
    </View>
  );
}

/**
 * Yatay kayan kart şeridi: ekranda 4 kart; 3 sn'de bir bir kart ilerler, parmak üstündeyken bekler. Liste bir
 * kez daha (kopya) çizilir; sona gelince başa sessizce döner (sonsuz döngü).
 * Kart yoksa (boş durum) yalnız yer tutar, içerik göstermez.
 */
export function CardStrip({ items, onOpen }: { items: HomeCard[]; onOpen: (c: HomeCard) => void }) {
  const ref = useAnimatedRef<ComponentRef<typeof Animated.ScrollView>>();
  const [paused, setPaused] = useState(false);
  const index = useRef(0);
  const k = useHomeScale();
  const { width: ekranGen } = useWindowDimensions();
  const kisa = useKisaEkran();
  const { pad, gap, perView } = L.strip;
  const cardW = (Math.min(ekranGen, 430) - 2 * pad - (perView - 1) * gap) / perView;
  const cardH = Math.round(cardW * (kisa ? 1.25 : 1.55));
  const step = cardW + gap;
  const shown = items.slice(0, MAX_CARDS);
  // Kopya yalnız kartlar ekrana sığmıyorsa çizilir; 2-3 haberde aynı kart iki kez görünmesin.
  const loop = shown.length > perView;

  // Kendiliğinden kayış arayüz iş parçacığında yürür: uygulama veri yüklerken de takılmaz.
  const konum = useRef(0);
  const hedef = useSharedValue(0);
  const oto = useSharedValue(false);
  useDerivedValue(() => {
    if (oto.value) scrollTo(ref, hedef.value, 0, false);
  });
  useEffect(() => {
    if (paused || !loop) return;
    const timer = setInterval(() => {
      index.current = nextCardIndex(index.current, shown.length + 1);
      if (index.current === 0) {
        // Kopya listenin başı asıl listenin başıyla aynı görünür: sessizce başa dönülür.
        konum.current = 0;
        index.current = 1;
      }
      const x = index.current * step;
      hedef.value = konum.current;
      oto.value = true;
      hedef.value = withTiming(
        x,
        { duration: KAYIS_MS, easing: Easing.bezier(0.45, 0, 0.1, 1) },
        () => {
          oto.value = false;
        },
      );
      konum.current = x;
    }, CARD_INTERVAL_MS);
    return () => {
      clearInterval(timer);
      oto.value = false;
    };
  }, [paused, loop, shown.length, step, hedef, oto]);

  const block = { height: cardH + L.strip.title + 3, marginTop: L.strip.top * k - 3 };
  if (shown.length === 0) return <View style={block} testID="kart-seridi-bos" />;
  const card = (c: HomeCard, i: number, copy: boolean) => (
    <Yayli
      olcek={0.94}
      key={`${copy ? 'k' : 'a'}-${c.id}`}
      accessibilityRole="button"
      accessibilityLabel={c.title}
      accessibilityElementsHidden={copy}
      importantForAccessibility={copy ? 'no-hide-descendants' : 'auto'}
      testID={copy ? 'kart-seridi-kopya' : 'kart-seridi-kart'}
      onPress={() => onOpen(c)}
      style={{ width: cardW }}
    >
      {/* Kabartma: ince beyaz çerçeve, üstte ışık, altta gölge. */}
      <View style={[styles.kartKabartma, { borderRadius: 16 * k }]}>
        <ImageSlot
          name={c.image}
          uri={c.uri}
          label={c.title}
          testID={copy ? undefined : `kart-gorsel-${i + 1}`}
          style={{ width: cardW - 4, height: cardH - 4, borderRadius: 14.5 * k }}
        />
      </View>
      <Text style={styles.cardTitle} numberOfLines={4}>
        {c.title}
      </Text>
    </Yayli>
  );
  return (
    <Animated.ScrollView
      ref={(n) => {
        ref(n as never);
        return hedefRef('ana.kartlar')(n);
      }}
      horizontal
      showsHorizontalScrollIndicator={false}
      testID="kart-seridi"
      contentContainerStyle={{ paddingHorizontal: pad, paddingTop: 3, gap }}
      snapToInterval={step}
      decelerationRate="fast"
      // Parmak üstündeyken bekler; kaldırınca döngü sürer.
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      onTouchCancel={() => setPaused(false)}
      onScrollBeginDrag={() => setPaused(true)}
      onScrollEndDrag={() => setPaused(false)}
      onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
        konum.current = e.nativeEvent.contentOffset.x;
      }}
      scrollEventThrottle={32}
      onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
        setPaused(false);
        konum.current = e.nativeEvent.contentOffset.x;
        index.current = Math.round(e.nativeEvent.contentOffset.x / step) % shown.length;
      }}
      style={[styles.strip, block]}
    >
      {shown.map((c, i) => card(c, i, false))}
      {loop ? shown.map((c, i) => card(c, i, true)) : null}
    </Animated.ScrollView>
  );
}

/** Uzun ad/il satırı tek satıra sığsın diye yazı küçülür (web'de adjustsFontSizeToFit yok). */
function fitStyle(text: string, width: number) {
  const size = fitFontSize(text, width);
  return { fontSize: size, lineHeight: Math.round(size * 1.16) };
}

/** Çiftçi çizimi: ayakları yerde, çok hafif nefes alır. */
function Ciftci({ w, h }: { w: number; h: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withRepeat(
      withTiming(1, { duration: 2100, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [v]);
  const st = useAnimatedStyle(() => ({
    transformOrigin: 'bottom',
    transform: [{ scaleY: 1 + v.value * 0.018 }, { rotate: `${-0.7 + v.value * 1.4}deg` }],
  }));
  return (
    <Animated.View style={st}>
      <ImageSlot
        name="ciftci.png"
        label={t.farmer}
        style={{ width: w, height: h }}
        testID="ciftci"
      />
    </Animated.View>
  );
}

/** Çiftçi çizimi + arazi adı (büyük, turkuaz) ve il/ilçe; dokununca arazi değiştirici açılır. */
export function FieldBlock({
  name,
  place,
  onPress,
  canSwitch,
}: {
  /** Arazi yoksa (boş durum) verilmez: yalnız çizim görünür. */
  name?: string;
  place?: string;
  onPress?: () => void;
  canSwitch?: boolean;
}) {
  const k = useHomeScale() * (useKisaEkran() ? 0.82 : 1);
  return (
    <View style={[styles.fieldRow, { height: L.farmer.h * k, paddingLeft: L.farmer.x * k }]}>
      <Ciftci w={L.farmer.w * k} h={L.farmer.h * k} />
      {name ? (
        <Yayli
          olcek={0.95}
          ref={hedefRef('ana.arazi')}
          accessibilityRole="button"
          accessibilityLabel={canSwitch ? `${t.switchField}: ${name}` : name}
          testID="arazi-blogu"
          disabled={!canSwitch}
          onPress={onPress}
          style={[styles.fieldText, { width: L.name.w * k, paddingTop: L.name.padTop * k }]}
        >
          <Text
            style={[styles.fieldName, fitStyle(name, L.name.w * k)]}
            numberOfLines={1}
            testID="bugun-tarla"
          >
            {name}
          </Text>
          <Text
            style={[styles.fieldName, fitStyle(place ?? '', L.name.w * k)]}
            numberOfLines={1}
            testID="arazi-yer"
          >
            {place}
          </Text>
        </Yayli>
      ) : null}
    </View>
  );
}

/** Sekmeli liste kartı: sekme başlığı sabit, liste kendi içinde kayar. */
export function TabsCard({
  tab,
  onTab,
  rows,
  empty,
  ust,
  sensor,
  kaydirici,
}: {
  /** Listenin en üstünde, listeyle birlikte kayan içerik (don kartı, çevrimdışı notu). */
  ust?: ReactNode;
  /** "Sensör Verileri" sekmesinin gövdesi. */
  sensor?: ReactNode;
  kaydirici?: ReturnType<typeof useTanitimKaydirici>;
  tab: HomeTab;
  onTab: (t: HomeTab) => void;
  rows: HomeRow[];
  /** Arazi yokken: sekmeler görünür, gövdede kısa metin + "Tarla ekle" düğmesi (içerik yok). */
  empty?: { onAdd: () => void };
}) {
  const [open, setOpen] = useState<string | null>(null);
  // TP-T5: Geri tuşu önce açık maddeyi kapatır (uygulamadan çıkmaz).
  useEffect(() => {
    if (open === null) return;
    const s = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(null);
      return true;
    });
    return () => s.remove();
  }, [open]);
  const k = useHomeScale();
  const weights: Record<HomeTab, number> = {
    zaman: 1,
    rehber: 1,
    uyari: 1,
    hibe: 1.6,
    sensor: 1,
    hepsi: 0.95,
  };
  const R = L.rows;
  // Seçili sekmenin zemini bir sekmeden ötekine yayla kayar.
  const toplam = HOME_TABS.reduce((a, x) => a + weights[x.key], 0);
  const once = HOME_TABS.slice(
    0,
    HOME_TABS.findIndex((x) => x.key === tab),
  ).reduce((a, x) => a + weights[x.key], 0);
  const sol = useSharedValue(once / toplam);
  const en = useSharedValue(weights[tab] / toplam);
  const payi = weights[tab] / toplam;
  useEffect(() => {
    sol.value = withSpring(once / toplam, YAY);
    en.value = withSpring(payi, YAY);
  }, [once, toplam, payi, sol, en]);
  const secili = useAnimatedStyle(() => ({
    left: `${sol.value * 100}%`,
    width: `${en.value * 100}%`,
  }));
  return (
    <View
      style={[
        styles.tabsCard,
        { marginLeft: L.tabs.ml * k, marginRight: L.tabs.mr * k, marginTop: L.tabs.gap * k },
      ]}
      testID="ana-sekmeli-kart"
    >
      <View
        ref={hedefRef('ana.sekmeler')}
        style={[styles.tabsHead, { height: L.tabs.headH * k }]}
        testID="ana-sekme-basligi"
      >
        <Animated.View pointerEvents="none" style={[styles.tabSecili, secili]} />
        {HOME_TABS.map((x, i) => {
          const on = x.key === tab;
          return (
            <Pressable
              key={x.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={x.label}
              testID={`sekme-${x.key}`}
              onPress={() => {
                setOpen(null);
                onTab(x.key);
              }}
              style={[styles.tabBtn, { flex: weights[x.key] }, i > 0 && styles.tabDivider]}
            >
              <Text style={[styles.tabText, x.key === 'hepsi' && styles.tabTextAll]}>
                {x.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <ScrollView
        ref={kaydirici?.ref}
        onScroll={kaydirici?.onScroll}
        scrollEventThrottle={32}
        style={styles.liste}
        testID="ana-liste"
        contentContainerStyle={{
          paddingLeft: R.padL * k,
          paddingRight: R.padR * k,
          paddingTop: R.padTop * k,
          // Alt çubuğun ortadaki robot düğmesi son satırı örtmesin.
          paddingBottom: 32,
          gap: R.gap * k,
        }}
      >
        {ust}
        {tab === 'sensor' && sensor ? (
          sensor
        ) : empty ? (
          <View ref={hedefRef('ana.tarla-ekle')} style={styles.emptyBox} testID="ana-bos-durum">
            <Text style={styles.empty}>{t.empty}</Text>
            <Button label={t.addField} onPress={empty.onAdd} testID="ana-tarla-ekle" />
          </View>
        ) : rows.length === 0 ? (
          <Text style={styles.empty} testID="ana-bos">
            {emptyText(tab)}
          </Text>
        ) : (
          rows.map((r, i) => {
            const d = dateBox(r.date);
            return (
              <Animated.View
                key={`${tab}-${r.id}`}
                entering={FadeInDown.duration(360)
                  .delay(Math.min(i, 7) * 45)
                  .easing(Easing.out(Easing.cubic))}
              >
                <Yayli
                  olcek={0.975}
                  ref={i === 0 ? hedefRef('ana.satir') : undefined}
                  accessibilityRole="button"
                  accessibilityLabel={`${d.month} ${d.day} ${d.year}: ${r.title}`}
                  testID="liste-satiri"
                  onPress={() => setOpen(open === r.id ? null : r.id)}
                  style={[styles.row, { minHeight: R.h * k, gap: R.between * k }]}
                >
                  <View
                    style={[styles.dateBox, { width: R.date * k }]}
                    testID={i === 0 ? 'tarih-kutusu' : undefined}
                  >
                    <Text style={styles.dateText}>{d.month}</Text>
                    <Text style={[styles.dateText, styles.dateDay]}>{d.day}</Text>
                    <Text style={styles.dateText}>{d.year}</Text>
                  </View>
                  <View style={styles.rowBox} testID={i === 0 ? 'satir-kutusu' : undefined}>
                    <Text style={styles.rowText} numberOfLines={3}>
                      {r.title}
                    </Text>
                  </View>
                </Yayli>
                <AcilirGovde acik={open === r.id}>
                  <View
                    style={[styles.detail, { marginLeft: (R.date + R.between) * k }]}
                    testID="satir-detay"
                  >
                    {r.detail ? <Text style={styles.detailText}>{r.detail}</Text> : null}
                    <Text style={styles.detailSource}>
                      {tr.common.source}: {r.source}
                    </Text>
                  </View>
                </AcilirGovde>
              </Animated.View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: homeColors.band, overflow: 'hidden' },
  stripe: {
    position: 'absolute',
    backgroundColor: homeColors.bandStripe,
    transform: [{ rotate: '32deg' }],
  },
  demo: { position: 'absolute', right: 6, bottom: 6 },
  strip: { flexGrow: 0 },
  kartKabartma: {
    padding: 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 0.5,
    borderColor: 'rgba(11,59,60,0.12)',
    shadowColor: '#0B3B3C',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 9,
    elevation: 5,
  },
  liste: { flex: 1 },
  cardTitle: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 14,
    paddingTop: 4,
    color: homeColors.text,
    textAlign: 'center',
  },
  fieldRow: { flexDirection: 'row', alignItems: 'flex-start' },
  fieldText: { alignItems: 'center' },
  fieldName: {
    fontFamily: fontFamily.medium,
    fontSize: 19,
    lineHeight: 22,
    color: homeColors.name,
    textAlign: 'center',
  },
  tabsCard: {
    flex: 1,
    minHeight: 170,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
  tabsHead: { flexDirection: 'row', backgroundColor: homeColors.band },
  tabBtn: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  tabSecili: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: homeColors.tabSelected,
  },
  tabDivider: { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.28)' },
  tabText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    lineHeight: 15,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  tabTextAll: { fontFamily: fontFamily.extrabold, fontSize: 14 },
  row: { flexDirection: 'row' },
  dateBox: {
    backgroundColor: homeColors.dateBox,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  dateDay: { fontFamily: fontFamily.extrabold, fontSize: 19, lineHeight: 21 },
  dateText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    lineHeight: 15,
    color: homeColors.text,
    textAlign: 'center',
  },
  rowBox: {
    flex: 1,
    backgroundColor: homeColors.rowBox,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  rowText: {
    fontFamily: fontFamily.semibold,
    fontSize: 15,
    lineHeight: 20,
    color: homeColors.text,
    textAlign: 'center',
  },
  // Açılan ayrıntı: satırın altında kendi kutusunda (sayfa zeminine taşmaz), sol kenarında ince vurgu.
  detail: {
    marginTop: 6,
    gap: 6,
    padding: 14,
    borderRadius: 13,
    backgroundColor: '#F1F9F8',
  },
  detailText: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    lineHeight: 20,
    color: homeColors.text,
  },
  detailSource: { fontFamily: fontFamily.medium, fontSize: 12, color: '#4F6258' },
  emptyBox: { gap: 12, paddingVertical: 12 },
  empty: {
    fontFamily: fontFamily.medium,
    fontSize: 15,
    color: homeColors.text,
    textAlign: 'center',
    paddingVertical: 6,
  },
});
