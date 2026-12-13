import { createHash, createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { hmacSha256Hex, imzaliIstek, imzaMetni, sha256 } from './imza';

const hex = (b: Uint8Array) => Buffer.from(b).toString('hex');

describe('telefonun cihaz imzası (sunucuyla aynı HMAC-SHA256)', () => {
  it('SHA-256 bilinen örnekler ve blok sınırları Node crypto ile aynı', () => {
    expect(hex(sha256(new TextEncoder().encode('abc')))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    for (const n of [0, 1, 55, 56, 63, 64, 65, 119, 120, 1000]) {
      const s = 'ç'.repeat(n);
      expect(hex(sha256(new TextEncoder().encode(s)))).toBe(
        createHash('sha256').update(s).digest('hex'),
      );
    }
  });

  it('HMAC kısa ve 64 baytı aşan anahtarla Node crypto ile aynı', () => {
    for (const k of ['anahtar', 'x'.repeat(64), 'y'.repeat(100)]) {
      expect(hmacSha256Hex(k, 'mesaj\nikinci satır')).toBe(
        createHmac('sha256', k).update('mesaj\nikinci satır').digest('hex'),
      );
    }
  });

  it('istek başlıkları sunucunun beklediği imzayı taşır', () => {
    const olcumler = [{ at: '2026-12-13T08:00:00.000Z', metric: 'lat' as const, value: 37.06 }];
    const r = imzaliIstek('id-1', 'sir', olcumler, 1765612800000);
    expect(imzaMetni('id-1', 1765612800000, olcumler)).toBe(
      'id-1\n1765612800000\n2026-12-13T08:00:00.000Z|lat|37.06',
    );
    expect(r.headers['x-imza']).toBe(
      createHmac('sha256', 'sir')
        .update(imzaMetni('id-1', 1765612800000, olcumler))
        .digest('hex'),
    );
    expect(JSON.parse(r.body)).toEqual({ olcumler });
  });
});
