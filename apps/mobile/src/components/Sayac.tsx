import { StyleSheet, Text, View } from 'react-native';
import { colors, fontFamily, Yayli } from '@tarim/ui';

/** Eksi / değer / artı: klavye açmadan sayı seçme. */
export function Sayac({
  ad,
  deger,
  azalt,
  artir,
  testID,
}: {
  ad: string;
  deger: string;
  azalt: () => void;
  artir: () => void;
  testID?: string;
}) {
  return (
    <View style={styles.satir} testID={testID}>
      <Text style={styles.ad}>{ad}</Text>
      <Yayli
        olcek={0.86}
        accessibilityRole="button"
        accessibilityLabel={`${ad} azalt`}
        onPress={azalt}
        style={styles.dugme}
      >
        <Text style={styles.isaret}>−</Text>
      </Yayli>
      <Text style={styles.deger} accessibilityLiveRegion="polite">
        {deger}
      </Text>
      <Yayli
        olcek={0.86}
        accessibilityRole="button"
        accessibilityLabel={`${ad} artır`}
        onPress={artir}
        style={styles.dugme}
      >
        <Text style={styles.isaret}>+</Text>
      </Yayli>
    </View>
  );
}

const styles = StyleSheet.create({
  satir: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 56 },
  ad: { flex: 1, fontFamily: fontFamily.semibold, fontSize: 15, color: colors.ink },
  dugme: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: colors.pistachio,
    alignItems: 'center',
    justifyContent: 'center',
  },
  isaret: { fontFamily: fontFamily.bold, fontSize: 24, lineHeight: 30, color: colors.forest },
  deger: {
    minWidth: 78,
    textAlign: 'center',
    fontFamily: fontFamily.extrabold,
    fontSize: 18,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
});
