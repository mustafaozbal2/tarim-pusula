import { describe, expect, it } from 'vitest';
import { baytOf, mimeOf, sigdir } from './foto';

const jpeg = (n: number) => '/9j/' + 'A'.repeat(n);

describe('ilan fotoğrafı', () => {
  it('base64 bayt hesabı ve tür tanıma', () => {
    expect(baytOf('QUJD')).toBe(3);
    expect(baytOf('QUI=')).toBe(2);
    expect(baytOf('QQ==')).toBe(1);
    expect(mimeOf(jpeg(10))).toBe('image/jpeg');
    expect(mimeOf('iVBORw0KGgoAAAA')).toBe('image/png');
    expect(mimeOf('PHNjcmlwdD4=')).toBeNull();
  });
  it('kalite düşürerek sığdırır; hiç sığmazsa "buyuk", okunamazsa null', async () => {
    const cagrilar: number[] = [];
    const r = await sigdir(async (k) => (cagrilar.push(k), k > 0.4 ? jpeg(900_000) : jpeg(1000)));
    expect(r).toMatchObject({ mime: 'image/jpeg' });
    expect(cagrilar).toEqual([0.5, 0.3]);
    expect(await sigdir(async () => jpeg(900_000))).toBe('buyuk');
    expect(await sigdir(async () => null)).toBeNull();
    expect(await sigdir(async () => 'PHNjcmlwdD4=')).toBeNull();
  });
});
