import { describe, expect, it } from 'vitest';
import { alarmKurulur, aramaOzeti } from './arama';

describe('kayıtlı arama', () => {
  it('okunur özet', () => {
    expect(
      aramaOzeti({
        kategori: 'ekipman',
        kelime: 'işık',
        il: 'Konya',
        ilce: 'Karatay',
        fiyatMax: 25000,
      }),
    ).toEqual({ ad: 'İşık', kosul: 'Ekipman · Karatay, Konya · en çok 25.000 TL' });
    expect(aramaOzeti({ kategori: 'mahsul', fiyatMax: 30 })).toEqual({
      ad: 'Ürün',
      kosul: 'Tüm iller · en çok 30 TL/kg',
    });
  });
  it('ilan numarası ve boş arama alarm olmaz', () => {
    expect(alarmKurulur({ kelime: '100245' })).toBe(false);
    expect(alarmKurulur({ il: 'Konya' })).toBe(false);
    expect(alarmKurulur({ kelime: '75' })).toBe(true);
    expect(alarmKurulur({ kategori: 'traktor' })).toBe(true);
  });
});
