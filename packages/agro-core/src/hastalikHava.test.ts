import { describe, expect, it } from 'vitest';
import {
  beaumontDonemi,
  gecYaniklikUrunuMu,
  hastalikHavaUyarilari,
  smithDonemi,
  type HavaSaati,
} from './hastalikHava';

const seri = (baslangic: string, saat: number, tempC: number, rhPct: number): HavaSaati[] =>
  Array.from({ length: saat }, (_, i) => {
    const t = new Date(Date.parse(`${baslangic}:00Z`) + i * 3_600_000).toISOString();
    return { time: t.slice(0, 13) + ':00', tempC, rhPct };
  });

describe('Beaumont dönemi (1947): 48 saat >= 10 °C ve nem >= %75', () => {
  it('tam 48 saat ardışık uygun saatte tamamlanır; 47 saatte tamamlanmaz', () => {
    expect(beaumontDonemi(seri('2026-12-20T00', 48, 12, 80))).toBe('2026-12-21');
    expect(beaumontDonemi(seri('2026-12-20T00', 47, 12, 80))).toBeNull();
  });
  it('aradaki bir kuru saat seriyi sıfırlar', () => {
    const s = seri('2026-12-20T00', 60, 12, 80);
    s[30] = { ...s[30]!, rhPct: 60 };
    expect(beaumontDonemi(s)).toBeNull(); // 30 + 29 saat, hiçbiri 48'e varmaz
  });
  it('sıcaklık 9,9 °C ise uygun değil; sınır 10 °C ve %75 dahil', () => {
    expect(beaumontDonemi(seri('2026-12-20T00', 48, 9.9, 90))).toBeNull();
    expect(beaumontDonemi(seri('2026-12-20T00', 48, 10, 75))).toBe('2026-12-21');
  });
  it('nem verisi yoksa uyarı üretilmez', () => {
    const s = seri('2026-12-20T00', 48, 12, 80).map((x) => ({ ...x, rhPct: null }));
    expect(beaumontDonemi(s)).toBeNull();
  });
});

describe('Smith dönemi (1956): art arda iki gün, en düşük >= 10 °C, >= 11 saat nem >= %90', () => {
  it('iki tam uygun gün: ikinci günün tarihi', () => {
    expect(smithDonemi(seri('2026-12-20T00', 48, 11, 95))).toBe('2026-12-21');
  });
  it('yalnız bir uygun gün yetmez; 10 saat nemli gün uygun değil', () => {
    expect(smithDonemi(seri('2026-12-20T00', 24, 11, 95))).toBeNull();
    const s = seri('2026-12-20T00', 48, 11, 95);
    for (let i = 24; i < 38; i++) s[i] = { ...s[i]!, rhPct: 80 }; // ikinci günde 10 nemli saat kalır
    expect(smithDonemi(s)).toBeNull();
  });
});

describe('takvim uyarısı', () => {
  it('domates ve patateste üretilir, buğdayda üretilmez; kaynak ve BKÜ notu içerir', () => {
    const s = seri('2026-12-20T00', 72, 12, 95);
    const u = hastalikHavaUyarilari('domates-aciktan', s);
    expect(u.map((x) => x.olcut)).toEqual(['smith']); // Smith varsa aynı gün Beaumont tekrar etmez
    expect(u[0]!.kaynak).toContain('Beaumont (1947)');
    expect(u[0]!.aciklama).toContain('BKÜ');
    expect(hastalikHavaUyarilari('bugday', s)).toEqual([]);
    expect(gecYaniklikUrunuMu('patates')).toBe(true);
    expect(gecYaniklikUrunuMu(null)).toBe(false);
  });
  it('yalnız Beaumont sağlanırsa o uyarı çıkar', () => {
    const u = hastalikHavaUyarilari('patates', seri('2026-12-20T00', 60, 12, 80));
    expect(u.map((x) => x.olcut)).toEqual(['beaumont']);
  });
});
