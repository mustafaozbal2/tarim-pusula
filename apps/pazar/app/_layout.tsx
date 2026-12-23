import {
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/manrope';
import { colors, fontFamily } from '@tarim/ui';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Acilis } from '../src/Acilis';
import { GuncellemeSeridi } from '../src/GuncellemeSeridi';
import { OturumSaglayici, useOturum } from '../src/oturum';
import { bildirimDinle } from '../src/push';
import { Hata, Sayfa, Yukleniyor } from '../src/ui';

/** Girişsiz → /giris; girişli ama pazar profili yok → /profil-olustur (hesap türü, il, KVKK). */
function useYonlendir() {
  const { hazir, girisli, profil } = useOturum();
  const seg = useSegments();
  const router = useRouter();
  const yer = seg[0] as string | undefined;
  useEffect(() => {
    if (!hazir) return;
    if (!girisli) {
      if (yer !== 'giris') router.replace('/giris');
    } else if (profil && !profil.profil) {
      if (yer !== 'profil-olustur') router.replace('/profil-olustur');
    } else if (yer === 'giris') router.replace('/');
  }, [hazir, girisli, profil, yer, router]);
}

function Gezgin() {
  useYonlendir();
  const router = useRouter();
  const { hazir, girisli, profil, profilHata, profilYenile } = useOturum();
  useEffect(
    () => (hazir && girisli ? bildirimDinle((yol) => router.push(yol as never)) : undefined),
    [hazir, girisli, router],
  );
  // Kayıtlı oturum okunmadan ekranlar istek atmasın.
  if (!hazir)
    return (
      <Sayfa>
        <Yukleniyor />
      </Sayfa>
    );
  // Oturum var ama sunucuya hiç ulaşılamadı: yarım ekran yerine tek açık mesaj.
  if (girisli && !profil && profilHata)
    return (
      <Sayfa ust={<View style={{ height: 80 }} />}>
        <Hata metin={profilHata} yenile={profilYenile} />
      </Sayfa>
    );
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTintColor: colors.forest,
        headerTitleStyle: { fontFamily: fontFamily.extrabold, fontSize: 18, color: colors.ink },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(sekmeler)" options={{ headerShown: false }} />
      <Stack.Screen name="giris" options={{ headerShown: false }} />
      <Stack.Screen name="profil-olustur" options={{ title: 'Pazar profili' }} />
      <Stack.Screen name="talep-ac" options={{ title: 'Ürün talebi aç' }} />
      <Stack.Screen name="ilan-ver" options={{ title: 'İlan ver' }} />
      <Stack.Screen name="ilan/[id]" options={{ title: 'İlan' }} />
      <Stack.Screen name="ilan-duzelt/[id]" options={{ title: 'İlanı düzelt' }} />
      <Stack.Screen name="ilanlarim" options={{ title: 'İlanlarım' }} />
      <Stack.Screen name="aradiklarim" options={{ title: 'Aradıklarım' }} />
      <Stack.Screen name="favoriler" options={{ title: 'Favorilerim' }} />
      <Stack.Screen name="sohbet/[id]" options={{ title: 'Mesaj' }} />
    </Stack>
  );
}

export default function Kok() {
  // Yazı tipi gelmeden de ekran açılır (sistem yazısıyla), sonra yerine oturur.
  useFonts({ Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold });
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <OturumSaglayici>
        <Gezgin />
      </OturumSaglayici>
      <GuncellemeSeridi />
      <Acilis />
    </SafeAreaProvider>
  );
}
