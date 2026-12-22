import type { ComponentRef, Ref } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip } from '@tarim/ui';

/** Tarla seçici: yan yana tarla adları; dokununca sayfa o tarlaya geçer. Tek tarlada çizilmez. */
export function TarlaSecici({
  tarlalar,
  secili,
  sec,
  ref,
}: {
  tarlalar: { id: string; name: string }[];
  secili: string | undefined;
  sec: (id: string) => void;
  ref?: Ref<ComponentRef<typeof View>>;
}) {
  if (tarlalar.length < 2) return null;
  // Seçili tarla başta durur: kaydırmadan görünür.
  const sirali = [...tarlalar].sort((a, b) => Number(b.id === secili) - Number(a.id === secili));
  return (
    <View ref={ref} testID="tarla-secici">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tas}
        contentContainerStyle={styles.ic}
      >
        {sirali.map((f) => (
          <Chip key={f.id} label={f.name} selected={f.id === secili} onPress={() => sec(f.id)} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  tas: { marginHorizontal: -16 },
  ic: { paddingHorizontal: 16, paddingVertical: 4, gap: 8 },
});
