import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, LinearGradient as SvgDegrade, Path, Stop } from 'react-native-svg';

const DALGA = 9;

/** İki ekran boyu dalga yolu; bir ekran boyu kayınca başa sarar ve ek yeri görünmez. */
export function dalgaYolu(w: number, h: number, tepe: number, sayi: number): string {
  const n = sayi * 2;
  const adim = (w * 2) / (n * 2);
  let d = `M0,${tepe}`;
  for (let i = 0; i < n * 2; i++) d += ` q${adim / 2},${i % 2 ? tepe : -tepe} ${adim},0`;
  return `${d} V${h} H0 Z`;
}

function Kat({
  w,
  h,
  sure,
  ters,
  sayi,
  renk,
  id,
}: {
  w: number;
  h: number;
  sure: number;
  ters?: boolean;
  sayi: number;
  renk: [string, string];
  id: string;
}) {
  const x = useSharedValue(0);
  // Sayfa görünmüyorken dalga durur (pil).
  useFocusEffect(
    useCallback(() => {
      x.value = 0;
      x.value = withRepeat(withTiming(1, { duration: sure, easing: Easing.linear }), -1);
      return () => cancelAnimation(x);
    }, [sure, x]),
  );
  const st = useAnimatedStyle(() => ({
    transform: [{ translateX: ters ? -w + x.value * w : -x.value * w }],
  }));
  return (
    <Animated.View style={[styles.kat, { width: w * 2 }, st]}>
      <Svg width={w * 2} height={h}>
        <Defs>
          <SvgDegrade id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={renk[0]} stopOpacity={0.85} />
            <Stop offset="1" stopColor={renk[1]} stopOpacity={0.92} />
          </SvgDegrade>
        </Defs>
        <Path d={dalgaYolu(w, h, DALGA, sayi)} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** Kabı dolduran canlı su: `oran` (0-1) değişince yüzey yayla yükselir ya da iner. */
export function Su({
  w,
  h,
  oran,
  hizli,
  saydam = 1,
}: {
  w: number;
  h: number;
  oran: number;
  /** Suyun örtücülüğü (toprakta altındaki doku görünsün diye azaltılır). */
  saydam?: number;
  /** Vana açıkken dalga hızlanır. */
  hizli?: boolean;
}) {
  const y = useSharedValue(h);
  useEffect(() => {
    y.value = withSpring(h * (1 - Math.min(1, Math.max(0, oran))) - DALGA, {
      stiffness: 24,
      damping: 9,
      mass: 1.4,
    });
  }, [h, oran, y]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  if (w <= 0) return null;
  // Yay hedefi aşınca altta boşluk kalmasın diye su kaptan uzundur.
  const boy = h + 120;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.kap, { opacity: saydam }]}>
      <Animated.View style={st}>
        <Kat
          id="su-arka"
          w={w}
          h={boy}
          sure={hizli ? 3800 : 9000}
          ters
          sayi={2}
          renk={['#2E7F9F', '#174B66']}
        />
        <Kat
          id="su-on"
          w={w}
          h={boy}
          sure={hizli ? 2600 : 6500}
          sayi={1}
          renk={['#4FB4C9', '#1D5B7A']}
        />
      </Animated.View>
    </View>
  );
}

/** Topraktaki taş ve kesekler: yatay oran, dikey oran, yarıçap. */
const TASLAR = Array.from({ length: 46 }, (_, i) => [
  (i * 0.618034) % 1,
  (i * 0.754878) % 1,
  2 + ((i * 7) % 5) + (i % 6 === 0 ? 6 : 0),
]);

/** Tarlanın kesiti: üstte gökyüzü ve filiz, altta toprak; topraktaki su `oran` kadar doludur. */
export function ToprakKesiti({
  w,
  h,
  ufuk,
  oran,
}: {
  w: number;
  h: number;
  /** Toprağın başladığı yükseklik (px). */
  ufuk: number;
  oran: number;
}) {
  const derin = h - ufuk;
  const cx = w * 0.74;
  const kok = (dx: number, dy: number) =>
    `M${cx},${ufuk + 4} C${cx + dx * 0.1},${ufuk + dy * 0.45} ${cx + dx * 0.9},${ufuk + dy * 0.4} ${cx + dx},${ufuk + dy}`;
  return (
    <View style={{ width: w, height: h }}>
      <LinearGradient
        colors={['#1B6E86', '#7CC7C2', '#D8EFDD']}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: ufuk + 12 }}
      />
      <LinearGradient
        colors={['#7A5233', '#5A3A25', '#39241A']}
        style={{ position: 'absolute', top: ufuk, left: 0, right: 0, bottom: 0 }}
      />
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        {TASLAR.map(([x, y, r]) => (
          <Ellipse
            key={`${x}-${y}`}
            cx={x! * w}
            cy={ufuk + 26 + y! * (derin - 40)}
            rx={r}
            ry={r! * 0.66}
            fill={r! > 7 ? '#A88159' : '#1F120B'}
            opacity={0.6}
          />
        ))}
      </Svg>
      <View style={{ position: 'absolute', top: ufuk, left: 0, right: 0, height: derin }}>
        <Su w={w} h={derin} oran={oran} saydam={0.62} />
      </View>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        {[
          [-62, 84, 3],
          [54, 92, 3],
          [-26, 138, 3.4],
          [22, 150, 3.4],
          [-88, 46, 2.2],
          [70, 44, 2.2],
        ].map(([dx, dy, k]) => (
          <Path
            key={dx}
            d={kok(dx!, dy!)}
            stroke="#EBD7B2"
            strokeWidth={k}
            strokeOpacity={0.85}
            strokeLinecap="round"
            fill="none"
          />
        ))}
        <Path
          d={`M0,${ufuk + 5} Q${w * 0.25},${ufuk - 9} ${w * 0.55},${ufuk + 3} T${w},${ufuk} V${ufuk + 15} H0 Z`}
          fill="#5FA052"
        />
        <Path
          d={`M${cx},${ufuk + 6} C${cx - 3},${ufuk - 30} ${cx + 4},${ufuk - 60} ${cx},${ufuk - 88}`}
          stroke="#2F6B3C"
          strokeWidth={5}
          strokeLinecap="round"
          fill="none"
        />
        {[
          [-1, 26, 44],
          [1, 42, 48],
          [-1, 62, 40],
          [1, 80, 32],
        ].map(([yon, y, b]) => {
          const y0 = ufuk - y!;
          const s = yon! * b!;
          return (
            <Path
              key={y}
              d={`M${cx},${y0} C${cx + s * 0.3},${y0 - 26} ${cx + s * 0.85},${y0 - 28} ${cx + s},${y0 - 16} C${cx + s * 0.75},${y0 + 2} ${cx + s * 0.35},${y0 + 5} ${cx},${y0} Z`}
              fill={yon! > 0 ? '#3F8F4C' : '#57A85A'}
            />
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  kap: { overflow: 'hidden' },
  kat: { position: 'absolute', top: 0, left: 0 },
});
