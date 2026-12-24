import { describe, expect, it } from 'vitest';
import { perDecare, WHEAT_YIELD } from './regions';

describe('Verim Haritası (G23.11)', () => {
  it('TÜİK buğday verimi: Türkiye AB ortalamasının yaklaşık yarısı; kg/da dönüşümü', () => {
    const tr = WHEAT_YIELD.rows.find((r) => r.label === 'Türkiye')!.kgPerHa;
    const ab = WHEAT_YIELD.rows.find((r) => r.label === 'AB ortalaması')!.kgPerHa;
    expect(tr / ab).toBeCloseTo(0.4997, 3);
    expect(perDecare(2669.5)).toBeCloseTo(266.95, 2);
  });
});
