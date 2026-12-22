import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';
import { radarNoktasi } from './model';

export interface RadarYeri {
  id: string;
  lat: number;
  lon: number;
  mesafeKm: number;
}

/** Merkezden yukarı bakan, `aci` derecelik dilim. */
function dilim(r: number, aci: number) {
  const a = (aci * Math.PI) / 180;
  return `M${r} ${r}L${r} 0A${r} ${r} 0 0 0 ${r - r * Math.sin(a)} ${r - r * Math.cos(a)}Z`;
}

/**
 * Çevreyi tarayan radar: ortada çiftçi, noktalar gerçek yönünde ve uzaklığında. `secili` altın renkte yanar.
 * Süs değil, listenin haritasıdır; okuyucuya liste yeter, bu yüzden erişilebilirlik ağacında yoktur.
 */
export function Radar({
  w,
  h,
  merkezY,
  cap,
  merkez,
  yerler,
  secili,
  araniyor,
}: {
  w: number;
  h: number;
  merkezY: number;
  cap: number;
  merkez: { lat: number; lon: number } | null;
  yerler: RadarYeri[];
  secili?: string;
  araniyor: boolean;
}) {
  const r = cap / 2;
  const don = useSharedValue(0);
  const nabiz = useSharedValue(0);
  useEffect(() => {
    // Ararken hızlı, bulunca sakin döner.
    don.value = 0;
    don.value = withRepeat(
      withTiming(1, { duration: araniyor ? 1800 : 6000, easing: Easing.linear }),
      -1,
    );
    nabiz.value = withRepeat(
      withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad) }),
      -1,
    );
    return () => {
      cancelAnimation(don);
      cancelAnimation(nabiz);
    };
  }, [araniyor, don, nabiz]);
  const isin = useAnimatedStyle(() => ({ transform: [{ rotate: `${don.value * 360}deg` }] }));
  const halka = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - nabiz.value),
    transform: [{ scale: 0.3 + nabiz.value * 0.7 }],
  }));
  const azami = Math.max(1, ...yerler.map((y) => y.mesafeKm));
  // Seçili en son çizilir ki üstte kalsın.
  const sirali = [...yerler].sort((a, b) => Number(a.id === secili) - Number(b.id === secili));
  const kutu = { left: w / 2 - r, top: merkezY - r, width: cap, height: cap };
  return (
    <View
      style={{ width: w, height: h }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <LinearGradient colors={['#062B2C', '#0C4A4A', '#1F7C79']} style={StyleSheet.absoluteFill} />
      <Svg style={[styles.kat, kutu]} viewBox={`0 0 ${cap} ${cap}`}>
        {[0.34, 0.67, 1].map((o) => (
          <Circle
            key={o}
            cx={r}
            cy={r}
            r={r * o - 1}
            stroke="#7FE3D6"
            strokeOpacity={0.3}
            strokeWidth={1}
            fill="#7FE3D6"
            fillOpacity={0.035}
          />
        ))}
        <G stroke="#7FE3D6" strokeOpacity={0.16} strokeWidth={1}>
          <Line x1={r} y1={0} x2={r} y2={cap} />
          <Line x1={0} y1={r} x2={cap} y2={r} />
        </G>
      </Svg>
      <Animated.View style={[styles.kat, kutu, isin]}>
        <Svg width={cap} height={cap}>
          {[70, 48, 28, 12].map((a) => (
            <Path key={a} d={dilim(r, a)} fill="#7FF5DF" fillOpacity={0.09} />
          ))}
          <Line x1={r} y1={r} x2={r} y2={0} stroke="#B8FFF1" strokeOpacity={0.85} strokeWidth={2} />
        </Svg>
      </Animated.View>
      <Svg style={[styles.kat, kutu]} viewBox={`0 0 ${cap} ${cap}`}>
        {merkez
          ? sirali.map((y) => {
              const n = radarNoktasi(merkez, y, azami);
              const x = r + n.x * (r - 10);
              const yy = r + n.y * (r - 10);
              return y.id === secili ? (
                <G key={y.id}>
                  <Line
                    x1={r}
                    y1={r}
                    x2={x}
                    y2={yy}
                    stroke="#FFD257"
                    strokeWidth={2}
                    strokeDasharray="4 5"
                  />
                  <Circle cx={x} cy={yy} r={13} fill="#FFD257" fillOpacity={0.28} />
                  <Circle cx={x} cy={yy} r={7} fill="#FFD257" stroke="#FFFFFF" strokeWidth={2} />
                </G>
              ) : (
                <Circle key={y.id} cx={x} cy={yy} r={3.6} fill="#B8FFF1" fillOpacity={0.85} />
              );
            })
          : null}
      </Svg>
      <Animated.View style={[styles.kat, styles.halka, kutu, { borderRadius: r }, halka]} />
      <View style={[styles.kat, styles.ben, { left: w / 2 - 9, top: merkezY - 9 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  kat: { position: 'absolute' },
  halka: { borderWidth: 2, borderColor: '#7FF5DF' },
  ben: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 4,
    borderColor: '#2FB8A6',
  },
});
