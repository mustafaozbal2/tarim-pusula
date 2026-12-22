import { fontFamily } from '@tarim/ui';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View } from 'react-native';

// Telefonun kendi açılış ekranı, uygulama içi açılış çizilene dek kalsın (arada boş ekran görünmesin).
if (Platform.OS !== 'web') void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** app.json expo-splash-screen imageWidth ile aynı: amblem yerinden oynamadan devralınır. */
const LOGO = 176;
const DILIM = 10;

/**
 * Uygulama içi açılış: amblem telefonun beyaz açılış ekranındaki yerinde başlar, üstten pazar tentesi dilim dilim
 * iner, ad ve slogan belirir, ekran sönerek açılır. "Hareketi azalt" açıksa yalnız söner. Web'de gösterilmez.
 */
export function Acilis() {
  const [bitti, setBitti] = useState(Platform.OS === 'web');
  const [tente] = useState(() => Array.from({ length: DILIM }, () => new Animated.Value(0)));
  const [logo] = useState(() => new Animated.Value(0));
  const [ad] = useState(() => new Animated.Value(0));
  const [son] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (bitti) return;
    let anim: Animated.CompositeAnimation | null = null;
    let iptal = false;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((az) => {
        if (iptal) return;
        void SplashScreen.hideAsync().catch(() => undefined);
        const sonme = Animated.timing(son, {
          toValue: 0,
          duration: 300,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        });
        anim = az
          ? sonme
          : Animated.sequence([
              Animated.parallel([
                Animated.stagger(
                  35,
                  tente.map((t) =>
                    Animated.timing(t, {
                      toValue: 1,
                      duration: 480,
                      easing: Easing.out(Easing.back(1.3)),
                      useNativeDriver: true,
                    }),
                  ),
                ),
                Animated.timing(logo, {
                  toValue: 1,
                  duration: 700,
                  easing: Easing.out(Easing.cubic),
                  useNativeDriver: true,
                }),
                Animated.timing(ad, {
                  toValue: 1,
                  delay: 380,
                  duration: 420,
                  useNativeDriver: true,
                }),
              ]),
              Animated.delay(350),
              sonme,
            ]);
        anim.start(() => setBitti(true));
      });
    return () => {
      iptal = true;
      anim?.stop();
    };
  }, [bitti, tente, logo, ad, son]);

  if (bitti) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, s.zemin, { opacity: son }]}
      testID="acilis"
    >
      <View style={s.tente}>
        {tente.map((t, i) => (
          <Animated.View
            key={i}
            style={[
              s.dilim,
              { backgroundColor: i % 2 ? '#F4F0E6' : '#DFA31B' },
              {
                transform: [
                  { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [-190, 0] }) },
                ],
              },
            ]}
          />
        ))}
      </View>
      <View style={s.orta}>
        <Animated.Image
          // eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro görseli durağan require ile paketler
          source={require('../assets/splash.png')}
          accessibilityLabel="Pusula Pazar"
          style={{
            width: LOGO,
            height: LOGO,
            transform: [
              { scale: logo.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
            ],
          }}
        />
      </View>
      <Animated.View style={[s.yazi, { opacity: ad }]}>
        <Animated.Text style={s.ad}>Pusula Pazar</Animated.Text>
        <Animated.Text style={s.slogan}>Tarladan tezgâha, aracısız</Animated.Text>
      </Animated.View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  zemin: { backgroundColor: '#FFFFFF', zIndex: 100, elevation: 100 },
  tente: { position: 'absolute', top: 0, left: 0, right: 0, height: 150, flexDirection: 'row' },
  dilim: {
    flex: 1,
    marginTop: -40,
    height: 190,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  orta: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  yazi: { position: 'absolute', left: 0, right: 0, top: '65%', alignItems: 'center' },
  ad: { fontFamily: fontFamily.extrabold, fontSize: 28, color: '#0E3B37' },
  slogan: { marginTop: 4, fontFamily: fontFamily.semibold, fontSize: 15, color: '#1F6E6D' },
});
