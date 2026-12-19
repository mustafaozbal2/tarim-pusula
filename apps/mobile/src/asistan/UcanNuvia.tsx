import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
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
 * Uçan Nuvia: sağdan süzülerek gelir, konuşurken yeşil alevlerle havada durur (hafif sallanır ve eğilir),
 * konuşma bitince sola uçup gider. Konuşulan cümle yazı balonunda da görünür. "Hareketi azalt" açıksa uçmaz,
 * yerinde durur (yalnız belirir ve kaybolur).
 */
export function UcanNuvia({
  metin,
  bitti,
  ekranGenislik,
  alt,
  onKapat,
}: {
  metin: string | null;
  /** Konuşma bitti: robot uçup gider. */
  bitti: boolean;
  ekranGenislik: number;
  /** Robotun tabanının ekran altından uzaklığı. */
  alt: number;
  onKapat: () => void;
}) {
  const az = useAzHareket();
  const x = useRef(new Animated.Value(ekranGenislik + 40)).current;
  const bob = useRef(new Animated.Value(0)).current;
  const gorunur = useRef(new Animated.Value(0)).current;
  const durdu = useRef(false);

  useEffect(() => {
    if (!metin) return;
    durdu.current = false;
    const hedef = Math.max(8, ekranGenislik / 2 - BOY / 2);
    x.setValue(az ? hedef : ekranGenislik + 40);
    gorunur.setValue(az ? 1 : 0);
    Animated.parallel([
      Animated.timing(x, {
        toValue: hedef,
        duration: az ? 1 : 900,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: surucu,
      }),
      Animated.timing(gorunur, { toValue: 1, duration: 300, useNativeDriver: surucu }),
    ]).start();
    const sallan = az
      ? null
      : Animated.loop(
          Animated.sequence([
            Animated.timing(bob, {
              toValue: 1,
              duration: 900,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: surucu,
            }),
            Animated.timing(bob, {
              toValue: 0,
              duration: 900,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: surucu,
            }),
          ]),
        );
    sallan?.start();
    return () => sallan?.stop();
  }, [metin, ekranGenislik, az, x, bob, gorunur]);

  /** Konuşma bitince (bitti = true): sola uçar ve kapanır. */
  useEffect(() => {
    if (!metin || !bitti || durdu.current) return;
    durdu.current = true;
    Animated.parallel([
      Animated.timing(x, {
        toValue: -BOY - 60,
        duration: az ? 1 : 700,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: surucu,
      }),
      Animated.timing(gorunur, { toValue: 0, duration: az ? 1 : 650, useNativeDriver: surucu }),
    ]).start(onKapat);
  }, [metin, bitti, az, x, gorunur, onKapat]);

  if (!metin) return null;
  const yukari = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -10] });
  const egim = bob.interpolate({ inputRange: [0, 1], outputRange: ['-4deg', '4deg'] });
  return (
    <View pointerEvents="none" style={[styles.kap, { bottom: alt }]} testID="ucan-nuvia">
      <Animated.View
        style={{
          opacity: gorunur,
          transform: [{ translateX: x }, { translateY: yukari }, { rotate: egim }],
          width: 130,
          alignItems: 'center',
        }}
      >
        <Robot size={BOY} id="ucan-robot" />
        <Alev genislik={130} calisiyor={!az} />
      </Animated.View>
      <Animated.View style={[styles.balon, { opacity: gorunur }]}>
        <Text style={styles.balonYazi}>{metin}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  kap: { position: 'absolute', left: 0, right: 0, zIndex: 60, alignItems: 'flex-start' },
  balon: {
    alignSelf: 'center',
    marginTop: 4,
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
