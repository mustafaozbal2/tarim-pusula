import { LinearGradient } from 'expo-linear-gradient';
import { usePathname, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { fontFamily, homeColors, Yayli } from '@tarim/ui';
import { Robot } from '../asistan/Robot';
import { hedefRef } from '../tanitim/hedef';
import { ALT_SEKMELER, altCubukGorunur, type Anahtar } from './altCubukYol';

const KOYU = '#14504F';
/** Orta düğmenin banttan yukarı taştığı yükseklik. */
const TASMA = 20;
const DAIRE = 62;
const HAP_W = 54;
const HAP_H = 34;

function Ikon({ k, renk }: { k: Anahtar; renk: string }) {
  const p = { width: 24, height: 24, viewBox: '0 0 24 24' } as const;
  switch (k) {
    case 'ana':
      return (
        <Svg {...p}>
          <Path
            d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"
            fill="none"
            stroke={renk}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'ikiz':
      // İki yan yana tarla: gerçek ve sanal ikiz.
      return (
        <Svg {...p}>
          <Path
            d="M3 18V9.5l4-3 4 3V18M13 18V9.5l4-3 4 3V18M2 18h20M7 13.5v2M17 13.5v2"
            fill="none"
            stroke={renk}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'hava':
      return (
        <Svg {...p}>
          <Circle cx={9} cy={9} r={3.4} fill="none" stroke={renk} strokeWidth={2} />
          <Path
            d="M9 2.5v1.4M3 9h1.4M4.8 4.8l1 1M13.2 4.8l-1 1"
            stroke={renk}
            strokeWidth={2}
            strokeLinecap="round"
          />
          <Path
            d="M8 20h9.5a3.5 3.5 0 0 0 .4-6.97A5 5 0 0 0 8.4 14.2 3 3 0 0 0 8 20z"
            fill="none"
            stroke={renk}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'neeksem':
      // Filiz ve soru: "ne eksem?"
      return (
        <Svg {...p}>
          <Path
            d="M12 21v-8M12 13c0-3.5-2.5-6-6-6 0 3.5 2.5 6 6 6zM12 13c0-3.5 2.5-6 6-6 0 3.5-2.5 6-6 6z"
            fill="none"
            stroke={renk}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <Path
            d="M9.5 3.6a2.5 2.5 0 0 1 4.9.6c0 1.6-2.4 1.9-2.4 3.3"
            fill="none"
            stroke={renk}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      );
    default:
      return null;
  }
}

/**
 * Alt gezinme çubuğu: üst bantla aynı renk. Ortada robotlu yuvarlak Yapay zekâ düğmesi banttan taşar;
 * diğer dört düğme kabartmalı. Taşma bölümü saydamdır ve sayfanın üstüne biner: bandın üstünde açık renkli
 * şerit ya da çizgi görünmez.
 */
export function AltCubuk() {
  const yol = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [klavye, setKlavye] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const a = Keyboard.addListener('keyboardDidShow', () => setKlavye(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setKlavye(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  // Seçili sekmenin beyaz zemini sekmeler arasında yayla kayar; ortadaki robot seçiliyken söner.
  const [en, setEn] = useState(0);
  const sira = ALT_SEKMELER.findIndex((s) => s.eslesen.test(yol));
  const ortada = sira < 0 || ALT_SEKMELER[sira]?.key === 'yz';
  const parca = (en - 12) / ALT_SEKMELER.length;
  const x = useSharedValue(-1);
  const gor = useSharedValue(0);
  useEffect(() => {
    if (!en) return;
    gor.value = withTiming(ortada ? 0 : 1, { duration: 180 });
    if (ortada) return;
    const h = 6 + sira * parca + (parca - HAP_W) / 2;
    x.value =
      x.value < 0 || gor.value === 0
        ? h
        : withSpring(h, { stiffness: 260, damping: 24, mass: 0.9 });
  }, [sira, ortada, parca, en, x, gor]);
  const zemin = useAnimatedStyle(() => ({
    opacity: gor.value,
    transform: [{ translateX: x.value }, { scale: 0.7 + gor.value * 0.3 }],
  }));
  // Robotun çevresinde yavaşça genişleyip sönen halka: "bana sor" daveti.
  const halka = useSharedValue(0);
  useEffect(() => {
    halka.value = withRepeat(
      withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad) }),
      -1,
    );
  }, [halka]);
  const halkaSt = useAnimatedStyle(() => ({
    opacity: (1 - halka.value) * 0.55,
    transform: [{ scale: 1 + halka.value * 0.38 }],
  }));
  if (klavye || !altCubukGorunur(yol)) return null;
  return (
    <View
      testID="alt-cubuk"
      style={styles.kap}
      pointerEvents="box-none"
      onLayout={(e) => setEn(e.nativeEvent.layout.width)}
    >
      <LinearGradient
        colors={['#58BFC0', homeColors.band, '#43A8A9']}
        style={styles.bant}
        pointerEvents="none"
      />
      <Animated.View pointerEvents="none" style={[styles.secili, zemin]} />
      <View
        style={[styles.satir, { paddingBottom: Math.max(insets.bottom, 6) }]}
        pointerEvents="box-none"
      >
        {ALT_SEKMELER.map((s) => {
          const acik = s.eslesen.test(yol);
          const git = () => {
            if (!acik) router.navigate(s.rota as never);
          };
          if (s.key === 'yz') {
            return (
              <Yayli
                olcek={0.9}
                key={s.key}
                ref={hedefRef('alt.yz')}
                testID="alt-yz"
                accessibilityRole="button"
                accessibilityLabel={s.ad}
                accessibilityState={{ selected: acik }}
                onPress={git}
                style={styles.orta}
              >
                <Animated.View pointerEvents="none" style={[styles.halka, halkaSt]} />
                <View style={styles.daire}>
                  <Robot size={50} id="robot-alt" />
                </View>
                <Text style={[styles.yazi, styles.yaziOrta]} numberOfLines={1}>
                  {s.ad}
                </Text>
              </Yayli>
            );
          }
          const renk = acik ? KOYU : '#FFFFFF';
          return (
            <Yayli
              olcek={0.88}
              key={s.key}
              ref={hedefRef(`alt.${s.key}`)}
              testID={`alt-${s.key}`}
              accessibilityRole="button"
              accessibilityLabel={s.ad}
              accessibilityState={{ selected: acik }}
              onPress={git}
              style={styles.oge}
            >
              <View style={styles.hap}>
                <Ikon k={s.key} renk={renk} />
              </View>
              <Text
                style={[styles.yazi, { color: acik ? '#FFFFFF' : 'rgba(255,255,255,0.92)' }]}
                numberOfLines={1}
              >
                {s.ad}
              </Text>
            </Yayli>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  kap: { marginTop: -TASMA },
  bant: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: TASMA,
    bottom: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  satir: { flexDirection: 'row', paddingHorizontal: 6, alignItems: 'flex-start' },
  oge: { flex: 1, alignItems: 'center', paddingTop: TASMA + 8, gap: 3, minHeight: 56 },
  hap: { width: HAP_W, height: HAP_H, alignItems: 'center', justifyContent: 'center' },
  secili: {
    position: 'absolute',
    left: 0,
    top: TASMA + 8,
    width: HAP_W,
    height: HAP_H,
    borderRadius: HAP_H / 2,
    backgroundColor: '#F4FBFA',
    shadowColor: '#0B3B3C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 3,
  },
  halka: {
    position: 'absolute',
    top: 0,
    width: DAIRE,
    height: DAIRE,
    borderRadius: DAIRE / 2,
    backgroundColor: '#FFFFFF',
  },
  orta: { flex: 1, alignItems: 'center', gap: 1, minHeight: 56 },
  daire: {
    width: DAIRE,
    height: DAIRE,
    borderRadius: DAIRE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E9F4F1',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#0B3B3C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 8,
  },
  yazi: { fontFamily: fontFamily.semibold, fontSize: 12 },
  // Robot ortada geniş durur: ad kısalmadan sığsın.
  yaziOrta: { width: 92, textAlign: 'center', fontFamily: fontFamily.extrabold, color: '#FFFFFF' },
});
