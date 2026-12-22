import {
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/manrope';
import * as Haptics from 'expo-haptics';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { I18nextProvider } from 'react-i18next';
import { ReducedMotionConfig, ReduceMotion } from 'react-native-reanimated';
import { colors, setTitresim } from '@tarim/ui';
import { Acilis } from '../src/components/Acilis';
import { AltCubuk } from '../src/components/AltCubuk';
import { CevrimdisiSeridi } from '../src/components/CevrimdisiSeridi';
import { i18n } from '../src/i18n';
import { onPushTap } from '../src/push';
import { onbellekleHepsi, onbellekZamaniGeldi } from '../src/offline/onbellek';
import { kv } from '../src/offline/kvStore';
import { api, queue, sunucuyuIsit, useSessionKind, useToken } from '../src/session';
import { expoUpdates, installedVersion } from '../src/updates';
import { UpdateGate } from '../src/updates/UpdateGate';
import { SayfaSesi } from '../src/tanitim/SayfaSesi';
import { TanitimKatmani } from '../src/tanitim/TanitimKatmani';
import { useSettings } from '../src/settings';

// Açılışta sunucuyu uyandır (soğuk açılışı kısaltır); animasyon ve giriş sürerken arkada çalışır.
sunucuyuIsit();

// Dokunulur bileşenlerin hafif titreşimi (web'de yok; telefon desteklemezse sessizce geçer).
if (Platform.OS !== 'web') setTitresim(() => void Haptics.selectionAsync().catch(() => undefined));

/** Çevrimdışıyken sıraya alınan işleri bağlantı gelince gönderir. */
const FLUSH_EVERY_MS = 20_000;

function useSessionGate() {
  const token = useToken();
  const kind = useSessionKind();
  const segments = useSegments();
  const router = useRouter();
  const root = segments[0] as string | undefined;
  const onLogin = root === 'giris';
  useEffect(() => {
    if (token === undefined || kind === undefined) return; // oturum henüz okunuyor
    if (!token) {
      if (!onLogin) router.replace('/giris');
      return;
    }
    const staff = kind === 'yetkili';
    // G24: giriş sonrası doğru ana ekran; yetkili çiftçi ekranlarına, çiftçi yetkili ekranlarına düşmez.
    if (onLogin) router.replace(staff ? '/yetkili' : '/');
    else if (staff && (root === '(tabs)' || root === undefined)) router.replace('/yetkili');
    else if (!staff && root === 'yetkili') router.replace('/');
  }, [token, kind, onLogin, root, router]);

  // İnternet varken temel veriler telefona indirilir (30 dakikada bir); internet gidince son kayıt görünür.
  useEffect(() => {
    if (!token || kind === 'yetkili') return;
    const hazirla = () => void onbellekZamaniGeldi(kv).then((g) => g && onbellekleHepsi(api, kv));
    const t0 = setTimeout(hazirla, 4000);
    const t = setInterval(hazirla, 10 * 60_000);
    globalThis.addEventListener?.('online', hazirla);
    return () => {
      clearTimeout(t0);
      clearInterval(t);
      globalThis.removeEventListener?.('online', hazirla);
    };
  }, [token, kind]);

  // G24: telefon bildirimine dokununca ilgili ekran (çiftçi oturumunda).
  useEffect(() => {
    if (!token || kind === 'yetkili') return;
    return onPushTap((path) => router.push(path));
  }, [token, kind, router]);

  useEffect(() => {
    if (!token) return;
    const flush = () => void queue.flush().catch(() => undefined);
    flush();
    const timer = setInterval(flush, FLUSH_EVERY_MS);
    globalThis.addEventListener?.('online', flush);
    return () => {
      clearInterval(timer);
      globalThis.removeEventListener?.('online', flush);
    };
  }, [token]);
}

/**
 * Tarayıcıda telefon boyutunda, ortalanmış dar sütun; cihazda tam ekran. Kenar çizgisi yalnız sütundan
 * geniş ekranda çizilir: telefon tarayıcısında içerik 2 px daralıp ölçüler kaymasın (G22).
 */
function webFrame(windowWidth: number, wide = false) {
  // Zemin: alt çubuğun yuvarlak köşelerinin arkasında pencerenin siyahı görünmesin.
  if (Platform.OS !== 'web') return { flex: 1, backgroundColor: colors.background } as const;
  // G24: yetkili ekranları web'de masaüstü genişliğinde (en çok 1040 px) açılır.
  const max = wide ? 1040 : 430;
  const framed = windowWidth > max;
  return {
    flex: 1,
    width: '100%',
    maxWidth: max,
    alignSelf: 'center',
    overflow: 'hidden',
    borderLeftWidth: framed ? 1 : 0,
    borderRightWidth: framed ? 1 : 0,
    borderColor: '#D5DBCB',
  } as const;
}

export default function RootLayout() {
  // Yazı tipi yüklenemese bile uygulama sistem yazısıyla açılır.
  useFonts({ Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold });
  useSessionGate();
  // Yazı boyutu değişince ağaç yeniden kurulur (Text sarmalayıcısı yeni ölçeği okur).
  const { textSize, hareket } = useSettings();
  const { width } = useWindowDimensions();
  const wide = (useSegments()[0] as string | undefined) === 'yetkili';
  const token = useToken();
  const kind = useSessionKind();
  return (
    <I18nextProvider i18n={i18n}>
      <StatusBar style="dark" />
      {/* Telefonun animasyon ölçeği değil, uygulamanın kendi ayarı geçerli (KARARLAR G54). */}
      <ReducedMotionConfig mode={hareket ? ReduceMotion.Never : ReduceMotion.Always} />
      <View key={textSize} style={webFrame(width, wide)}>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'ios_from_right',
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          {/* Alt çubuktaki sayfalar yan yana durur: kayma yerine yumuşak geçiş. */}
          {['(tabs)', 'hava', 'ikiz-tarim', 'ne-eksem', 'yapay-zeka'].map((ad) => (
            <Stack.Screen key={ad} name={ad} options={{ animation: 'fade' }} />
          ))}
        </Stack>
        {token && kind !== 'yetkili' ? <AltCubuk /> : null}
        {/* İlk girişte karşılama kartı; ilk kez girilen her sayfada adım adım tanıtım (mavi ampulle yeniden açılır). */}
        <TanitimKatmani etkin={!!token && kind !== undefined && kind !== 'yetkili'} />
        {/* Yeni sürüm arka planda iner; hazır olunca üstte "Yeniden başlat" şeridi çıkar (bekletmez). */}
        <UpdateGate api={expoUpdates} installed={installedVersion()} />
        {token && kind !== 'yetkili' ? <SayfaSesi /> : null}
        <CevrimdisiSeridi />
        <Acilis />
      </View>
    </I18nextProvider>
  );
}
