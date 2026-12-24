import { describe, expect, it } from 'vitest';
import { ModisNdviClient, NdviUnavailableError } from './provider';

const sinir = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [37.4, 37.0],
      [37.41, 37.0],
      [37.41, 37.01],
      [37.4, 37.01],
      [37.4, 37.0],
    ] as [number, number][],
  ],
};
// NASA ORNL DAAC yanıt biçimi (MOD13Q1, 37.0/37.5, 24.12.2026'da alındı); son iki değer sınama için bozuldu.
const NDVI = [
  ['2026-10-16', 3177],
  ['2026-11-01', 4074],
  ['2026-11-17', 5036],
  ['2026-12-03', -3000],
] as const;
const KALITE = [
  ['2026-10-16', 0],
  ['2026-11-01', 1],
  ['2026-11-17', 3],
  ['2026-12-03', -1],
] as const;
const yanit = (rows: readonly (readonly [string, number])[]) =>
  new Response(JSON.stringify({ subset: rows.map(([g, v]) => ({ calendar_date: g, data: [v] })) }));

describe('NASA MODIS yeşillik serisi', () => {
  it('ölçek, bulut ve boş kare; istek tarla ortasına ve en çok 160 güne gider', async () => {
    const urls: URL[] = [];
    const m = new ModisNdviClient((async (u: string) => {
      urls.push(new URL(u));
      return yanit(u.includes('reliability') ? KALITE : NDVI);
    }) as unknown as typeof fetch);
    const r = await m.series(sinir, '2026-01-01', '2026-12-24');
    expect(r.sample).toBe(false);
    expect(r.points.map((p) => [p.from, p.mean, p.validFraction])).toEqual([
      ['2026-10-16', 0.318, 1],
      ['2026-11-01', 0.407, 1],
      ['2026-11-17', 0.504, 0],
    ]);
    expect(r.points[0]!.to).toBe('2026-11-01');
    expect(urls[0]!.searchParams.get('latitude')).toBe('37.005');
    expect(urls[0]!.searchParams.get('startDate')).toBe('A2026198');
    expect(urls[0]!.searchParams.get('endDate')).toBe('A2026358');
  });

  it('yavaş yanıtta "hazırlanıyor" der; tekrar deneme aynı isteğin sonucunu alır', async () => {
    let n = 0;
    const m = new ModisNdviClient(
      (async (u: string) => {
        n++;
        await new Promise((ok) => setTimeout(ok, 60));
        return yanit(u.includes('reliability') ? KALITE : NDVI);
      }) as unknown as typeof fetch,
      10,
    );
    await expect(m.series(sinir, '2026-09-01', '2026-12-24')).rejects.toThrow('hazırlanıyor');
    await new Promise((ok) => setTimeout(ok, 100));
    expect((await m.series(sinir, '2026-09-01', '2026-12-24')).points).toHaveLength(3);
    expect(n).toBe(2);
  });

  it('sunucu hatası örnek veriye düşmez', async () => {
    const m = new ModisNdviClient((async () => new Response('x', { status: 500 })) as typeof fetch);
    await expect(m.series(sinir, '2026-09-01', '2026-12-24')).rejects.toThrow(NdviUnavailableError);
  });
});
