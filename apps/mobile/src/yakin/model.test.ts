import { describe, expect, it } from 'vitest';
import type { IstasyonDto } from '../api/client';
import {
  haritaAra,
  kartGeciyor,
  kmYazisi,
  radarNoktasi,
  sabitTelefon,
  telefonAdresi,
  uygunlukSirasi,
} from './model';

const ist = (id: string, mesafeKm: number, motorin: number | null): IstasyonDto => ({
  id,
  ad: id,
  marka: 'opet',
  lat: 37,
  lon: 37,
  il: 'Gaziantep',
  ilce: 'Nizip',
  telefon: null,
  adres: null,
  mesafeKm,
  fiyat:
    motorin === null
      ? null
      : { benzin: null, motorin, duzey: 'ilce', alindi: '2026-12-22T09:00:00Z' },
  kart: { gecti: 0, gecmedi: 0, benim: null },
});

describe('en uygun istasyon', () => {
  const sira = (...l: IstasyonDto[]) => uygunlukSirasi(l).map((i) => i.id);
  it('uzaktaki az ucuz öne geçmez, belirgin ucuz geçer; fiyatsız sonda', () => {
    // 15 km: yolda 2 x 15 x 1,417 x 0,08 = 3,40 L yanar; 1 km: 0,23 L.
    // 90,5 x 53,40 = 4832,8 > 91 x 50,23 = 4570,6; 85 x 53,40 = 4539,1 < 4570,6.
    expect(sira(ist('uzak', 15, 90.5), ist('fiyatsiz', 0.1, null), ist('yakin', 1, 91))).toEqual([
      'yakin',
      'uzak',
      'fiyatsiz',
    ]);
    expect(sira(ist('yakin', 1, 91), ist('uzak', 15, 85))).toEqual(['uzak', 'yakin']);
  });
  it('fiyatı olmayanlar kendi arasında yakından uzağa', () => {
    expect(sira(ist('b', 3, null), ist('a', 2, null))).toEqual(['a', 'b']);
  });
});

describe('gösterim', () => {
  it('kart: geçti diyen çoksa geçiyor sayılır, eşitlikte sayılmaz', () => {
    expect(kartGeciyor({ kart: { gecti: 2, gecmedi: 1, benim: null } })).toBe(true);
    expect(kartGeciyor({ kart: { gecti: 1, gecmedi: 1, benim: null } })).toBe(false);
  });
  it('telefon ve uzaklık', () => {
    expect(sabitTelefon('3422345678')).toBe('0342 234 56 78');
    expect(sabitTelefon('4440376')).toBe('444 0 376');
    expect(telefonAdresi('4440376')).toBe('tel:4440376');
    expect(telefonAdresi('3422345678')).toBe('tel:03422345678');
    expect([kmYazisi(0), kmYazisi(0.4), kmYazisi(12.3)]).toEqual(['100 m', '400 m', '12,3 km']);
  });
  it('harita araması platforma göre', () => {
    expect(haritaAra('android', 37, 38, 'zirai ilaç')).toBe('geo:37,38?q=zirai%20ila%C3%A7');
    expect(haritaAra('web', 37, 38, 'petrol')).toContain('google.com/maps/search/petrol/@37,38');
  });
  it('radar: kuzeydeki yukarıda, doğudaki sağda, en uzaktaki kenarda', () => {
    const m = { lat: 37, lon: 37 };
    const k = radarNoktasi(m, { lat: 37.1, lon: 37, mesafeKm: 40 }, 40);
    expect(k.x).toBeCloseTo(0);
    expect(k.y).toBeCloseTo(-1);
    const d = radarNoktasi(m, { lat: 37, lon: 37.1, mesafeKm: 10 }, 40);
    expect(d.x).toBeCloseTo(0.5);
    expect(radarNoktasi(m, { ...m, mesafeKm: 0 }, 40)).toEqual({ x: 0, y: 0 });
  });
});
