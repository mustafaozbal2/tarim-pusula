/**
 * IoT nem sensöründen sulama önerisi (FAO-56, Allen vd. 1998, Bölüm 8):
 *   TAW = 1000 (θFC − θWP) Zr          (denk. 82, mm)
 *   RAW = p · TAW                       (denk. 83, mm)
 *   Dr  = 1000 (θFC − θ) Zr, Dr ≥ 0      (kök bölgesi eksik suyu; denk. 87'nin ölçülen nemle karşılığı)
 * Dr ≥ RAW ise bitki su stresine girer (Ks < 1, denk. 84): sulama önerilir, net su = Dr (tarla kapasitesine
 * çıkarmak için). 1 mm su 1 dekarda 1 m³'tür. θ ≤ θWP ise solma noktasındadır: acil.
 * Ölçüm 6 saatten eskiyse öneri üretilmez.
 */
export const NEM_AZAMI_YAS_SAAT = 6;

export interface NemSulamaGirdi {
  /** Ölçülen hacimsel nem (m³/m³). */
  theta: number;
  thetaFc: number;
  thetaWp: number;
  /** Etkin kök derinliği (m). */
  rootDepthM: number;
  /** Stres öncesi tüketilebilir oran (FAO-56 Tablo 22). */
  p: number;
  /** Ölçümün yaşı (saat). */
  olcumYasSaat: number;
  alanDekar?: number | null;
}

export type NemSulamaSonuc =
  | { durum: 'veri-eski' | 'gecersiz' }
  | {
      durum: 'gerek-yok' | 'sulayin';
      tawMm: number;
      rawMm: number;
      drMm: number;
      /** gerek-yok: stres eşiğine kalan mm; sulayın: 0. */
      kalanMm: number;
      /** Önerilen net su (mm); gerek-yok ise 0. */
      netMm: number;
      /** Alan biliniyorsa net su hacmi (m³). */
      hacimM3: number | null;
      acil: boolean;
    };

const yuvarla = (x: number) => Math.round(x * 10) / 10;

export function nemdenSulama(g: NemSulamaGirdi): NemSulamaSonuc {
  const sayi = [g.theta, g.thetaFc, g.thetaWp, g.rootDepthM, g.p, g.olcumYasSaat];
  if (!sayi.every(Number.isFinite) || g.thetaFc <= g.thetaWp || g.rootDepthM <= 0) {
    return { durum: 'gecersiz' };
  }
  if (!(g.p > 0 && g.p < 1) || g.theta < 0 || g.theta > 1) return { durum: 'gecersiz' };
  if (g.olcumYasSaat < 0 || g.olcumYasSaat > NEM_AZAMI_YAS_SAAT) return { durum: 'veri-eski' };
  const taw = 1000 * (g.thetaFc - g.thetaWp) * g.rootDepthM;
  const raw = g.p * taw;
  const dr = Math.max(0, 1000 * (g.thetaFc - g.theta) * g.rootDepthM);
  const sula = dr >= raw - 1e-9; // kayan nokta: 0,3 − 0,225 = 0,07499...
  const net = sula ? dr : 0;
  return {
    durum: sula ? 'sulayin' : 'gerek-yok',
    tawMm: yuvarla(taw),
    rawMm: yuvarla(raw),
    drMm: yuvarla(dr),
    kalanMm: sula ? 0 : yuvarla(raw - dr),
    netMm: yuvarla(net),
    hacimM3: g.alanDekar && g.alanDekar > 0 ? Math.round(net * g.alanDekar) : null,
    acil: g.theta <= g.thetaWp,
  };
}
