import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Button, colors, fontFamily, fontSize, spacing } from '@tarim/ui';
import { tr } from '../i18n/tr';

const t = tr.load;

/**
 * Yükleniyor durumu: düz metin yerine iskelet (skeleton) kartlar. Yükleyiciler `withDeadline` ile en geç
 * 10 sn'de sonuçlanır; ekran bu iskelette asılı kalmaz (G22.7).
 */
export function Iskelet({ rows = 3, testID = 'iskelet' }: { rows?: number; testID?: string }) {
  // Sunucu uykudaysa ilk yükleme uzar: 4 sn sonra nedenini söyle (çiftçi donmuş sanmasın).
  const [uzadi, setUzadi] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setUzadi(true), 4000);
    return () => clearTimeout(t);
  }, []);
  // Tek ışık bütün kartların üstünden geçer (parçalı değil, tek dalga).
  const isik = useSharedValue(0);
  useEffect(() => {
    isik.value = withRepeat(
      withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.quad) }),
      -1,
    );
  }, [isik]);
  const parla = useAnimatedStyle(() => ({
    transform: [{ translateX: -260 + isik.value * 720 }, { rotate: '12deg' }],
  }));
  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityLabel={t.loading}
      style={styles.wrap}
    >
      {uzadi ? (
        <Text style={styles.uyaniyor} testID="sunucu-uyaniyor">
          Sunucu uyanıyor, birkaç saniye sürebilir. Bilgilerin hazırlanıyor.
        </Text>
      ) : null}
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.card}>
          <View style={[styles.line, { width: '55%' }]} />
          <View style={[styles.line, { width: '85%' }]} />
          <View style={[styles.line, { width: '70%' }]} />
        </View>
      ))}
      <Animated.View pointerEvents="none" style={[styles.isik, parla]}>
        <LinearGradient
          colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.75)', 'rgba(255,255,255,0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

/** Yükleme başarısız ya da süre doldu: "Veri alınamadı, tekrar dene" + yeniden dene düğmesi. */
export function YuklemeHatasi({ onRetry }: { onRetry: () => void }) {
  return (
    <View testID="yukleme-hatasi" accessibilityRole="alert" style={styles.error}>
      <Text style={styles.errorText}>{t.failed}</Text>
      <Button label={t.retry} onPress={onRetry} testID="yeniden-dene" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14, overflow: 'hidden' },
  isik: { position: 'absolute', top: -40, bottom: -40, width: 200 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 18,
    gap: 12,
  },
  uyaniyor: { fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.forest },
  line: { height: 12, borderRadius: 6, backgroundColor: '#E6EDEC' },
  error: {
    backgroundColor: colors.brickSoft,
    borderRadius: 22,
    padding: 18,
    gap: spacing.md,
  },
  errorText: { fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.brick },
});
