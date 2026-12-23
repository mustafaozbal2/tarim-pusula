import { colors, fontFamily, TAB_LABEL_FONT_SIZE } from '@tarim/ui';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOlcek } from '../../src/ayar';
import { Ikon, type IkonAdi } from '../../src/Ikon';
import { useOturum } from '../../src/oturum';

const ikon = (ad: IkonAdi) =>
  function SekmeIkonu({ color }: { color: ColorValue }) {
    return <Ikon ad={ad} boy={23} renk={color} />;
  };

export default function Sekmeler() {
  const { bottom } = useSafeAreaInsets();
  const { okunmamis, aramaYeni } = useOturum();
  const olcek = useOlcek();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.forest,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: TAB_LABEL_FONT_SIZE * olcek, fontFamily: fontFamily.bold },
        tabBarStyle: {
          height: Math.round(70 * olcek) + bottom,
          paddingTop: 6,
          paddingBottom: 8 + bottom,
          borderTopWidth: 0,
          backgroundColor: colors.surface,
          elevation: 12,
          boxShadow: '0 -4px 18px rgba(15, 79, 78, 0.08)',
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Pazar', tabBarIcon: ikon('sepet') }} />
      <Tabs.Screen
        name="ilanlar"
        options={{
          title: 'İlanlar',
          tabBarIcon: ikon('etiket'),
          tabBarBadge: aramaYeni ? (aramaYeni > 99 ? '99+' : aramaYeni) : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.brick, fontFamily: fontFamily.bold },
        }}
      />
      <Tabs.Screen
        name="mesajlar"
        options={{
          title: 'Mesajlar',
          tabBarIcon: ikon('mesaj'),
          tabBarBadge: okunmamis ? (okunmamis > 99 ? '99+' : okunmamis) : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.brick, fontFamily: fontFamily.bold },
        }}
      />
      <Tabs.Screen name="profil" options={{ title: 'Hesabım', tabBarIcon: ikon('kisi') }} />
    </Tabs>
  );
}
