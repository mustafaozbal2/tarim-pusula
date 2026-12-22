import { Children, useEffect, useState, type ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { colors, fontFamily, fontSize, radius, Yayli } from '@tarim/ui';
import { Icon } from '../components/Icon';

/**
 * Ortak hareket dili (Reanimated, arayüz iş parçacığında): sırayla belirme, sayan rakam, yumuşak açılır bölüm.
 * Ayarlar > "Canlı hareketler" kapalıysa Reanimated bunları atlar (app/_layout.tsx).
 */
export const YAY = { stiffness: 220, damping: 24, mass: 0.9 } as const;

/** Sayfanın blokları sırayla, hafifçe yükselerek belirir (ilk sekiz blok; sonrası bekletmez). */
export function Sirali({ children }: { children: ReactNode }) {
  return Children.toArray(children).map((c, i) =>
    i < 8 ? (
      <Animated.View
        key={(c as { key?: string }).key ?? i}
        entering={FadeInDown.duration(420)
          .delay(i * 55)
          .easing(Easing.out(Easing.cubic))}
        style={styles.blok}
      >
        {c}
      </Animated.View>
    ) : (
      c
    ),
  );
}

/** Hedef değere sayarak ulaşan rakam. `bicim` son metni üretir. */
export function Sayi({
  deger,
  bicim = (n) => String(Math.round(n)),
  style,
  testID,
}: {
  deger: number;
  bicim?: (n: number) => string;
  style?: StyleProp<TextStyle>;
  testID?: string;
}) {
  const v = useSharedValue(0);
  const [metin, setMetin] = useState(bicim(deger));
  useEffect(() => {
    v.value = withTiming(deger, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [deger, v]);
  const yaz = (n: number) => setMetin(bicim(n));
  useAnimatedReaction(
    () => Math.round(v.value * 10) / 10,
    (n, once) => {
      if (n !== once) scheduleOnRN(yaz, n);
    },
  );
  return (
    <Text style={style} testID={testID}>
      {metin}
    </Text>
  );
}

/** Yaylı açılan gövde: içerik ölçülür, yükseklik yayla açılır; kapanınca ağaçtan çıkar. */
export function AcilirGovde({ acik, children }: { acik: boolean; children: ReactNode }) {
  const [bagli, setBagli] = useState(acik);
  const boy = useSharedValue(0);
  const oran = useSharedValue(acik ? 1 : 0);
  if (acik && !bagli) setBagli(true);
  useEffect(() => {
    const kapandi = () => setBagli(false);
    if (acik) oran.value = withSpring(1, YAY);
    else
      oran.value = withTiming(0, { duration: 200 }, (bitti) => {
        if (bitti) scheduleOnRN(kapandi);
      });
  }, [acik, oran]);
  const st = useAnimatedStyle(() => ({ height: boy.value * oran.value, opacity: oran.value }));
  if (!bagli) return null;
  return (
    <Animated.View style={[styles.kirp, st]}>
      <View
        style={styles.olcu}
        onLayout={(e) => {
          boy.value = e.nativeEvent.layout.height;
        }}
      >
        {children}
      </View>
    </Animated.View>
  );
}

/** "Merak eden açsın" satırı: başlık her zaman, metin yalnız dokununca. Sayfaları yazıdan arındırır. */
export function Acilir({
  baslik,
  children,
  testID,
  style,
}: {
  baslik: string;
  children: ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const [acik, setAcik] = useState(false);
  return (
    <View testID={testID} style={[styles.kutu, style]}>
      <Yayli
        olcek={0.985}
        accessibilityRole="button"
        accessibilityState={{ expanded: acik }}
        accessibilityLabel={baslik}
        onPress={() => setAcik((a) => !a)}
        style={styles.bas}
      >
        <Text style={styles.baslik}>{baslik}</Text>
        <Ok acik={acik} />
      </Yayli>
      <AcilirGovde acik={acik}>
        <View style={styles.govde}>{children}</View>
      </AcilirGovde>
    </View>
  );
}

/** Açılınca yayla dönen küçük ok. */
export function Ok({ acik, renk = colors.textMuted }: { acik: boolean; renk?: string }) {
  const d = useSharedValue(0);
  useEffect(() => {
    d.value = withSpring(acik ? 180 : 0, YAY);
  }, [acik, d]);
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${d.value}deg` }] }));
  return (
    <Animated.View style={st}>
      <Icon name="chevronDown" size={20} color={renk} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  blok: { gap: 12 },
  kirp: { overflow: 'hidden' },
  olcu: { position: 'absolute', left: 0, right: 0, top: 0 },
  kutu: { backgroundColor: 'rgba(31,110,109,0.07)', borderRadius: radius.card },
  bas: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  baslik: { flex: 1, fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.forest },
  govde: { gap: 10, paddingHorizontal: 16, paddingBottom: 16 },
});
