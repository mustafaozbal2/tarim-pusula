import { describe, expect, it } from 'vitest';
import { FieldCalendarController } from './controllers.g4';
import type { WeatherProvider } from './weather/openmeteo';

const saatler = (rh: number, n = 72) =>
  Array.from({ length: n }, (_, i) => {
    const t = new Date(Date.parse('2026-12-20T00:00:00Z') + i * 3_600_000).toISOString();
    return {
      time: t.slice(0, 13) + ':00',
      tempC: 12,
      dewC: null,
      windMs: null,
      cloudPct: null,
      snowCm: null,
      precipMm: null,
      rhPct: rh,
    };
  });

const denetleyici = (w?: WeatherProvider) =>
  new FieldCalendarController({} as never, {} as never, () => new Date('2026-12-20T09:00:00Z'), w);
const tarla = { id: 'f1', lat: 38, lon: 27 } as never;
const yer = (cropId: string | null) => ({ cropId }) as never;
// özel yöntemi doğrudan sına
const calistir = (c: unknown, cropId: string | null) =>
  (
    c as { havaHatirlaticilari: (s: unknown, f: unknown, t: string) => Promise<unknown[]> }
  ).havaHatirlaticilari(yer(cropId), tarla, '2026-12-20');

describe('takvime hastalık-hava hatırlatıcısı', () => {
  it('nemli ve ılık tahmin domateste kaynaklı, rozetsiz bir etkinlik üretir', async () => {
    const w = { get: async () => ({ hourly: saatler(95) }) } as unknown as WeatherProvider;
    const r = (await calistir(denetleyici(w), 'domates')) as {
      title: string;
      source: string;
      needsBadge: boolean;
      actionable: boolean;
    }[];
    expect(r).toHaveLength(1);
    expect(r[0]!.source).toContain('Beaumont (1947)');
    expect(r[0]!.needsBadge).toBe(false);
    expect(r[0]!.actionable).toBe(true);
  });
  it('kuru tahmin, konakçı olmayan ürün, hava servisi yok ya da hata: boş (takvim bozulmaz)', async () => {
    const kuru = { get: async () => ({ hourly: saatler(40) }) } as unknown as WeatherProvider;
    expect(await calistir(denetleyici(kuru), 'domates')).toEqual([]);
    const nemli = { get: async () => ({ hourly: saatler(95) }) } as unknown as WeatherProvider;
    expect(await calistir(denetleyici(nemli), 'bugday')).toEqual([]);
    expect(await calistir(denetleyici(undefined), 'domates')).toEqual([]);
    const bozuk = {
      get: async () => {
        throw new Error('hava servisi yok');
      },
    } as unknown as WeatherProvider;
    expect(await calistir(denetleyici(bozuk), 'domates')).toEqual([]);
  });
});
