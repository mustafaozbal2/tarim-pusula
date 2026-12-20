import { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { Robot } from './Robot';
import { useAzHareket } from '../design/Gecis';

const surucu = Platform.OS !== 'web';
const BOY = 92;

/** Robotun altındaki yeşil ışıklı alev: iki pervane ve süzülen kıvılcımlar (Iron Man tarzı itici). */
function Alev({ genislik, calisiyor }: { genislik: number; calisiyor: boolean }) {
  const titre = useRef(new Animated.Value(0)).current;
  const kivilcim = useRef([0, 1, 2, 3, 4, 5].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    if (!calisiyor) return;
    const t = Animated.loop(
      Animated.sequence([
        Animated.timing(titre, { toValue: 1, duration: 110, useNativeDriver: surucu }),
        Animated.timing(titre, { toValue: 0, duration: 140, useNativeDriver: surucu }),
      ]),
    );
    t.start();
    const k = kivilcim.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 140),
          Animated.timing(v, {
            toValue: 1,
            duration: 780,
            easing: Easing.out(Easing.quad),
            useNativeDriver: surucu,
          }),
          Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: surucu }),
        ]),
      ),
    );
    k.forEach((a) => a.start());
    return () => {
      t.stop();
      k.forEach((a) => a.stop());
    };
  }, [calisiyor, titre, kivilcim]);
  const olcek = titre.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.25] });
  const parilti = titre.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] });
  const jet = (x: number) => (
    <Animated.View
      key={x}
      style={{
        position: 'absolute',
        left: x,
        top: 0,
        width: 22,
        height: 46,
        opacity: parilti,
        transform: [{ translateY: 18 }, { scaleY: olcek }, { translateY: -18 }],
      }}
    >
      <Svg width={22} height={46} viewBox="0 0 22 46">
        <Defs>
          <LinearGradient id={`alev${x}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#E9FFF3" />
            <Stop offset="0.35" stopColor="#7CFFB2" />
            <Stop offset="1" stopColor="#14C26B" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d="M11 0 C19 8 20 20 11 46 C2 20 3 8 11 0 Z" fill={`url(#alev${x})`} />
      </Svg>
    </Animated.View>
  );
  return (
    <View style={{ width: genislik, height: 70, alignItems: 'center' }} pointerEvents="none">
      <View style={{ width: 70, height: 46 }}>
        {jet(10)}
        {jet(38)}
      </View>
      {kivilcim.map((v, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            top: 30,
            left: genislik / 2 - 30 + ((i * 23) % 60),
            width: 5,
            height: 5,
            borderRadius: 3,
            backgroundColor: '#9CFFD0',
            opacity: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
            transform: [
              { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, 38] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

/**
 * Uçan Nuvia (tam ekran, dokunuşu engellemez): sağdan girer, konuşurken ekranda zikzaklar çizerek uçar,
 * arada havada durup sallanır, sonra yeniden uçar (çiftçi robota bakarken sayfayı inceleyecek zaman bulur).
 * Ağzı hecelere göre oynar, uçuş yönüne doğru yatar; alevler hep altındadır. Konuşma bitince sola uçup gider.
 * Cümle altta yazı balonunda da görünür. "Hareketi azalt" açıksa uçmaz: ortada durur, yalnız ağzı oynar.
 */
const DURAKLAR: [number, number][] = [
  [0.18, 0.18],
  [0.72, 0.34],
  [0.28, 0.5],
  [0.76, 0.16],
  [0.5, 0.42],
  [0.12, 0.38],
  [0.8, 0.52],
  [0.4, 0.2],
];
const GENISLIK = 130;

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
  const az = useAzHareket();
  const { width: W, height: H } = useWindowDimensions();
  const x = useRef(new Animated.Value(W + 40)).current;
  const y = useRef(new Animated.Value(H * 0.3)).current;
  const bob = useRef(new Animated.Value(0)).current;
  const egim = useRef(new Animated.Value(0)).current;
  const gorunur = useRef(new Animated.Value(0)).current;
  const durdu = useRef(false);
  const iptal = useRef(false);

  useEffect(() => {
    if (!metin) return;
    durdu.current = false;
    iptal.current = false;
    const alanW = Math.max(0, W - GENISLIK - 8);
    const ust = 100;
    const alanH = Math.max(120, H * 0.55 - ust);
    const nokta = (i: number) => {
      const [fx, fy] = DURAKLAR[i % DURAKLAR.length]!;
      return { px: 4 + fx * alanW, py: ust + fy * alanH };
    };
    const ilk = nokta(0);
    x.setValue(az ? W / 2 - GENISLIK / 2 : W + 40);
    y.setValue(az ? ust + alanH * 0.3 : H * 0.3);
    gorunur.setValue(az ? 1 : 0);
    Animated.timing(gorunur, { toValue: 1, duration: 300, useNativeDriver: surucu }).start();
    const sallan = az
      ? null
      : Animated.loop(
          Animated.sequence([
            Animated.timing(bob, {
              toValue: 1,
              duration: 700,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: surucu,
            }),
            Animated.timing(bob, {
              toValue: 0,
              duration: 700,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: surucu,
            }),
          ]),
        );
    sallan?.start();

    // Zikzak: durak durak uç, her durakta kısa süre havada dur.
    let i = 0;
    let onceki = { px: W + 40, py: H * 0.3 };
    const sonraki = () => {
      if (iptal.current || az) return;
      const h = nokta(i++);
      const yon = h.px >= onceki.px ? 1 : -1;
      const sure = 1100 + (i % 3) * 260;
      onceki = h;
      Animated.parallel([
        Animated.timing(x, {
          toValue: h.px,
          duration: sure,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: surucu,
        }),
        Animated.timing(y, {
          toValue: h.py,
          duration: sure,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: surucu,
        }),
        Animated.sequence([
          Animated.timing(egim, { toValue: yon, duration: sure * 0.35, useNativeDriver: surucu }),
          Animated.timing(egim, { toValue: 0, duration: sure * 0.65, useNativeDriver: surucu }),
        ]),
      ]).start(({ finished }) => {
        if (!finished || iptal.current) return;
        // Havada durma: 0,8-1,4 sn (sallanır), sonra yeniden uçar.
        setTimeout(sonraki, 800 + (i % 3) * 300);
      });
    };
    if (!az) {
      x.setValue(ilk.px + alanW * 0.5 + 200);
      sonraki();
    }
    return () => {
      iptal.current = true;
      sallan?.stop();
      x.stopAnimation();
      y.stopAnimation();
    };
  }, [metin, W, H, az, x, y, bob, egim, gorunur]);

  /** Konuşma bitince (bitti = true): sola uçar ve kapanır. */
  useEffect(() => {
    if (!metin || !bitti || durdu.current) return;
    durdu.current = true;
    iptal.current = true;
    x.stopAnimation();
    y.stopAnimation();
    Animated.parallel([
      Animated.timing(x, {
        toValue: -GENISLIK - 60,
        duration: az ? 1 : 800,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: surucu,
      }),
      Animated.timing(gorunur, { toValue: 0, duration: az ? 1 : 750, useNativeDriver: surucu }),
    ]).start(onKapat);
  }, [metin, bitti, az, x, y, gorunur, onKapat]);

  if (!metin) return null;
  const yukari = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -9] });
  const yatik = egim.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-16deg', '0deg', '16deg'],
  });
  const sallanma = bob.interpolate({ inputRange: [0, 1], outputRange: ['-3deg', '3deg'] });
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="ucan-nuvia">
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: GENISLIK,
          alignItems: 'center',
          opacity: gorunur,
          transform: [
            { translateX: x },
            { translateY: y },
            { translateY: yukari },
            { rotate: yatik },
            { rotate: sallanma },
          ],
        }}
      >
        <Robot size={BOY} id="ucan-robot" konusuyor={!bitti} />
        <Alev genislik={GENISLIK} calisiyor={!az} />
      </Animated.View>
      <Animated.View style={[styles.balon, { opacity: gorunur }]}>
        <Text style={styles.balonYazi}>{metin}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  balon: {
    position: 'absolute',
    bottom: 118,
    alignSelf: 'center',
    marginHorizontal: 20,
    backgroundColor: 'rgba(14,59,44,0.94)',
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    maxWidth: 340,
  },
  balonYazi: {
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    textAlign: 'center',
  },
});
