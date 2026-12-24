import { afterEach, describe, expect, it, vi } from 'vitest';
import { demoWeather } from '../demo-server';
import { PowerMetnoClient } from './metno';
import { FakeWeatherProvider } from './openmeteo';

describe('canlı (ORNEK_TOHUM=0): İkiz Tarım havası hep gerçek', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('hiçbir kaynak yoksa örnek veriye düşmez, "alınamadı" der', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('yok', { status: 429 })),
    );
    const w = demoWeather({ ORNEK_TOHUM: '0' } as NodeJS.ProcessEnv);
    await expect(w.twin!(37.1, 37.3, '2026-03-01')).rejects.toThrow('alınamadı');
    await expect(w.get(37.1, 37.3)).rejects.toThrow();
  });

  it('NASA POWER: gecikmeli (-999) günler atlanır, sezon ve pencere ayrılır', async () => {
    const seri = (x: number) => ({ '20260301': x, '20261220': x, '20261221': x, '20261222': -999 });
    const f = vi.fn(async () =>
      Response.json({
        geometry: { coordinates: [37.5, 37, 738] },
        properties: {
          parameter: {
            T2M_MAX: seri(11),
            T2M_MIN: seri(-2),
            PRECTOTCORR: seri(0.4),
            RH2M: seri(60),
            WS10M: seri(2),
            ALLSKY_SFC_SW_DWN: { ...seri(9), '20261221': -999 },
          },
        },
      }),
    );
    const w = new PowerMetnoClient(new FakeWeatherProvider(), {
      fetchImpl: f as unknown as typeof fetch,
      now: () => Date.parse('2026-12-24T09:00:00Z'),
    });
    const t = await w.twin(37, 37.5, '2026-02-15');
    expect(t.sample).toBe(false);
    expect(t.elevationM).toBe(738);
    expect(t.days.filter((d) => d.date < '2026-12-24').map((d) => d.date)).toEqual([
      '2026-12-20',
      '2026-12-21',
    ]);
    expect(t.days[1]!.shortwaveMjM2).toBeNull();
    expect(t.season).toEqual([{ date: '2026-03-01', tMinC: -2, tMaxC: 11 }]);
    await w.twin(37, 37.5, '2026-02-15');
    expect(f).toHaveBeenCalledTimes(1);
  });
});
