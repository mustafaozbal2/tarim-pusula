import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { haversineKm, parseCsv } from '@tarim/agro-core';
import { DEFAULT_DATA_DIR } from '../places';

export interface Yer {
  id: string;
  ad: string;
  lat: number;
  lon: number;
  il: string;
  ilce: string;
  telefon: string | null;
  adres: string | null;
}
export interface Istasyon extends Yer {
  marka: string | null;
}
export type Satis = 'ilac' | 'gubre' | 'tohum';
export interface Bayi extends Yer {
  /** Adından belli olan satış kalemleri; boşsa ne sattığı bilinmiyor. */
  satis: Satis[];
}
export interface Kunye {
  kaynak: string;
  lisans: string;
  tarih: string;
}

function oku(dataDir: string, dosya: string): Record<string, string>[] {
  const [baslik, ...govde] = parseCsv(readFileSync(join(dataDir, dosya), 'utf8'));
  return govde.map((r) => Object.fromEntries(baslik!.map((h, i) => [h, r[i] ?? ''])));
}
const yer = (r: Record<string, string>): Yer => ({
  id: r['id']!,
  ad: r['ad']!,
  lat: Number(r['lat']),
  lon: Number(r['lon']),
  il: r['il']!,
  ilce: r['ilce']!,
  telefon: r['telefon'] || null,
  adres: r['adres'] || null,
});

/** Akaryakıt istasyonları ve tarım bayileri (OpenStreetMap + Overture Maps; scripts/bayi_verisi.py üretir). */
export class YakinYerler {
  constructor(
    readonly istasyonlar: Istasyon[],
    readonly bayiler: Bayi[],
    readonly kunye: Kunye,
  ) {}

  static load(dataDir = DEFAULT_DATA_DIR): YakinYerler {
    return new YakinYerler(
      oku(dataDir, 'akaryakit_istasyonlari.csv').map((r) => ({
        ...yer(r),
        marka: r['marka'] || null,
      })),
      oku(dataDir, 'tarim_bayileri.csv').map((r) => ({
        ...yer(r),
        satis: r['satis']!.split(' ').filter((s): s is Satis => /^(ilac|gubre|tohum)$/.test(s)),
      })),
      JSON.parse(readFileSync(join(dataDir, 'bayi_kunye.json'), 'utf8')) as Kunye,
    );
  }
}

/** Konuma en yakın kayıtlar; uzaklık kuş uçuşu, 1 ondalık km. */
export function enYakin<T extends { lat: number; lon: number }>(
  liste: T[],
  lat: number,
  lon: number,
  azamiKm: number,
  enCok: number,
): (T & { mesafeKm: number })[] {
  // Önce enlem farkıyla ele: 13 bin kaydın çoğu için trigonometri hesaplanmaz (1 derece enlem ~111 km).
  const derece = azamiKm / 110;
  return liste
    .filter((y) => Math.abs(y.lat - lat) <= derece)
    .map((y) => ({ ...y, mesafeKm: haversineKm(lat, lon, y.lat, y.lon) }))
    .filter((y) => y.mesafeKm <= azamiKm)
    .sort((a, b) => a.mesafeKm - b.mesafeKm)
    .slice(0, enCok)
    .map((y) => ({ ...y, mesafeKm: Math.round(y.mesafeKm * 10) / 10 }));
}
