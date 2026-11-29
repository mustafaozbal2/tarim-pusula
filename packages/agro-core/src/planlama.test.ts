import { describe, expect, it } from 'vitest';
import { containsDose } from './pusula';
import { planDegerlendir, SINYAL_SIRASI } from './planlama';

describe('planDegerlendir', () => {
  it('açık ve üretim sert düştüyse "açık büyüyor"', () => {
    // Mercimek benzeri: yeterlilik %70, üretim %-41
    const r = planDegerlendir({ yeterlilikPct: 70, degisimPct: -41.3 });
    expect(r.sinyal).toBe('acik-buyuyor');
    expect(r.aciklama).toContain('%70 kadarını');
    expect(r.aciklama).toContain('%41,3 düştü');
    expect(r.puan).toBeCloseTo(30 + 41.3);
  });

  it('açık ama üretim artmış: yalnız "açık"', () => {
    expect(planDegerlendir({ yeterlilikPct: 84.6, degisimPct: 3 }).sinyal).toBe('acik');
  });

  it('dengede ve fazla bantları', () => {
    expect(planDegerlendir({ yeterlilikPct: 104.3, degisimPct: -13.7 }).sinyal).toBe('dengede');
    const f = planDegerlendir({ yeterlilikPct: 160, degisimPct: -34.7 });
    expect(f.sinyal).toBe('fazla');
    expect(f.puan).toBeLessThan(0);
  });

  it('yeterlilik bilinmiyorsa "bilinmiyor"; üretim değişimi yine söylenir', () => {
    const r = planDegerlendir({ yeterlilikPct: null, degisimPct: -10 });
    expect(r.sinyal).toBe('bilinmiyor');
    expect(r.aciklama).toContain('%10 düştü');
    expect(planDegerlendir({ yeterlilikPct: null, degisimPct: null }).aciklama).toBe(
      'Bu ürün için resmî yeterlilik verisi yok.',
    );
  });

  it('metinler doz süzgecine takılmaz; sıralama açıklar önce', () => {
    for (const g of [
      { yeterlilikPct: 70, degisimPct: -41 },
      { yeterlilikPct: 160, degisimPct: 2 },
      { yeterlilikPct: 100, degisimPct: 0 },
    ])
      expect(containsDose(planDegerlendir(g).aciklama)).toBe(false);
    expect(SINYAL_SIRASI['acik-buyuyor']).toBeLessThan(SINYAL_SIRASI.fazla);
  });
});
