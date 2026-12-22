import { describe, expect, it } from 'vitest';
import { agizAcikligi, BEKLE_SN, GIRIS_SN, KUCUK, PARCA_SN, ucusYeri, yumusak } from './ucus';

const alan = { solX: 8, sagX: 250, ustY: 220, altY: 420, evX: 230, evY: 20 };
const hiz = (t: number) => {
  const a = ucusYeri(t - 0.001, alan);
  const b = ucusYeri(t + 0.001, alan);
  return Math.hypot(b.x - a.x, b.y - a.y) / 0.002;
};

describe('Nuvia uçuşu', () => {
  it('hız eğrisi: uçlarda sıfır, ortada ortalamanın 1,875 katı', () => {
    expect([yumusak(-1), yumusak(0), yumusak(0.5), yumusak(1), yumusak(2)]).toEqual([
      0, 0, 0.5, 1, 1,
    ]);
    expect((yumusak(0.5005) - yumusak(0.4995)) / 0.001).toBeCloseTo(1.875, 3);
  });
  it('yavaş kalkar, ortada hızlanır, yavaş durur', () => {
    const bas = GIRIS_SN + BEKLE_SN;
    const orta = hiz(bas + PARCA_SN / 2);
    expect(hiz(bas + 0.08)).toBeLessThan(orta * 0.12);
    expect(hiz(bas + PARCA_SN - 0.08)).toBeLessThan(orta * 0.12);
    const [a, b] = [ucusYeri(bas, alan), ucusYeri(bas + PARCA_SN, alan)];
    expect(orta).toBeGreaterThan((1.5 * Math.hypot(b.x - a.x, b.y - a.y)) / PARCA_SN);
  });
  it('düğmeden küçük çıkar; hiçbir anda sıçramaz, alandan taşmaz', () => {
    expect(ucusYeri(0, alan)).toEqual({ x: 230, y: 20, olcek: KUCUK });
    let o = ucusYeri(0, alan);
    for (let t = 1 / 60; t < 30; t += 1 / 60) {
      const k = ucusYeri(t, alan);
      expect(Math.hypot(k.x - o.x, k.y - o.y), `t=${t}`).toBeLessThan(12);
      expect(k.x).toBeGreaterThanOrEqual(alan.solX);
      expect(k.x).toBeLessThanOrEqual(alan.sagX);
      if (t > GIRIS_SN) {
        expect(k.y).toBeGreaterThan(alan.ustY - 21);
        expect(k.y).toBeLessThan(alan.altY + 21);
      }
      o = k;
    }
  });
  it('ağız harfe göre: sesli açık, b/m/p, boşluk ve metin sonu kapalı', () => {
    const m = 'Ana ibre';
    expect(agizAcikligi(m, 0)).toBeGreaterThan(5);
    expect(agizAcikligi(m, 1)).toBeLessThan(2);
    expect(agizAcikligi(m, 5)).toBe(0.6);
    expect(agizAcikligi(m, 3)).toBe(0.6);
    expect(agizAcikligi(m, 99)).toBe(0.6);
  });
});
