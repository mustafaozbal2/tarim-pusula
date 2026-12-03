import { colors, TAB_HEIGHT, TAB_LABEL_FONT_SIZE } from '@tarim/ui';
import { Tabs } from 'expo-router';

export default function Sekmeler() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.forest },
        headerTintColor: colors.onForest,
        headerTitleStyle: { fontWeight: '700' },
        tabBarActiveTintColor: colors.forest,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: TAB_LABEL_FONT_SIZE, fontWeight: '700' },
        tabBarStyle: { height: TAB_HEIGHT + 8, paddingBottom: 6 },
        tabBarIcon: () => null,
        tabBarIconStyle: { display: 'none' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Talepler' }} />
      <Tabs.Screen name="ilanlar" options={{ title: 'İlanlar' }} />
      <Tabs.Screen name="mesajlar" options={{ title: 'Mesajlar' }} />
      <Tabs.Screen name="profil" options={{ title: 'Profil' }} />
    </Tabs>
  );
}
