import { useEffect } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { fontFamily } from '@tarim/ui';
import { useAzHareket } from '../design/Gecis';
import { altYazi } from './altYazi';
import { useKonusmaHarfi } from './konus';
import { Robot } from './Robot';

const BOY = 96;
const EN = 130;
const IZ = 9;

interface Kare {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** İtici alevi: hızlandıkça uzar, havada dururken kısalır. */
function Alev({ hiz, t }: { hiz: SharedValue<number>; t: SharedValue<number> }) {
  const st = useAnimatedStyle(() => ({
    opacity: 0.8 + 0.2 * Math.sin(t.value * 31),
    transform: [
      { scaleY: 0.62 + Math.min(1, hiz.value / 420) * 0.95 + 0.07 * Math.sin(t.value * 23) },
    ],
  }));
  return (
    <Animated.View style={[styles.alev, st]}>
      <Svg width={64} height={50}>
        <Defs>
          <LinearGradient id="nuvia-alev" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#F2FFF8" />
            <Stop offset="0.3" stopColor="#86FFC0" stopOpacity={0.95} />
            <Stop offset="1" stopColor="#18C98A" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {[15, 49].map((x) => (
          <Path
            key={x}
            d={`M${x} 0 C${x + 9} 9 ${x + 8} 24 ${x} 50 C${x - 8} 24 ${x - 9} 9 ${x} 0 Z`}
            fill="url(#nuvia-alev)"
          />
        ))}
      </Svg>
    </Animated.View>
  );
}

/** Uçuşun arkasında süzülen ışık tanesi: önündekini gecikmeyle izler. */
function IzTanesi({ i, iz }: { i: number; iz: SharedValue<{ x: number; y: number }[]> }) {
  const st = useAnimatedStyle(() => {
    const p = iz.value[i] ?? { x: -100, y: -100 };
    const on = iz.value[0] ?? p;
    // Dururken izler robotun altında toplanır; o zaman görünmezler.
    const uzak = Math.min(1, Math.hypot(p.x - on.x, p.y - on.y) / 60);
    return {
      opacity: uzak * (1 - i / IZ) * 0.7,
      transform: [
        { translateX: p.x + EN / 2 - 6 },
        { translateY: p.y + BOY + 14 },
        { scale: 1 - (i / IZ) * 0.7 },
      ],
    };
  });
  return <Animated.View style={[styles.iz, st]} />;
}

/**
 * Uçan Nuvia (tam ekran, dokunuşu engellemez). Uçuş arayüz iş parçacığında, küçük bir fizik benzetimiyle
 * hesaplanır: robot, ekranda kıvrılan bir hedefi yay ve sürtünmeyle izler; hıza göre yatar, alevi uzar.
 * Konuşurken alt yazı cümle cümle gelir, okunan kelime parlar. Konuşma bitince hızlanıp çıkar.
 * "Hareketi azalt" açıksa uçmaz: ortada durur, yalnız ağzı oynar.
 */
export function UcanNuvia({
  metin,
  bitti,
  onKapat,
}: {
  metin: string | null;
  /** Konuşma bitti: robot uçup gider. */
  bitti: boolean;
  onKapat: () => void;
}) {
  if (!metin) return null;
  return <Ucus key={metin} metin={metin} bitti={bitti} onKapat={onKapat} />;
}

function Ucus({ metin, bitti, onKapat }: { metin: string; bitti: boolean; onKapat: () => void }) {
  const az = useAzHareket();
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const k = useSharedValue<Kare>({ x: W + 60, y: H * 0.42, vx: -520, vy: -160 });
  const iz = useSharedValue<{ x: number; y: number }[]>([]);
  const t = useSharedValue(0);
  const evre = useSharedValue(0);
  const hiz = useSharedValue(0);
  const cikis = useSharedValue(0);
  const gorunur = useSharedValue(0);

  useEffect(() => {
    gorunur.value = withTiming(1, { duration: 260 });
  }, [gorunur]);

  const kareler = useFrameCallback((f) => {
    // Yavaş karede sıçrama olmasın: en çok 32 ms ilerlenir.
    const dt = Math.min(32, f.timeSincePreviousFrame ?? 16) / 1000;
    t.value += dt;
    // Hedef kâh hızlı kâh yavaş ilerler: uçar, süzülür, yeniden uçar.
    evre.value += dt * (0.28 + 0.62 * (0.5 + 0.5 * Math.sin(t.value * 0.85)));
    const e = evre.value;
    const cx = (W - EN) / 2;
    const hx = cikis.value ? -EN * 2.4 : cx + cx * 0.94 * Math.sin(e * 1.15 + 1.2);
    const hy = cikis.value ? H * 0.02 : H * 0.3 + H * 0.13 * Math.sin(e * 1.9 + 0.4);
    const yay = cikis.value ? 7 : 11;
    const surt = cikis.value ? 2.4 : 5.2;
    const s = k.value;
    const vx = s.vx + (yay * (hx - s.x) - surt * s.vx) * dt;
    const vy = s.vy + (yay * (hy - s.y) - surt * s.vy) * dt;
    const y = { x: s.x + vx * dt, y: s.y + vy * dt, vx, vy };
    k.value = y;
    hiz.value = Math.hypot(vx, vy);
    const yeni: { x: number; y: number }[] = [{ x: y.x, y: y.y }];
    for (let i = 1; i < IZ; i++) {
      const o = yeni[i - 1]!;
      const b = iz.value[i] ?? o;
      const a = 1 - Math.exp(-dt * 17);
      yeni.push({ x: b.x + (o.x - b.x) * a, y: b.y + (o.y - b.y) * a });
    }
    iz.value = yeni;
  }, false);
  useEffect(() => {
    kareler.setActive(!az);
    return () => kareler.setActive(false);
  }, [az, kareler]);

  // Konuşma bitince çıkış: hedef ekranın soluna taşınır, sonra kapanır.
  useEffect(() => {
    if (!bitti) return;
    cikis.value = 1;
    gorunur.value = withTiming(0, { duration: az ? 200 : 950 });
    const z = setTimeout(onKapat, az ? 220 : 1000);
    return () => clearTimeout(z);
  }, [bitti, az, cikis, gorunur, onKapat]);

  const govde = useAnimatedStyle(() => {
    if (az)
      return {
        opacity: gorunur.value,
        transform: [{ translateX: (W - EN) / 2 }, { translateY: H * 0.28 }],
      };
    const { x, y, vx, vy } = k.value;
    return {
      opacity: gorunur.value,
      transform: [
        { translateX: x },
        { translateY: y + 5 * Math.sin(t.value * 2.6) },
        { rotate: `${Math.max(-24, Math.min(24, vx * 0.055))}deg` },
        { scale: 1 + 0.07 * Math.sin(evre.value * 0.9) - Math.min(0.05, Math.abs(vy) / 9000) },
      ],
    };
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="ucan-nuvia">
      {az ? null : Array.from({ length: IZ - 1 }, (_, i) => <IzTanesi key={i} i={i + 1} iz={iz} />)}
      <Animated.View style={[styles.govde, govde]}>
        <Svg width={190} height={190} style={styles.hale}>
          <Defs>
            <RadialGradient id="nuvia-hale" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#7CFFC4" stopOpacity={0.5} />
              <Stop offset="1" stopColor="#7CFFC4" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={190} height={190} fill="url(#nuvia-hale)" />
        </Svg>
        {az ? null : <Alev hiz={hiz} t={t} />}
        {/* Ayrı katman: hale ve alev robotun arkasında kalır. */}
        <View style={styles.robot}>
          <Robot size={BOY} id="ucan-robot" konusuyor={!bitti} />
        </View>
      </Animated.View>
      {bitti ? null : <AltYazi metin={metin} alt={insets.bottom + 112} />}
    </View>
  );
}

/** Alt yazı: yalnız o anki cümle, iri harfle; söylenen kelimeler parlar. */
function AltYazi({ metin, alt }: { metin: string; alt: number }) {
  const harf = useKonusmaHarfi();
  const { kelimeler, okunan, sira } = altYazi(metin, harf);
  return (
    <Animated.View
      key={sira}
      entering={FadeInDown.duration(260)}
      exiting={FadeOut.duration(140)}
      style={[styles.balon, { bottom: alt }]}
    >
      <Text style={styles.yazi} accessibilityLiveRegion="polite">
        {kelimeler.map((w, i) => (
          <Text key={i} style={i <= okunan ? styles.parlak : null}>
            {i ? ' ' : ''}
            {w}
          </Text>
        ))}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  govde: { position: 'absolute', left: 0, top: 0, width: EN, alignItems: 'center' },
  robot: { zIndex: 1 },
  hale: { position: 'absolute', left: (EN - 190) / 2, top: (BOY - 190) / 2 },
  alev: { position: 'absolute', top: BOY - 12, transformOrigin: 'top' },
  iz: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#5FF0B0',
  },
  balon: {
    position: 'absolute',
    left: 18,
    right: 18,
    alignSelf: 'center',
    backgroundColor: 'rgba(9,44,42,0.92)',
    borderRadius: 26,
    paddingVertical: 16,
    paddingHorizontal: 20,
    shadowColor: '#04201E',
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
  },
  yazi: {
    fontFamily: fontFamily.bold,
    fontSize: 19,
    lineHeight: 28,
    letterSpacing: -0.2,
    textAlign: 'center',
    color: 'rgba(214,240,234,0.55)',
  },
  parlak: { color: '#FFFFFF' },
});
