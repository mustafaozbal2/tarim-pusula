import { describe, expect, it } from 'vitest';
import { hissedilenSicaklik } from './hissedilen';
import { parseMetno } from './metno';

describe('hissedilen sıcaklık (Steadman 1994, BoM formülü)', () => {
  it('elle hesaplanan değerlerle aynı', () => {
    // 20 °C, %50 nem, rüzgârsız: e = 0,5·6,105·exp(345,4/257,7) = 11,663 hPa; AT = 20 + 3,849 − 4 = 19,8
    expect(hissedilenSicaklik(20, 50, 0)).toBe(19.8);
    // 3 °C, %80 nem, 5 m/s rüzgâr: e = 0,8·6,105·exp(51,81/240,7) = 6,058; AT = 3 + 2,0 − 3,5 − 4 = −2,5
    expect(hissedilenSicaklik(3, 80, 5)).toBe(-2.5);
    // Rüzgâr serinletir, nem ısıtır (yön denetimi)
    expect(hissedilenSicaklik(30, 80, 1)!).toBeGreaterThan(hissedilenSicaklik(30, 20, 1)!);
    expect(hissedilenSicaklik(10, 60, 8)!).toBeLessThan(hissedilenSicaklik(10, 60, 1)!);
  });

  it('nem ya da rüzgâr yoksa uydurmaz', () => {
    expect(hissedilenSicaklik(10, null, 2)).toBeNull();
    expect(hissedilenSicaklik(10, 50, null)).toBeNull();
  });

  it('MET Norway paketinde anlık hissedilen dolu gelir', () => {
    const b = parseMetno(
      {
        geometry: { coordinates: [37.3, 37.1, 850] },
        properties: {
          timeseries: [0, 1, 2].map((h) => ({
            time: `2026-12-13T0${h}:00:00Z`,
            data: {
              instant: {
                details: { air_temperature: 3, relative_humidity: 80, wind_speed: 5 },
              },
              next_1_hours: {
                summary: { symbol_code: 'cloudy' },
                details: { precipitation_amount: 0 },
              },
            },
          })),
        },
      },
      37.1,
      37.3,
      '2026-12-13T03:00:00Z',
    );
    expect(b.current?.apparentC).toBe(-2.5);
  });
});
