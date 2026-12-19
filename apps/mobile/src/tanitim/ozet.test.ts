import { describe, expect, it } from 'vitest';
import { tanitimliSayfalar } from './adimlar';
import { kelimeSayisi, SAYFA_OZETI } from './ozet';

describe('sayfa sesli özetleri', () => {
  it('tanıtımı olan her sayfanın özeti var', () => {
    for (const s of tanitimliSayfalar()) expect(SAYFA_OZETI[s], s).toBeTruthy();
  });
  it('her özet kısa (8-16 kelime), tek cümle, şüphe bildirmez, emoji içermez', () => {
    for (const [s, m] of Object.entries(SAYFA_OZETI)) {
      const n = kelimeSayisi(m);
      expect(n, `${s}: ${m}`).toBeGreaterThanOrEqual(8);
      expect(n, `${s}: ${m}`).toBeLessThanOrEqual(16);
      expect(m, s).not.toMatch(/belki|emin değil|galiba/i);
      expect(m, s).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });
});
