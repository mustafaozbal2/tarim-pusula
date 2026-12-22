import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseCsv, type ReviewStatus } from '@tarim/agro-core';
import { DEFAULT_DATA_DIR, foldTr } from '../places';

/**
 * "Ne Eksem?" veri katmanı: üç CSV (data/). Her satır kaynak ve tarih taşır (kural 6).
 *  - denge_tuik.csv: TÜİK bitkisel ürün denge tabloları, yeterlilik derecesi (%).
 *  - havza_urun_deseni.csv: 8859 sayılı Cumhurbaşkanı Kararı (RG 29.08.2024) ilçe ürün deseni (OCR, taslak).
 *  - ilce_takma_adlar.csv: OCR ile bozulan ve ikinci adlı ilçeler için takma ad → doğru ad (eşleşme anahtarı canon()).
 *  - bahce_kisit.csv: yeni bahçe tesisi kısıtı (yeterlilik ≥ %150 kuralı; ikincil kaynak, taslak).
 */
export interface BalanceRow {
  cropId: string;
  tuikName: string;
  yeterlilikPct: number;
  period: string;
  source: string;
  date: string;
  note: string;
}
export interface PlanRow {
  province: string;
  district: string;
  crops: string[];
  source: string;
  date: string;
  note: string;
}
export interface RestrictionRow {
  cropId: string;
  name: string;
  rule: string;
  source: string;
  date: string;
  reviewStatus: ReviewStatus;
  note: string;
}

/** Merkez ilçenin ortak anahtarı: "Merkez", "Merk", il adı, "<il> Merkez" aynı yere eşlenir. */
const MERKEZ = '#merkez';

export class NeEksemData {
  /** "il|takma ad" (katlanmış) → doğru ad. data/ilce_takma_adlar.csv (OCR bozuklukları, eski/ikinci adlar). */
  private readonly alias = new Map<string, string>();
  readonly balance: Map<string, BalanceRow>;
  readonly plan: PlanRow[];
  readonly restrictions: Map<string, RestrictionRow>;

  constructor(balanceCsv: string, planCsv: string, restrictionCsv: string, aliasCsv = '') {
    const [, ...al] = parseCsv(aliasCsv || 'il,takma_ad,dogru_ad,not');
    for (const r of al) {
      if (r[0] && r[1] && r[2]) this.alias.set(`${foldTr(r[0])}|${foldTr(r[1])}`, r[2]);
    }
    const [, ...b] = parseCsv(balanceCsv);
    this.balance = new Map(
      b
        .filter((r) => r[0])
        .map((r) => [
          r[0]!,
          {
            cropId: r[0]!,
            tuikName: r[1] ?? '',
            yeterlilikPct: Number(r[2]),
            period: r[3] ?? '',
            source: r[4] ?? '',
            date: r[5] ?? '',
            note: r[6] ?? '',
          },
        ]),
    );
    const [, ...p] = parseCsv(planCsv);
    // Aynı ilçeye düşen satırlar (tablo OCR'ında ürün listesi iki satıra bölünmüş) birleştirilir.
    const merged = new Map<string, PlanRow>();
    for (const r of p.filter((x) => x[0])) {
      const province = r[0]!;
      const raw = r[1] ?? '';
      const key = `${foldTr(province)}|${this.canon(province, raw)}`;
      const crops = (r[2] ?? '').split('|').filter(Boolean);
      const old = merged.get(key);
      if (old) {
        old.crops = [...new Set([...old.crops, ...crops])].sort();
        if (this.canon(province, raw) !== MERKEZ && foldTr(raw) === this.canon(province, raw)) {
          old.district = raw;
        }
        continue;
      }
      const dogru = this.alias.get(`${foldTr(province)}|${foldTr(raw)}`);
      merged.set(key, {
        province,
        district: this.canon(province, raw) === MERKEZ ? 'Merkez' : (dogru ?? raw),
        crops,
        source: r[3] ?? '',
        date: r[4] ?? '',
        note: r[5] ?? '',
      });
    }
    // Ürünü okunamayan satır "desen yok" demektir; il geneline düşmek yanlış bir ilçe deseninden iyidir.
    this.plan = [...merged.values()].filter((r) => r.crops.length > 0);
    const [, ...k] = parseCsv(restrictionCsv);
    this.restrictions = new Map(
      k
        .filter((r) => r[0])
        .map((r) => [
          r[0]!,
          {
            cropId: r[0]!,
            name: r[1] ?? '',
            rule: r[2] ?? '',
            source: r[3] ?? '',
            date: r[4] ?? '',
            reviewStatus: (r[5] as ReviewStatus) ?? 'taslak-uzman-onayi-bekliyor',
            note: r[6] ?? '',
          },
        ]),
    );
  }

  /** Ad → eşleşme anahtarı: takma ad tablosu, sonra merkez biçimleri, sonra katlanmış ad. */
  canon(province: string, district: string): string {
    const p = foldTr(province);
    const f = foldTr(district);
    const dogru = this.alias.get(`${p}|${f}`);
    const g = dogru ? foldTr(dogru) : f;
    return g === 'merkez' || g === 'merk' || g === p || g === `${p} merkez` || g === 'merkez ilce'
      ? MERKEZ
      : g;
  }

  static load(dataDir = DEFAULT_DATA_DIR): NeEksemData {
    const rd = (f: string) => readFileSync(join(dataDir, f), 'utf8');
    return new NeEksemData(
      rd('denge_tuik.csv'),
      rd('havza_urun_deseni.csv'),
      rd('bahce_kisit.csv'),
      rd('ilce_takma_adlar.csv'),
    );
  }

  /** İlçenin resmî ürün deseni (yoksa null) ve il genelinde geçen ürünlerin birleşimi. */
  planFor(
    province: string | null,
    district: string | null,
  ): { district: PlanRow | null; provinceCrops: Set<string>; provinceRows: number } {
    const p = province ? foldTr(province) : '';
    const rows = p ? this.plan.filter((r) => foldTr(r.province) === p) : [];
    const d = district && province ? this.canon(province, district) : '';
    const row = d ? (rows.find((r) => this.canon(r.province, r.district) === d) ?? null) : null;
    return {
      district: row,
      provinceCrops: new Set(rows.flatMap((r) => r.crops)),
      provinceRows: rows.length,
    };
  }
}
