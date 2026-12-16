import { describe, expect, it } from 'vitest';
import { yalnizHayvancilik } from './hayvancilik';

describe('hayvancılık haberi süzgeci', () => {
  it('yalnız hayvancılık başlıkları çıkar', () => {
    for (const b of [
      '2025 Yılı 3. Dönem Küçükbaş Hayvancılık Desteklemeleri Başvuruları Başladı',
      '2026 Yılı Büyükbaş Hayvancılık (Buzağı/Malak) Desteği',
      'TÜİK: Süt ve Süt Ürünleri Üretimi, Ekim 2026',
      'TÜİK: Kümes Hayvancılığı Üretimi',
    ])
      expect(yalnizHayvancilik(b), b).toBe(true);
  });
  it('bitkisel ya da karışık başlıklar kalır', () => {
    for (const b of [
      '17. Etap Kırsal Kalkınma Hibe Listesi Yayınlandı',
      'Bitkisel ve hayvansal üretimde kuraklık önlemleri',
      'Zeytin fidanı desteği başvuruları',
      'Yem bitkileri ekimi desteği',
      'TÜİK: Tarım Ürünleri Üretici Fiyat Endeksi',
    ])
      expect(yalnizHayvancilik(b), b).toBe(false);
  });
});
