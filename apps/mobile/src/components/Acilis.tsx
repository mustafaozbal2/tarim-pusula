import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { fontFamily } from '@tarim/ui';
import { tr } from '../i18n/tr';

// Telefonun kendi açılış ekranı, uygulama içi açılış çizilene dek kalsın (arada boş ekran görünmesin).
if (Platform.OS !== 'web') void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Açılışın toplam süresi (ms): logo büyür, yazı belirir, ekran sönerek ana sayfaya geçer. */
export const ACILIS_MS = 1900;
const LOGO = 144;

/**
 * Uygulama içi açılış: telefonun beyaz açılış ekranındaki amblemle aynı yerden başlar; amblem hafifçe büyür,
 * alttan yeşil tarla dalgası yükselir, ad ve slogan belirir, sonra ekran sönerek açılır. Dokunuşu engellemez.
 * Web'de (panel ve testler) gösterilmez.
 */
export function Acilis() {
  const [bitti, setBitti] = useState(Platform.OS === 'web');
  const logo = useRef(new Animated.Value(0)).current;
  const yazi = useRef(new Animated.Value(0)).current;
  const dalga = useRef(new Animated.Value(0)).current;
  const son = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (bitti) return;
    void SplashScreen.hideAsync().catch(() => undefined);
    const anim = Animated.sequence([
      Animated.parallel([
        Animated.timing(logo, {
          toValue: 1,
          duration: 700,
          easing: Easing.out(Easing.back(1.4)),
          useNativeDriver: true,
        }),
        Animated.timing(dalga, {
          toValue: 1,
          duration: 900,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(yazi, {
        toValue: 1,
        duration: 450,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.delay(ACILIS_MS - 700 - 450 - 350 - 300),
      Animated.timing(son, {
        toValue: 0,
        duration: 350,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    anim.start(() => setBitti(true));
    return () => anim.stop();
  }, [bitti, logo, yazi, dalga, son]);

  if (bitti) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.zemin, { opacity: son }]}
      testID="acilis"
    >
      <Animated.View
        style={[
          styles.dalga,
          {
            transform: [
              { translateY: dalga.interpolate({ inputRange: [0, 1], outputRange: [260, 0] }) },
            ],
          },
        ]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 400 260" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="tarla" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#4DB4B5" />
              <Stop offset="1" stopColor="#0E3B37" />
            </LinearGradient>
          </Defs>
          <Path d="M0 70 C 90 20, 170 110, 260 60 S 380 40, 400 55 V260 H0 Z" fill="#9BD3A8" />
          <Path
            d="M0 105 C 110 60, 200 140, 300 95 S 390 85, 400 92 V260 H0 Z"
            fill="url(#tarla)"
          />
          <Rect x="0" y="200" width="400" height="60" fill="#0E3B37" opacity={0.35} />
        </Svg>
      </Animated.View>
      <View style={styles.orta}>
        <Animated.View
          style={{
            transform: [
              { scale: logo.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] }) },
              { translateY: logo.interpolate({ inputRange: [0, 1], outputRange: [0, -30] }) },
            ],
          }}
        >
          <View style={styles.logoGolge}>
            <Image
              // eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro görseli durağan require ile paketler
              source={require('../../assets/acilis-logo.png')}
              style={{ width: LOGO, height: LOGO }}
              accessibilityLabel={tr.app.name}
            />
          </View>
        </Animated.View>
      </View>
      {/* Yazı ayrı katmanda: amblem telefonun açılış ekranındaki gibi tam ortada başlasın (kayma olmasın). */}
      <Animated.View
        style={{
          ...styles.yazi,
          opacity: yazi,
          transform: [
            { translateY: yazi.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
          ],
        }}
      >
        <Text style={styles.ad}>{tr.app.name}</Text>
        <Text style={styles.slogan}>Bilinçli Tarım, Verimli Üretim</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  zemin: { backgroundColor: '#FFFFFF', zIndex: 100, elevation: 100 },
  orta: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  yazi: { position: 'absolute', left: 0, right: 0, top: '61%', alignItems: 'center' },
  logoGolge: {
    borderRadius: LOGO / 2,
    shadowColor: '#0E3B37',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
    backgroundColor: '#FFFFFF',
  },
  ad: {
    fontFamily: fontFamily.extrabold,
    fontSize: 30,
    color: '#0E3B37',
    letterSpacing: 0.5,
  },
  slogan: {
    marginTop: 4,
    fontFamily: fontFamily.semibold,
    fontSize: 15,
    color: '#2F7F6E',
  },
  dalga: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '34%' },
});
