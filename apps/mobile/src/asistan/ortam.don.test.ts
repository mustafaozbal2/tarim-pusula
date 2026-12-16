import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
const { donCumlesi } = await import('./ortam');

describe('asistan don cümlesi', () => {
  it('bu gece don varsa saat aralığı ve en düşük', () => {
    expect(donCumlesi({ var: true, baslangic: '23:00', bitis: '09:00', enDusukC: -1.4 }, [])).toBe(
      'Dikkat: bu gece don var, 23:00 - 09:00 arası, en düşük -1°.',
    );
  });
  it('bu gece yok ama sonraki günde uyarı varsa söyler; hiç yoksa açıkça yok der', () => {
    expect(
      donCumlesi({ var: false, baslangic: null, bitis: null, enDusukC: 2 }, [
        { level: 'warning', dayOffset: 3 },
      ]),
    ).toBe('Bu gece don beklenmiyor; 3 gün sonra don bekleniyor.');
    expect(donCumlesi(null, undefined)).toBe('Bu gece don beklenmiyor.');
  });
});
