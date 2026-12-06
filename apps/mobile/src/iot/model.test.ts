import { describe, expect, it } from 'vitest';
import { oneriYazi } from './model';

describe('IoT öneri metni', () => {
  const dolu = { tawMm: 98, rawMm: 39.2, drMm: 70, kalanMm: 0, netMm: 70, hacimM3: 350 };
  it('sulayın: eksik su, eşik, net su ve hacim', () => {
    const r = oneriYazi({ durum: 'sulayin', acil: false, ...dolu });
    expect(r.ton).toBe('uyari');
    expect(r.govde).toContain('70 mm');
    expect(r.govde).toContain('350 m³');
  });
  it('acil durum başlığı ayrı', () => {
    expect(oneriYazi({ durum: 'sulayin', acil: true, ...dolu }).baslik).toContain('Acil');
  });
  it('gerek yok ve veri durumları', () => {
    expect(
      oneriYazi({ durum: 'gerek-yok', acil: false, ...dolu, kalanMm: 45, netMm: 0, hacimM3: null })
        .ton,
    ).toBe('iyi');
    for (const d of [
      'cihaz-yok',
      'olcum-yok',
      'toprak-sec',
      'urun-verisi-yok',
      'veri-eski',
      'gecersiz',
    ] as const)
      expect(oneriYazi({ durum: d }).govde.length).toBeGreaterThan(10);
  });
});
