import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { colors, Yayli } from '@tarim/ui';
import { YAY } from '../design/Hareket';

/** Yaylı aç/kapa anahtarı; dokunma alanı 56 x 44 (platform anahtarı web'de 20 px yüksekti). */
export function Anahtar({
  ad,
  acik,
  degistir,
}: {
  ad: string;
  acik: boolean;
  degistir: (v: boolean) => void;
}) {
  const v = useSharedValue(acik ? 1 : 0);
  useEffect(() => {
    v.value = withSpring(acik ? 1 : 0, YAY);
  }, [acik, v]);
  const yol = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(v.value, [0, 1], ['#C6D5D3', colors.forest]),
  }));
  const dugme = useAnimatedStyle(() => ({ transform: [{ translateX: v.value * 21 }] }));
  return (
    <Yayli
      accessibilityRole="switch"
      accessibilityLabel={ad}
      accessibilityState={{ checked: acik }}
      onPress={() => degistir(!acik)}
      style={styles.kap}
    >
      <Animated.View style={[styles.yol, yol]}>
        <Animated.View style={[styles.dugme, dugme]} />
      </Animated.View>
    </Yayli>
  );
}

const styles = StyleSheet.create({
  kap: { width: 56, height: 44, alignItems: 'center', justifyContent: 'center' },
  yol: { width: 53, height: 32, borderRadius: 16, padding: 3 },
  dugme: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    shadowColor: '#0B3B3C',
    shadowOpacity: 0.22,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
});
