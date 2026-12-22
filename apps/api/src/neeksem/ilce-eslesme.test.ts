import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseCsv } from '@tarim/agro-core';
import { describe, expect, it } from 'vitest';
import { DEFAULT_DATA_DIR, foldTr } from '../places';
import { NeEksemData } from './data';

const d = NeEksemData.load();
const [, ...yer] = parseCsv(readFileSync(join(DEFAULT_DATA_DIR, 'yerlesim.csv'), 'utf8'));
const gercek = new Map<string, Set<string>>();
for (const r of yer) {
  const k = foldTr(r[0]!);
  gercek.set(k, (gercek.get(k) ?? new Set()).add(d.canon(r[0]!, r[1]!)));
}

describe('ilçe adı eşleşmesi (Ne Eksem?)', () => {
  it('desen tablosundaki her ilçe, yerleşim listesindeki gerçek bir ilçeye eşleşir', () => {
    const kopuk = d.plan
      .filter((r) => !gercek.get(foldTr(r.province))?.has(d.canon(r.province, r.district)))
      .map((r) => `${r.province}/${r.district}`);
    expect(kopuk).toEqual([]);
  });

  it('bozuk OCR adı ve doğru ad aynı satıra düşer, ürünler birleşir', () => {
    expect(d.planFor('Eskişehir', 'Seyitgazi').district?.crops).toEqual(
      expect.arrayContaining(['arpa', 'sogan', 'yonca']),
    );
    expect(d.planFor('Eskişehir', 'Sevitzazi').district).toBe(
      d.planFor('Eskişehir', 'Seyitgazi').district,
    );
    expect(d.planFor('Balıkesir', 'Bandırma').district).not.toBeNull();
  });

  it('merkez ilçe: Merkez, il adı ve "<il> Merkez" aynı yere gider', () => {
    const a = d.planFor('Burdur', 'Burdur').district;
    expect(a).not.toBeNull();
    expect(d.planFor('Burdur', 'Merkez').district).toBe(a);
    expect(d.planFor('Kilis', 'Kilis Merkez').district).not.toBeNull();
    expect(d.planFor('Kırıkkale', 'Kırıkkale').district).not.toBeNull();
  });

  it('boş ürün listeli satır desen sayılmaz (il geneline düşülür)', () => {
    expect(d.planFor('Konya', 'Bozkır').district).toBeNull();
  });
});
