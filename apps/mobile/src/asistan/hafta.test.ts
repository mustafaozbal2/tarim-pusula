import { describe, expect, it } from 'vitest';
import { haftaCumlesi } from './ortam';

describe('haftalık hava cümlesi', () => {
  it('sıcaklık aralığı, yağışlı ve donlu günleri yazar', () => {
    const c = haftaCumlesi('Burç bahçesi', [
      { date: '2026-12-21', tMinC: 0.3, tMaxC: 9, precipMm: 0 },
      { date: '2026-12-22', tMinC: -1, tMaxC: 7.6, precipMm: 4.2 },
      { date: '2026-12-23', tMinC: 2, tMaxC: 11, precipMm: null },
    ]);
    expect(c).toContain('önümüzdeki 3 gün en düşük -1°, en yüksek 11°');
    expect(c).toContain('Salı (4 mm)');
    expect(c).toContain('Don riski olan günler: Salı.');
  });
  it('yağış ve don yoksa bunu açıkça söyler; veri yoksa uydurmaz', () => {
    const c = haftaCumlesi('A', [{ date: '2026-12-21', tMinC: 3, tMaxC: 10, precipMm: 0 }]);
    expect(c).toContain('Önemli yağış beklenmiyor. Don beklenmiyor.');
    expect(haftaCumlesi('A', [])).toContain('alınamadı');
  });
});
