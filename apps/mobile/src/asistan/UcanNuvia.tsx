import { useEffect } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withDelay,
  withTiming,
  ZoomIn,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { fontFamily } from '@tarim/ui';
import { useAzHareket } from '../design/Gecis';
import { altYazi } from './altYazi';
import { useKonusmaAni } from './konus';
import { Robot } from './Robot';
import { agizAcikligi, CIKIS_SN, KUCUK, ucusYeri, yumusak, type UcusAlani } from './ucus';

const BOY = 116;
const EN = 150;
const IZ = 9;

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
 * Uçan Nuvia (tam ekran, dokunuşu engellemez). Hoparlör düğmesinden küçücük çıkar, büyüyerek ekrana süzülür,
 * sağa sola zikzak çizer (yol ve hız: `ucus.ts`), gidiş yönüne yatar, alevi hızla uzar. Söyledikleri üstünde
 * onunla gezen baloncukta yazar; ağzı ve baloncuk ses gerçekten çıkınca başlar. Bitince düğmesine döner.
 * "Canlı hareketler" kapalıysa uçmaz: ortada durur, yalnız ağzı oynar.
 */
export function UcanNuvia({
  metin,
  bitti,
  onKapat,
}: {
  metin: string | null;
  /** Konuşma bitti: robot düğmesine döner. */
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
  const alan: UcusAlani = {
    solX: 4,
    sagX: W - EN - 4,
    // Baloncuk üstüne sığsın, alt menüye girmesin.
    ustY: insets.top + 200,
    altY: Math.max(insets.top + 250, H * 0.58),
    evX: W - 78 - EN / 2,
    evY: insets.top + 28 - BOY / 2,
  };
  const ilk = az
    ? { x: (W - EN) / 2, y: H * 0.36, olcek: 1 }
    : { x: alan.evX, y: alan.evY, olcek: KUCUK };
  const k = useSharedValue(ilk);
  const iz = useSharedValue<{ x: number; y: number }[]>([]);
  const t = useSharedValue(0);
  const hiz = useSharedValue(0);
  const yatis = useSharedValue(0);
  const cikis = useSharedValue<{ t: number; x: number; y: number; olcek: number } | null>(null);
  const gorunur = useSharedValue(0);

  useEffect(() => {
    gorunur.value = withTiming(1, { duration: 180 });
  }, [gorunur]);

  const kareler = useFrameCallback((f) => {
    // Yavaş karede sıçrama olmasın: en çok 32 ms ilerlenir.
    const dt = Math.min(32, f.timeSincePreviousFrame ?? 16) / 1000;
    t.value += dt;
    const o = k.value;
    const c = cikis.value;
    let y = ucusYeri(t.value, alan);
    if (c) {
      const s = yumusak((t.value - c.t) / CIKIS_SN);
      y = {
        x: c.x + (alan.evX - c.x) * s,
        y: c.y + (alan.evY - c.y) * s,
        olcek: c.olcek + (KUCUK - c.olcek) * s,
      };
    }
    k.value = y;
    const vx = (y.x - o.x) / Math.max(dt, 0.001);
    hiz.value = Math.hypot(vx, (y.y - o.y) / Math.max(dt, 0.001));
    // Gövde yönü hızı az gecikmeyle izler: ağırlığı varmış gibi yatar ve toparlanır.
    const hedef = Math.max(-22, Math.min(22, vx * 0.075));
    yatis.value += (hedef - yatis.value) * (1 - Math.exp(-dt * 7));
    const yeni: { x: number; y: number }[] = [{ x: y.x, y: y.y }];
    for (let i = 1; i < IZ; i++) {
      const on = yeni[i - 1]!;
      const b = iz.value[i] ?? on;
      const a = 1 - Math.exp(-dt * 17);
      yeni.push({ x: b.x + (on.x - b.x) * a, y: b.y + (on.y - b.y) * a });
    }
    iz.value = yeni;
  }, false);
  useEffect(() => {
    // Uçmuyorsa düğmede küçücük kalmasın: ortada, tam boyda durur.
    if (az) k.value = { x: (W - EN) / 2, y: H * 0.36, olcek: 1 };
    kareler.setActive(!az);
    return () => kareler.setActive(false);
  }, [az, kareler, k, W, H]);

  // Konuşma bitince düğmesine döner, sonra kapanır.
  useEffect(() => {
    if (!bitti) return;
    cikis.value = { t: t.value, ...k.value };
    const sure = az ? 200 : CIKIS_SN * 1000;
    gorunur.value = withDelay(az ? 0 : sure - 220, withTiming(0, { duration: 200 }));
    const z = setTimeout(onKapat, sure);
    return () => clearTimeout(z);
  }, [bitti, az, cikis, gorunur, k, onKapat, t]);

  const govde = useAnimatedStyle(() => ({
    opacity: gorunur.value,
    transform: [
      { translateX: k.value.x },
      { translateY: k.value.y + 5 * Math.sin(t.value * 2.6) },
      { rotate: `${yatis.value + 2.5 * Math.sin(t.value * 1.9)}deg` },
      { scale: k.value.olcek },
    ],
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="ucan-nuvia">
      {az ? null : Array.from({ length: IZ - 1 }, (_, i) => <IzTanesi key={i} i={i + 1} iz={iz} />)}
      <Animated.View style={[styles.govde, govde]}>
        <Svg width={220} height={220} style={styles.hale}>
          <Defs>
            <RadialGradient id="nuvia-hale" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#7CFFC4" stopOpacity={0.5} />
              <Stop offset="1" stopColor="#7CFFC4" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={220} height={220} fill="url(#nuvia-hale)" />
        </Svg>
        {az ? null : <Alev hiz={hiz} t={t} />}
        {/* Ayrı katman: hale ve alev robotun arkasında kalır. */}
        <View style={styles.robot}>
          <KonusanRobot metin={metin} />
        </View>
      </Animated.View>
      {bitti ? null : <Baloncuk metin={metin} k={k} t={t} W={W} />}
    </View>
  );
}

function KonusanRobot({ metin }: { metin: string }) {
  const { cikiyor, harf } = useKonusmaAni();
  return (
    <Robot
      size={BOY}
      id="ucan-robot"
      konusuyor={cikiyor}
      aciklik={cikiyor ? agizAcikligi(metin, harf) : 0}
    />
  );
}

/** Konuşma baloncuğu: robotun üstünde onunla gezer, ekrandan taşmaz, ucu hep robotu gösterir. */
function Baloncuk({
  metin,
  k,
  t,
  W,
}: {
  metin: string;
  k: SharedValue<{ x: number; y: number; olcek: number }>;
  t: SharedValue<number>;
  W: number;
}) {
  const { cikiyor, harf } = useKonusmaAni();
  const boy = useSharedValue(0);
  const en = Math.min(286, W - 28);
  const sol = (x: number) => {
    'worklet';
    return Math.max(14, Math.min(W - 14 - en, x + EN / 2 - en / 2));
  };
  const yer = useAnimatedStyle(() => ({
    // Robot düğmeden çıkarken küçüktür; büyüyünce belirir ki onu örtmesin.
    opacity: boy.value > 0 ? Math.max(0, Math.min(1, (k.value.olcek - 0.6) / 0.3)) : 0,
    transform: [
      { translateX: sol(k.value.x) },
      { translateY: Math.max(14, k.value.y + 5 * Math.sin(t.value * 2.6) - boy.value - 12) },
    ],
  }));
  const uc = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: Math.max(20, Math.min(en - 40, k.value.x + EN / 2 - sol(k.value.x) - 10)),
      },
      { rotate: '45deg' },
    ],
  }));
  if (!cikiyor) return null;
  const { kelimeler, okunan } = altYazi(metin, harf);
  return (
    <Animated.View
      style={[styles.balonYer, { width: en }, yer]}
      onLayout={(e) => {
        boy.value = e.nativeEvent.layout.height;
      }}
    >
      <Animated.View entering={ZoomIn.springify().damping(15).stiffness(210)}>
        <Animated.View style={[styles.uc, uc]} />
        <View style={styles.balon} testID="nuvia-balon">
          <Text style={styles.yazi} accessibilityLiveRegion="polite">
            {kelimeler.map((w, i) => (
              <Text key={i} style={i <= okunan ? styles.parlak : null}>
                {i ? ' ' : ''}
                {w}
              </Text>
            ))}
          </Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  govde: { position: 'absolute', left: 0, top: 0, width: EN, alignItems: 'center' },
  robot: { zIndex: 1 },
  hale: { position: 'absolute', left: (EN - 220) / 2, top: (BOY - 220) / 2 },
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
  balonYer: { position: 'absolute', left: 0, top: 0 },
  balon: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingVertical: 13,
    paddingHorizontal: 18,
    shadowColor: '#04201E',
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  uc: {
    position: 'absolute',
    left: 0,
    bottom: -8,
    width: 20,
    height: 20,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
    elevation: 8,
  },
  yazi: {
    fontFamily: fontFamily.bold,
    fontSize: 17,
    lineHeight: 24,
    letterSpacing: -0.2,
    textAlign: 'center',
    color: '#6B8280',
  },
  parlak: { color: '#0B4F4C' },
});
