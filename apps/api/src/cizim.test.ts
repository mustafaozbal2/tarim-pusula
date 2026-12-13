import { describe, expect, it } from 'vitest';
import { cloudflareCiz } from './cizim';

describe('çizim motoru', () => {
  it('anahtar yoksa hiç istek atmadan null', async () => {
    expect(await cloudflareCiz('Buğday', {}, () => Promise.reject(new Error('istek')))).toBeNull();
  });
  it('başlığı tarife çevirir, tarifi çizdirir', async () => {
    const istekler: string[] = [];
    const sahte = (async (url: string, o: { body: string }) => {
      istekler.push(o.body);
      const sonuc = url.includes('llama')
        ? { response: 'wheat field' }
        : { image: Buffer.from('jpg').toString('base64') };
      return new Response(JSON.stringify({ result: sonuc }));
    }) as unknown as typeof fetch;
    const env = { CLOUDFLARE_ACCOUNT_ID: 'a', CLOUDFLARE_API_TOKEN: 'b' };
    expect((await cloudflareCiz('Buğday', env, sahte))!.toString()).toBe('jpg');
    expect(istekler[0]).toContain('Buğday');
    expect(istekler[1]).toContain('wheat field');
  });
});
