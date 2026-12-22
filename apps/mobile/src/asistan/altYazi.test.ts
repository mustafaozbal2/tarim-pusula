import { describe, expect, it } from 'vitest';
import { altYazi } from './altYazi';

const M = 'Merhaba çiftçi kardeşim. Bugün tarlanı sula.';

describe('alt yazı', () => {
  it('konuşmanın geldiği cümleyi ve kelimeyi verir', () => {
    expect(altYazi(M, 0)).toEqual({
      kelimeler: ['Merhaba', 'çiftçi', 'kardeşim.'],
      okunan: 0,
      sira: 0,
    });
    expect(altYazi(M, M.indexOf('kardeşim')).okunan).toBe(2);
    const son = altYazi(M, M.indexOf('sula'));
    expect(son.sira).toBe(1);
    expect(son.okunan).toBe(2);
    expect(altYazi(M, 9999).okunan).toBe(2);
  });
  it('uzun cümle virgülden bölünür, hiçbir harf kaybolmaz', () => {
    const uzun =
      'Havaya bakarsın, yağmuru görürsün, rüzgârı ölçersin, don gelirse haber alırsın, sonra tarlana gidersin.';
    const p = [0, 90].map((h) => altYazi(uzun, h).kelimeler.join(' '));
    expect(p.join(' ')).toBe(uzun);
  });
});
