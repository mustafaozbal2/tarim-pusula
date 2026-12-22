import { describe, expect, it } from 'vitest';
import { gonderimKimligi, yeniKimlik } from './kimlik';

describe('gönderim kimliği', () => {
  it('geçerli ve birbirinden farklı UUID üretir', () => {
    const k = new Set(Array.from({ length: 200 }, yeniKimlik));
    expect(k.size).toBe(200);
    for (const x of k)
      expect(x).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
  it('aynı içerik aynı kimlik; içerik değişince ya da gönderim bitince yeni kimlik', () => {
    const g = gonderimKimligi();
    const a = g.al({ metin: 'selam' });
    expect(g.al({ metin: 'selam' })).toBe(a);
    const b = g.al({ metin: 'merhaba' });
    expect(b).not.toBe(a);
    g.bitti();
    expect(g.al({ metin: 'merhaba' })).not.toBe(b);
  });
});
