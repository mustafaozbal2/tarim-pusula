/**
 * Üretim planlaması (G38): ürün başına resmî üretim değişimi (Bakanlık/TÜİK Bitkisel Üretim İstatistikleri,
 * nihai) ve kendine yeterlilik derecesi (TÜİK Bitkisel Ürün Denge Tabloları) birlikte okunur.
 *
 * Dil bilgi dilidir, komut değildir: "bu üründe ülke açığı var ve üretim düştü" denir, "bunu ek" denmez.
 * Tarla bazında karar için Ne Eksem? (havza, uygunluk, kota) kullanılır. Uydu tahmini burada kullanılmaz;
 * alan ve üretim yalnız resmî istatistikten gelir (docs/arastirma/URETIM_PLANLAMA_VERI.md).
 */

export type PlanSinyali = 'acik-buyuyor' | 'acik' | 'dengede' | 'fazla' | 'bilinmiyor';

/** Eşikler (KARARLAR G38). Yeterlilik %: Arz/Talep·100. */
export const PLAN_ESIK = {
  /** Bunun altı "açık". */
  acik: 95,
  /** Bunun üstü "fazla". */
  fazla: 110,
  /** Yıllık üretim bu kadar düştüyse açık "büyüyor" sayılır (%). */
  sertDusus: -5,
} as const;

export interface PlanGirdisi {
  /** Kendine yeterlilik derecesi (%); bilinmiyorsa null. */
  yeterlilikPct: number | null;
  /** Son iki yılın üretim değişimi (%); bilinmiyorsa null. */
  degisimPct: number | null;
}

export interface PlanDegerlendirme {
  sinyal: PlanSinyali;
  /** Çiftçi dilinde tek cümle. */
  aciklama: string;
  /** Sıralama puanı: büyük = arz açığı daha belirgin. */
  puan: number;
}

const yuzde = (x: number) =>
  `%${Math.abs(x).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`;

export function planDegerlendir(g: PlanGirdisi): PlanDegerlendirme {
  const y = g.yeterlilikPct;
  const d = g.degisimPct;
  const uretim =
    d === null
      ? ''
      : d === 0
        ? ' Üretim geçen yılla aynı.'
        : ` Üretim geçen yıla göre ${yuzde(d)} ${d > 0 ? 'arttı' : 'düştü'}.`;
  if (y === null || !Number.isFinite(y)) {
    return {
      sinyal: 'bilinmiyor',
      aciklama: `Bu ürün için resmî yeterlilik verisi yok.${uretim}`.trim(),
      puan: d !== null && d < 0 ? -d / 10 : 0,
    };
  }
  const acikPay = Math.max(0, 100 - y);
  if (y < PLAN_ESIK.acik) {
    const buyuyor = d !== null && d <= PLAN_ESIK.sertDusus;
    return {
      sinyal: buyuyor ? 'acik-buyuyor' : 'acik',
      aciklama: `Türkiye bu ürüne olan ihtiyacının yalnız ${yuzde(y)} kadarını kendisi üretiyor; kalanı ithal ediliyor.${uretim}`,
      puan: acikPay + (buyuyor ? -d! : 0),
    };
  }
  if (y > PLAN_ESIK.fazla) {
    return {
      sinyal: 'fazla',
      aciklama: `Türkiye bu üründe ihtiyacından fazla üretiyor (yeterlilik ${yuzde(y)}); fazlası ihraç ediliyor ya da fiyat baskısı yaratabiliyor.${uretim}`,
      puan: -(y - 100),
    };
  }
  return {
    sinyal: 'dengede',
    aciklama: `Üretim ile tüketim aşağı yukarı dengede (yeterlilik ${yuzde(y)}).${uretim}`,
    puan: d !== null && d < 0 ? -d / 5 : 0,
  };
}

/** Sinyal sırası (ekranda önce açıklar). */
export const SINYAL_SIRASI: Record<PlanSinyali, number> = {
  'acik-buyuyor': 0,
  acik: 1,
  dengede: 2,
  bilinmiyor: 3,
  fazla: 4,
};
