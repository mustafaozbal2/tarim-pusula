import { afterEach, describe, expect, it, vi } from 'vitest';

const N = {
  AndroidImportance: { HIGH: 4 },
  setNotificationChannelAsync: vi.fn(async () => null),
  getPermissionsAsync: vi.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: vi.fn(async () => ({ status: 'granted' })),
  getExpoPushTokenAsync: vi.fn(async () => ({ data: 'ExponentPushToken[deneme]' })),
};
vi.mock('react-native', () => ({ Platform: { OS: 'android' }, Linking: {} }));
vi.mock('expo-notifications', () => N);
vi.mock('expo-constants', () => ({ default: { expoConfig: {} } }));
const { bildirimYazisi, bildirimYolu, pushKaydol } = await import('./push');

afterEach(() => vi.restoreAllMocks());

describe('bildirim kaydı', () => {
  it('jetonu sunucuya kaydeder', async () => {
    const pushKaydet = vi.fn(async () => null);
    expect(await pushKaydol({ pushKaydet })).toEqual({
      d: 'acik',
      jeton: 'ExponentPushToken[deneme]',
    });
    expect(pushKaydet).toHaveBeenCalledWith('ExponentPushToken[deneme]', 'android');
  });

  it('Firebase ayarı eksikse hata yutulmaz: durum, neden ve günlük', async () => {
    const uyari = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    N.getExpoPushTokenAsync.mockRejectedValueOnce(
      new Error('Default FirebaseApp is not initialized'),
    );
    const b = await pushKaydol({ pushKaydet: vi.fn() });
    expect(b).toEqual({ d: 'hata', neden: 'Default FirebaseApp is not initialized' });
    expect(uyari).toHaveBeenCalledOnce();
    expect(bildirimYazisi(b)).toContain('Kurulamadı');
  });

  it('sunucu kaydı düşerse de hata görünür; izin yoksa ayrı durum', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const b = await pushKaydol({ pushKaydet: vi.fn().mockRejectedValue(new Error('ağ')) });
    expect(b.d).toBe('hata');
    N.getPermissionsAsync.mockResolvedValueOnce({ status: 'denied' });
    N.requestPermissionsAsync.mockResolvedValueOnce({ status: 'denied' });
    expect(await pushKaydol({ pushKaydet: vi.fn() })).toEqual({ d: 'izin-yok' });
  });

  it('dokununca doğru sayfa', () => {
    expect(bildirimYolu({ kind: 'pazar-mesaj', sohbetId: 's1' })).toBe('/sohbet/s1');
    expect(bildirimYolu({ ilanId: 'i1' })).toBe('/ilan/i1');
    expect(bildirimYolu({ kind: 'pazar-talep', talepId: 't' })).toBe('/');
    expect(bildirimYolu(null)).toBeNull();
  });
});
