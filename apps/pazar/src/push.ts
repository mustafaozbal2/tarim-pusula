import { Platform } from 'react-native';
import type { api as Api } from './api';

/**
 * Bildirim iznini ister ve jetonu sunucuya "pazar" uygulaması olarak kaydeder (talep, mesaj, teklif bildirimi
 * önce buraya gelir). Web'de ve izin verilmezse sessizce atlanır; hata uygulamayı bozmaz.
 */
export async function pushKaydol(api: Pick<typeof Api, 'pushKaydet'>): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const N = await import('expo-notifications');
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync('default', {
        name: 'Pusula Pazar',
        importance: N.AndroidImportance.HIGH,
      });
    }
    let { status } = await N.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await N.requestPermissionsAsync());
    if (status !== 'granted') return false;
    const Constants = (await import('expo-constants')).default;
    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)
      ?.eas?.projectId;
    const { data } = await N.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await api.pushKaydet(data, Platform.OS === 'ios' ? 'ios' : 'android');
    return true;
  } catch {
    return false;
  }
}
