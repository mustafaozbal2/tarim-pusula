import { colors } from '@tarim/ui';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GuncellemeSeridi } from '../src/GuncellemeSeridi';
import { OturumSaglayici, useOturum } from '../src/oturum';
import { Yukleniyor } from '../src/ui';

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
  const { hazir } = useOturum();
  // Kayıtlı oturum okunmadan ekranlar istek atmasın.
  if (!hazir) return <Yukleniyor />;
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.forest },
        headerTintColor: colors.onForest,
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(sekmeler)" options={{ headerShown: false }} />
      <Stack.Screen name="giris" options={{ headerShown: false }} />
      <Stack.Screen name="profil-olustur" options={{ title: 'Pazar profili' }} />
      <Stack.Screen name="talep-ac" options={{ title: 'Ürün talebi aç' }} />
      <Stack.Screen name="ilan-ver" options={{ title: 'İlan ver' }} />
      <Stack.Screen name="ilan/[id]" options={{ title: 'İlan' }} />
      <Stack.Screen name="sohbet/[id]" options={{ title: 'Mesajlar' }} />
    </Stack>
  );
}

export default function Kok() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <OturumSaglayici>
        <Gezgin />
      </OturumSaglayici>
      <GuncellemeSeridi />
    </SafeAreaProvider>
  );
}
