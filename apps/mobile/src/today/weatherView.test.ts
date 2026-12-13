import { describe, expect, it } from 'vitest';
import { currentRows, forecastRows, gunAyrinti, gunYorumu, olcumSaati } from './weatherView';

describe('Hava Durumu görünümü (G22.6)', () => {
  it('şu an: sıcaklık, hissedilen, nem, rüzgâr (km/sa), yağış', () => {
    const rows = currentRows({
      tempC: 18.4,
      weatherCode: 3,
      apparentC: 16.9,
      rhPct: 47,
      windMs: 3.2,
      precipMm: 0.2,
    });
    expect(rows.map((r) => r.label)).toEqual(['Sıcaklık', 'Hissedilen', 'Nem', 'Rüzgâr', 'Yağış']);
    expect(rows.map((r) => r.value)).toEqual(['18°', '17°', '%47', '12 km/sa', '0,2 mm']);
  });
  it('sağlayıcı vermeyen değer "-" olur, uydurulmaz', () => {
    const rows = currentRows({ tempC: 10, weatherCode: 0 });
    expect(rows[1]!.value).toBe('-');
    expect(currentRows(null).every((r) => r.value === '-')).toBe(true);
  });
  it('7 günlük tahmin: Bugün, Yarın, sonra gün adları', () => {
    const days = [
      '2026-10-25',
      '2026-10-26',
      '2026-10-27',
      '2026-10-28',
      '2026-10-29',
      '2026-10-30',
    ].map((date, i) => ({ date, tMinC: 5 + i, tMaxC: 15 + i, precipMm: i === 1 ? 1.4 : 0 }));
    const rows = forecastRows(days, '2026-10-25');
    expect(rows).toHaveLength(6);
    expect(rows.map((r) => r.day)).toEqual([
      'Bugün',
      'Yarın',
      'Salı',
      'Çarşamba',
      'Perşembe',
      'Cuma',
    ]);
    expect(rows[1]!.rain).toBe('1,4 mm');
    expect(rows[0]!.minMax).toBe('5° / 15°');
  });
});

describe('seçili gün ayrıntısı', () => {
  const gun = {
    date: '2026-12-14',
    tMinC: -1,
    tMaxC: 8,
    precipMm: 0,
    rhMeanPct: 70,
    windMeanMs: 2,
    gustMaxMs: 5,
    et0OpenMeteoMm: 0.8,
  };
  it('satırlar birimiyle; olmayan değer yazılmaz', () => {
    const r = gunAyrinti(gun);
    expect(r.find((x) => x.label === 'Ortalama rüzgâr')?.value).toBe('7 km/sa');
    expect(r.find((x) => x.label === 'En sert rüzgâr')?.value).toBe('18 km/sa');
    expect(r.some((x) => x.label === 'Kar')).toBe(false);
    expect(gunAyrinti({ date: 'x', tMinC: 1, tMaxC: 2, precipMm: null })).toHaveLength(2);
  });
  it('yorum öncelik sırası: don > kar > yağış > rüzgâr > sıcak', () => {
    expect(gunYorumu(gun)).toMatch(/don/);
    expect(gunYorumu({ ...gun, tMinC: 3, precipMm: 8 })).toMatch(/Yağışlı/);
    expect(gunYorumu({ ...gun, tMinC: 3, gustMaxMs: 12 })).toMatch(/Rüzgârlı/);
    expect(gunYorumu({ ...gun, tMinC: 20, tMaxC: 37 })).toMatch(/sıcak/);
    expect(gunYorumu({ ...gun, tMinC: 5 })).toBe('İşe uygun gün.');
  });
  it('ölçüm saati', () => {
    expect(olcumSaati('2026-12-13T08:45')).toBe('08:45');
    expect(olcumSaati(undefined)).toBeNull();
    expect(olcumSaati('bozuk')).toBeNull();
  });
});
