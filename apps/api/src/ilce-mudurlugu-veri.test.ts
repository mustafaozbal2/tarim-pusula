import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseCsv } from '@tarim/agro-core';
import { describe, expect, it } from 'vitest';
import { DEFAULT_DATA_DIR, foldTr } from './places';

const oku = (f: string) => parseCsv(readFileSync(join(DEFAULT_DATA_DIR, f), 'utf8')).slice(1);
const alan = (t: string) => t.replace(/\D/g, '').slice(0, 4);

describe('ilçe müdürlüğü verisi', () => {
  const il = new Map(oku('il_mudurlukleri.csv').map((r) => [foldTr(r[0]!), alan(r[2] ?? '')]));
  const ilceler = oku('ilce_mudurlukleri.csv').filter((r) => r[2]);

  it('her telefonun alan kodu ilin alan koduyla uyuşur (İstanbul iki yakada 0212 ve 0216)', () => {
    const yanlis = ilceler
      .filter((r) => {
        const k = alan(r[2]!);
        const beklenen = il.get(foldTr(r[0]!));
        if (foldTr(r[0]!) === 'istanbul') return !['0212', '0216'].includes(k);
        return beklenen !== undefined && k !== beklenen; // il kaydı olmayan ilde karşılaştırma yok
      })
      .map((r) => `${r[0]}/${r[1]} ${r[2]}`);
    expect(yanlis).toEqual([]);
  });

  it('her satırda telefon ya da e-posta vardır', () => {
    const bos = oku('ilce_mudurlukleri.csv')
      .filter((r) => !r[2] && !r[3])
      .map((r) => `${r[0]}/${r[1]}`);
    expect(bos).toEqual([]);
  });
});
