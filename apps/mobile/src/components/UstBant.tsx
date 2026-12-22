import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fontFamily, homeColors, Yayli } from '@tarim/ui';
import { tr } from '../i18n/tr';
import { hedefRef } from '../tanitim/hedef';
import { YardimDugmesi } from '../tanitim/YardimDugmesi';
import { Icon } from './Icon';

const SATIR = 50;
const BUYUK = 46;
const ALT = 8;

/** Bandın açık (en üstteyken) yüksekliği: içerik bu kadar aşağıdan başlar. */
export function useBantBoyu(baslikli: boolean): number {
  const insets = useSafeAreaInsets();
  return Math.max(insets.top, 10) + 2 + SATIR + (baslikli ? BUYUK : 0) + ALT;
}

/**
 * Ana sayfa dışındaki sayfaların üst bandı. Sayfa başındayken başlık büyüktür; kaydırdıkça küçülüp geri
 * düğmesinin yanına oturur ve bant incelir (arayüz iş parçacığında, parmakla birebir). `kay` verilmezse
 * (yetkili paneli) sabit, ince banttır. Koyu metin: turkuaz üstünde beyaz yazı AA karşıtlığı vermez.
 */
export function UstBant({
  title,
  step,
  onBack,
  hideBack,
  kay,
  seffaf,
}: {
  title?: string;
  /** Akış adımı ("1 / 3" gibi); sağda küçük yazı. */
  step?: string;
  onBack?: () => void;
  /** Kök ekran (yetkili paneli): geri düğmesi yok. */
  hideBack?: boolean;
  /** Sayfanın kaydırma konumu. */
  kay?: SharedValue<number>;
  /** Sahneli sayfada bant saydam başlar, sahne (bu yükseklikte) geçilince dolar. */
  seffaf?: number;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const sabit = useSharedValue(BUYUK);
  const y = kay ?? sabit;
  const ust = Math.max(insets.top, 10) + 2;
  const buyuk = !!title && !!kay && !seffaf;
  const boy = useBantBoyu(buyuk);
  const punto = (title?.length ?? 0) > 20 ? 23 : 29;
  const zemin = useAnimatedStyle(() => ({
    opacity: seffaf
      ? interpolate(y.value, [seffaf - 190, seffaf - 110], [0, 1], Extrapolation.CLAMP)
      : 1,
    transform: [
      {
        translateY: buyuk ? interpolate(y.value, [0, BUYUK], [0, -BUYUK], Extrapolation.CLAMP) : 0,
      },
    ],
  }));
  const yazi = useAnimatedStyle(() => {
    const p = interpolate(y.value, [0, BUYUK], [0, 1], Extrapolation.CLAMP);
    // En üstte aşağı çekilince başlık hafifçe büyür.
    const esne = interpolate(y.value, [-120, 0], [1.12, 1], Extrapolation.CLAMP);
    return {
      transform: [
        { translateX: p * (hideBack ? 0 : 42) },
        { translateY: -p * (BUYUK + 1) },
        { scale: (1 - p * (1 - 18 / punto)) * esne },
      ],
    };
  });
  const baslikRengi = useAnimatedStyle(() => ({
    color: seffaf
      ? interpolateColor(y.value, [seffaf - 190, seffaf - 110], ['#FFFFFF', homeColors.text])
      : homeColors.text,
  }));
  return (
    <View style={[kay && styles.ustte, { height: boy }]} pointerEvents="box-none" testID="ust-bant">
      <Animated.View style={[StyleSheet.absoluteFill, styles.zemin, zemin]} pointerEvents="none">
        <LinearGradient
          colors={['#5CC3C3', homeColors.band, '#3FA5A6']}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.isik} />
      </Animated.View>
      <View style={[styles.satir, { marginTop: ust }]} pointerEvents="box-none">
        {hideBack ? null : (
          <Yayli
            ref={hedefRef('ortak.geri')}
            olcek={0.86}
            accessibilityRole="button"
            accessibilityLabel={tr.flow.back}
            testID="geri"
            onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
            style={styles.geri}
          >
            <View style={styles.geriDaire}>
              <Icon name="back" size={21} color={homeColors.text} />
            </View>
          </Yayli>
        )}
        {title && !buyuk ? (
          <Animated.Text
            accessibilityRole="header"
            style={[styles.kucukBaslik, baslikRengi]}
            numberOfLines={1}
          >
            {title}
          </Animated.Text>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        {step ? <Text style={styles.adim}>{step}</Text> : null}
        {/* Hoparlör ve mavi ampul: bu sayfayı anlatır (sayfanın tanıtımı yoksa çizilmez). */}
        <YardimDugmesi boyut={34} />
      </View>
      {buyuk ? (
        <Animated.View pointerEvents="none" style={[styles.baslikKap, { top: ust + SATIR }, yazi]}>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            style={[styles.baslik, { fontSize: punto }]}
          >
            {title}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ustte: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  zemin: {
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    overflow: 'hidden',
  },
  isik: {
    position: 'absolute',
    right: -70,
    top: -110,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(255,255,255,0.13)',
  },
  satir: {
    height: SATIR,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 2,
  },
  geri: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  geriDaire: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingRight: 2,
  },
  baslikKap: {
    position: 'absolute',
    left: 18,
    right: 18,
    height: BUYUK - 4,
    justifyContent: 'center',
    transformOrigin: 'left center',
  },
  baslik: { fontFamily: fontFamily.extrabold, letterSpacing: -0.6, color: homeColors.text },
  kucukBaslik: {
    flex: 1,
    fontFamily: fontFamily.extrabold,
    fontSize: 18,
    letterSpacing: -0.2,
    color: homeColors.text,
  },
  adim: { fontFamily: fontFamily.bold, fontSize: 14, color: homeColors.text },
});
