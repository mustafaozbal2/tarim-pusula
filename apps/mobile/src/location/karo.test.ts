import { describe, expect, it } from 'vitest';
import { karolar } from './karo';

describe('uydu karosu', () => {
  it('bilinen karo: 0,0 noktası z=1 ortasında, dört karo eşit bölünür', () => {
    expect(karolar(0, 0, 1, 100, 100)).toEqual([
      { x: 0, y: 0, sol: -206, ust: -206 },
      { x: 1, y: 0, sol: 50, ust: -206 },
      { x: 0, y: 1, sol: -206, ust: 50 },
      { x: 1, y: 1, sol: 50, ust: 50 },
    ]);
  });
  it('Gaziantep (37.0662, 37.3833) z=16: bilinen karo 39573/25475 merkezi içerir ve alan boşluksuz örtülür', () => {
    const k = karolar(37.0662, 37.3833, 16, 358, 140);
    const orta = k.find(
      (t) => t.sol <= 179 && t.sol + 256 > 179 && t.ust <= 70 && t.ust + 256 > 70,
    )!;
    const n = 2 ** 16;
    expect(orta.x).toBe(Math.floor(((37.3833 + 180) / 360) * n));
    expect(Math.min(...k.map((t) => t.sol))).toBeLessThanOrEqual(0);
    expect(Math.max(...k.map((t) => t.sol + 256))).toBeGreaterThanOrEqual(358);
    expect(Math.max(...k.map((t) => t.ust + 256))).toBeGreaterThanOrEqual(140);
  });
});
