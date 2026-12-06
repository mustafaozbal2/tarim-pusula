import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { haversineKm, parseCsv } from '@tarim/agro-core';

export interface Place {
  province: string;
  district: string;
  name: string;
  lat: number;
  lon: number;
}

export const DEFAULT_DATA_DIR =
  process.env['DATA_DIR'] ?? join(dirname(fileURLToPath(import.meta.url)), '../../../data');

/** Türkçe harflere duyarsız karşılaştırma anahtarı ("Şanlıurfa" ~ "sanliurfa", "I" ~ "ı"). */
export function foldTr(s: string): string {
  return s
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .trim();
}

/** il > ilçe > yerleşim tablosu (data/yerlesim.csv, kaynak: GeoNames CC BY 4.0). */
export class Places {
  private readonly rows: Place[];
  constructor(csv: string) {
    const [, ...body] = parseCsv(csv);
    this.rows = body.map((r) => ({
      province: r[0]!,
      district: r[1]!,
      name: r[2]!,
      lat: Number(r[3]),
      lon: Number(r[4]),
    }));
  }

  static load(dataDir = DEFAULT_DATA_DIR): Places {
    return new Places(readFileSync(join(dataDir, 'yerlesim.csv'), 'utf8'));
  }

  get size(): number {
    return this.rows.length;
  }

  provinces(): string[] {
    return [...new Set(this.rows.map((r) => r.province))];
  }

  districts(province: string): string[] {
    const p = foldTr(province);
    return [...new Set(this.rows.filter((r) => foldTr(r.province) === p).map((r) => r.district))];
  }

  villages(province: string, district: string, query?: string): Place[] {
    const p = foldTr(province);
    const d = foldTr(district);
    const q = query ? foldTr(query) : '';
    return this.rows.filter(
      (r) =>
        foldTr(r.province) === p &&
        foldTr(r.district) === d &&
        (q === '' || foldTr(r.name).includes(q)),
    );
  }

  private merkezler?: Map<string, { province: string; district: string; lat: number; lon: number }>;

  /** İlçe merkezi: ilçedeki yerleşimlerin enlem/boylam ortalaması (anahtar: "il|ilçe", foldTr). */
  private ilceMerkezleri() {
    if (this.merkezler) return this.merkezler;
    const top = new Map<
      string,
      { province: string; district: string; lat: number; lon: number; n: number }
    >();
    for (const r of this.rows) {
      if (!Number.isFinite(r.lat) || !Number.isFinite(r.lon)) continue;
      const k = `${foldTr(r.province)}|${foldTr(r.district)}`;
      const t = top.get(k) ?? { province: r.province, district: r.district, lat: 0, lon: 0, n: 0 };
      t.lat += r.lat;
      t.lon += r.lon;
      t.n++;
      top.set(k, t);
    }
    this.merkezler = new Map(
      [...top].map(([k, t]) => [
        k,
        { province: t.province, district: t.district, lat: t.lat / t.n, lon: t.lon / t.n },
      ]),
    );
    return this.merkezler;
  }

  /**
   * Komşu ilçeler: merkezi verilen ilçenin merkezine `km` içinde olan öteki ilçeler (il sınırını aşabilir).
   * Gerçek sınır komşuluğu değil, merkezler arası uzaklıktır; yakın sıradan döner.
   */
  komsuIlceler(
    province: string,
    district: string,
    km = 60,
  ): { province: string; district: string; km: number }[] {
    const m = this.ilceMerkezleri();
    const ben = m.get(`${foldTr(province)}|${foldTr(district)}`);
    if (!ben) return [];
    const out: { province: string; district: string; km: number }[] = [];
    for (const [k, c] of m) {
      if (k === `${foldTr(province)}|${foldTr(district)}`) continue;
      const d = haversineKm(ben.lat, ben.lon, c.lat, c.lon);
      if (d <= km) out.push({ province: c.province, district: c.district, km: Math.round(d) });
    }
    return out.sort((a, b) => a.km - b.km);
  }

  /**
   * Noktaya en yakın yerleşim (il/ilçe/köy tahmini). `maxKm` içinde yerleşim yoksa undefined.
   * Sınıra yakın noktalarda komşu ili verebilir; çağıran bunu "tahmin" saymalıdır.
   */
  nearest(lat: number, lon: number, maxKm = 40): Place | undefined {
    let best: Place | undefined;
    let bestKm = Infinity;
    for (const r of this.rows) {
      if (Math.abs(r.lat - lat) > 1) continue;
      const km = haversineKm(lat, lon, r.lat, r.lon);
      if (km < bestKm) {
        bestKm = km;
        best = r;
      }
    }
    return bestKm <= maxKm ? best : undefined;
  }
}
