import { usePathname } from 'expo-router';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';
import { sayfaAdimlari, sayfaAnahtari } from './adimlar';
import { turAc } from './durum';
import { hedefRef } from './hedef';

/**
 * Mavi ampul: her sayfanın üst bandında durur. Dokununca o sayfanın tanıtımı baştan açılır
 * (çiftçi bir düğmeyi anlamadıysa yeniden baktırır). Sayfanın tanıtımı yoksa düğme çizilmez.
 */
export function YardimDugmesi({
  boyut = 36,
  style,
}: {
  boyut?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const sayfa = sayfaAnahtari(usePathname());
  if (sayfaAdimlari(sayfa).length === 0) return null;
  return (
    <Pressable
      ref={hedefRef('ortak.yardim')}
      accessibilityRole="button"
      accessibilityLabel="Bu sayfayı anlat"
      testID="yardim-dugmesi"
      onPress={() => turAc(sayfa)}
      hitSlop={6}
      style={({ pressed }) => [styles.dokun, pressed && { transform: [{ scale: 1.1 }] }, style]}
    >
      <View style={[styles.daire, { width: boyut, height: boyut, borderRadius: boyut / 2 }]}>
        {/* Parlak mavi küre: ortası açık, kenarı koyu; üstte cam parıltısı; içinde yanan sarı ampul. */}
        <Svg width={boyut} height={boyut} viewBox="0 0 40 40" style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="kure" cx="40%" cy="35%" r="70%">
              <Stop offset="0" stopColor="#6FB6FF" />
              <Stop offset="0.6" stopColor="#2F7FE0" />
              <Stop offset="1" stopColor="#174E9E" />
            </RadialGradient>
            <RadialGradient id="isik" cx="50%" cy="45%" r="50%">
              <Stop offset="0" stopColor="#FFE58A" stopOpacity={0.9} />
              <Stop offset="1" stopColor="#FFE58A" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={20} cy={20} r={20} fill="url(#kure)" />
          <Circle cx={20} cy={17} r={11} fill="url(#isik)" />
          <Path
            d="M20 8.5a7.2 7.2 0 0 0-4.3 13c.8.7 1.3 1.6 1.3 2.6h6c0-1 .5-1.9 1.3-2.6A7.2 7.2 0 0 0 20 8.5z"
            fill="#FFD43B"
            stroke="#FFFFFF"
            strokeWidth={1.3}
            strokeLinejoin="round"
          />
          <Path
            d="M17.4 27h5.2M18.2 30h3.6"
            stroke="#FFFFFF"
            strokeWidth={1.8}
            strokeLinecap="round"
          />
          <Path d="M18 17.5l2 2.5 2-2.5" stroke="#B7791F" strokeWidth={1.1} fill="none" />
          <Ellipse cx={15} cy={10} rx={6} ry={3.2} fill="#FFFFFF" fillOpacity={0.35} />
        </Svg>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dokun: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  // Mavi, ışıklı ve kabartmalı: turkuaz bantta hemen seçilir ama temayı bozmaz.
  daire: {
    backgroundColor: '#2F7FE0',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.9)',
    shadowColor: '#1B5FB8',
    shadowOpacity: 0.55,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
});
