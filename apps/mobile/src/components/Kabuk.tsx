import type { ReactNode } from 'react';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@tarim/ui';
import { Sirali } from '../design/Hareket';
import { useTanitimKaydirici } from '../tanitim/useKaydirici';
import { DemoBadge } from './DemoBadge';
import { UstBant, useBantBoyu } from './UstBant';

export interface BantBilgisi {
  title?: string;
  step?: string;
  onBack?: () => void;
}

/** Sayfanın tepesinde kenardan kenara sahne (gökyüzü, toprak kesiti): bant onun üstünde saydam başlar. */
export interface Kahraman {
  yukseklik: number;
  /** Arka plan çizimi; kaydırınca içerikten yavaş gider (derinlik). */
  zemin: ReactNode;
  /** Sahnenin üstündeki yazılar; kaydırınca solar. */
  on: ReactNode;
}

/**
 * Bütün iç sayfaların kabuğu: üstte kaydırdıkça küçülen bant, altında sırayla beliren içerik, isteğe bağlı
 * sabit alt eylem. Kenar boşluğu ve blok aralığı tek yerden gelir.
 */
export function Kabuk({
  bant,
  footer,
  kahraman,
  children,
}: {
  bant?: BantBilgisi;
  footer?: ReactNode;
  kahraman?: Kahraman;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const kay = useSharedValue(0);
  const kaydirici = useTanitimKaydirici(() => kay.value);
  const onScroll = useAnimatedScrollHandler((e) => {
    kay.value = e.contentOffset.y;
  });
  const bantBoyu = useBantBoyu(!!bant?.title);
  const boy = kahraman?.yukseklik ?? 0;
  const arka = useAnimatedStyle(() => ({
    transform: [
      { translateY: kay.value > 0 ? kay.value * 0.45 : kay.value / 2 },
      { scale: interpolate(kay.value, [-200, 0], [1.5, 1], Extrapolation.CLAMP) },
    ],
  }));
  const ondeki = useAnimatedStyle(() => ({
    opacity: interpolate(kay.value, [0, boy * 0.55], [1, 0], Extrapolation.CLAMP),
    transform: [{ translateY: kay.value * 0.25 }],
  }));
  return (
    // Klavye açılınca yazı kutusu altta kalmasın (Android kenardan kenara: pencere küçülmez).
    <KeyboardAvoidingView behavior="padding" style={styles.kok}>
      <Animated.ScrollView
        ref={kaydirici.ref}
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.kaydir}
        contentContainerStyle={[
          styles.icerik,
          {
            paddingTop: kahraman ? 0 : (bant ? bantBoyu : insets.top) + 14,
            paddingBottom: (footer ? 16 : 28) + (footer ? 0 : insets.bottom),
          },
        ]}
      >
        {kahraman ? (
          <View style={[styles.kahraman, { height: boy }]}>
            <Animated.View style={[StyleSheet.absoluteFill, arka]}>{kahraman.zemin}</Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, ondeki]} pointerEvents="box-none">
              {kahraman.on}
            </Animated.View>
            {/* İçerik sahnenin üstüne yumuşak köşeyle biner. */}
            <View style={styles.dudak} pointerEvents="none" />
          </View>
        ) : null}
        <DemoBadge />
        <Sirali>{children}</Sirali>
      </Animated.ScrollView>
      {footer ? (
        <View style={[styles.alt, { paddingBottom: 12 + insets.bottom }]}>{footer}</View>
      ) : null}
      {bant ? <UstBant {...bant} kay={kay} seffaf={boy || undefined} /> : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  kok: { flex: 1, backgroundColor: colors.background },
  kaydir: { flex: 1 },
  icerik: { paddingHorizontal: 16, gap: 14 },
  kahraman: { marginHorizontal: -16, marginBottom: -8, overflow: 'hidden' },
  dudak: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -1,
    height: 27,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.background,
  },
  alt: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
    backgroundColor: colors.background,
  },
});
