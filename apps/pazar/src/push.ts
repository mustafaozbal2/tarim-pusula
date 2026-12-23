import { Linking, Platform } from 'react-native';
import type { api as Api } from './api';

/** Bildirim kaydının sonucu; Profil ekranında gösterilir. */
export type BildirimDurumu =
  | { d: 'acik'; jeton: string }
  | { d: 'web' }
  /** Telefonda izin verilmemiş. */
  | { d: 'izin-yok' }
  /** Kurulum ya da ağ hatası; `neden` teknik metindir (destek için). */
  | { d: 'hata'; neden: string };

/**
 * Bildirim iznini ister ve jetonu sunucuya "pazar" uygulaması olarak kaydeder (talep, mesaj, teklif bildirimi
 * önce buraya gelir). Uygulamayı durdurmaz ama sonucu gizlemez: hata Profil ekranında ve günlükte görünür.
 */
export async function pushKaydol(api: Pick<typeof Api, 'pushKaydet'>): Promise<BildirimDurumu> {
  if (Platform.OS === 'web') return { d: 'web' };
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
    if (status !== 'granted') return { d: 'izin-yok' };
    const Constants = (await import('expo-constants')).default;
    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)
      ?.eas?.projectId;
    const { data } = await N.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await api.pushKaydet(data, Platform.OS === 'ios' ? 'ios' : 'android');
    return { d: 'acik', jeton: data };
  } catch (e) {
    const neden = (e as Error)?.message || String(e);
    console.warn('[bildirim] kayıt yapılamadı:', neden);
    return { d: 'hata', neden };
  }
}

/** Çiftçiye gösterilecek kısa açıklama. */
export function bildirimYazisi(b: BildirimDurumu | null): string {
  if (!b) return 'Kontrol ediliyor';
  if (b.d === 'acik') return 'Açık: mesaj, teklif ve talep gelince haber verilir';
  if (b.d === 'web') return 'Tarayıcıda bildirim yok; telefona uygulamayı kurun';
  if (b.d === 'izin-yok') return 'Kapalı: telefon ayarlarından izin verin';
  return 'Kurulamadı: yeniden denemek için dokunun';
}

/** Bildirime dokununca açılacak sayfa. */
export function bildirimYolu(data: Record<string, unknown> | null | undefined): string | null {
  if (typeof data?.['ilanId'] === 'string') return `/ilan/${data['ilanId']}`;
  if (typeof data?.['sohbetId'] === 'string') return `/sohbet/${data['sohbetId']}`;
  if (data?.['kind'] === 'pazar-arama') return '/aradiklarim';
  if (data?.['kind'] === 'pazar-talep' || data?.['kind'] === 'pazar-onay') return '/';
  return null;
}

/** Bildirime dokunma (uygulama kapalıyken gelen dokunuş dahil) ve uygulama açıkken gelen bildirimin gösterimi. */
export function bildirimDinle(git: (yol: string) => void): () => void {
  if (Platform.OS === 'web') return () => undefined;
  let abone: { remove(): void } | null = null;
  let durdu = false;
  void import('expo-notifications')
    .then((N) => {
      if (durdu) return;
      N.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
      const isle = (d: unknown) => {
        const yol = bildirimYolu(d as Record<string, unknown> | null);
        if (yol) git(yol);
      };
      abone = N.addNotificationResponseReceivedListener((r) =>
        isle(r.notification.request.content.data),
      );
      const son = N.getLastNotificationResponse?.();
      if (son) {
        isle(son.notification.request.content.data);
        N.clearLastNotificationResponse?.();
      }
    })
    .catch((e: Error) => console.warn('[bildirim] dinlenemiyor:', e.message));
  return () => {
    durdu = true;
    abone?.remove();
  };
}

export const ayarlariAc = () => void Linking.openSettings();
