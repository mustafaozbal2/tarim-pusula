import { fontFamily } from '@tarim/ui';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './Metin';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Pazar tentesi: amblemdeki sarı-beyaz şeritli tente, üst bandın altında. Süs. */
function Tente() {
  return (
    <View style={s.tente} aria-hidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: 12 }, (_, i) => (
        <View key={i} style={[s.dilim, { backgroundColor: i % 2 ? '#FFF7E3' : '#DFA31B' }]} />
      ))}
    </View>
  );
}

/** Sekme sayfalarının üst bandı: başlık, alt satır, sağda isteğe bağlı eylem, altında isteğe bağlı içerik. */
export function Ust({
  baslik,
  alt,
  sag,
  children,
}: {
  baslik: string;
  alt?: string | null;
  sag?: ReactNode;
  children?: ReactNode;
}) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={{ marginBottom: 4 }}>
      <LinearGradient
        colors={['#0F4F4E', '#1F6E6D', '#2B8583']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[s.bant, { paddingTop: top + 14 }]}
      >
        <View style={s.satir}>
          <View style={{ flex: 1 }}>
            <Text style={s.baslik} accessibilityRole="header">
              {baslik}
            </Text>
            {alt ? <Text style={s.altYazi}>{alt}</Text> : null}
          </View>
          {sag}
        </View>
        {children}
      </LinearGradient>
      <Tente />
    </View>
  );
}

const s = StyleSheet.create({
  bant: { paddingHorizontal: 16, paddingBottom: 16, gap: 14 },
  satir: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  baslik: { fontFamily: fontFamily.extrabold, fontSize: 24, color: '#FFFFFF' },
  altYazi: { fontFamily: fontFamily.semibold, fontSize: 14, color: '#D5ECEA', marginTop: 2 },
  tente: { flexDirection: 'row', height: 13 },
  dilim: { flex: 1, borderBottomLeftRadius: 12, borderBottomRightRadius: 12 },
});
