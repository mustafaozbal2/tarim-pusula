import { z } from 'zod';
import { cepTelefonu } from './hizmet';

/**
 * Arazi Kiralama (G44): arazi sahibi arazisini kiraya (yıllık TL) ya da ortakçılığa (ürün payı) açar.
 * Ortakçılık: arazi sahibi toprağı verir, işleyen emeğini koyar, ürün yüzdeyle bölüşülür.
 */
export const KIRALAMA_TURLERI = {
  kira: 'Kiralık (yıllık bedel)',
  ortakcilik: 'Ortakçılık (ürün paylaşımı)',
} as const;
export type KiralamaTuru = keyof typeof KIRALAMA_TURLERI;

const metin = (en: number) =>
  z
    .string()
    .trim()
    .max(en)
    .transform((s) => (s === '' ? null : s))
    .nullish();

export const kiralikSema = z
  .object({
    fieldId: z.string().uuid().nullish(),
    ad: z.string().trim().min(2, 'Adınızı yazın').max(60),
    telefon: z.string().transform((s, ctx) => {
      const t = cepTelefonu(s);
      if (!t)
        ctx.addIssue({ code: 'custom', message: 'Cep telefonunu 05xx xxx xx xx biçiminde yaz' });
      return t ?? '';
    }),
    tur: z.enum(['kira', 'ortakcilik']),
    dekar: z.number().positive('Dekarı yaz').max(100_000),
    fiyatTlYil: z.number().positive().max(999_999_999).nullish(),
    sahipPay: z.number().int().min(1).max(99).nullish(),
    sureYil: z.number().int().min(1).max(30).default(1),
    sulu: z.boolean().nullish(),
    urun: metin(60),
    aciklama: metin(500),
    adres: metin(160),
    lat: z.number().min(35).max(43),
    lon: z.number().min(25).max(45),
    aktif: z.boolean().default(true),
  })
  .refine((k) => k.tur !== 'kira' || !!k.fiyatTlYil, {
    message: 'Yıllık kira bedelini yaz',
    path: ['fiyatTlYil'],
  })
  .refine((k) => k.tur !== 'ortakcilik' || !!k.sahipPay, {
    message: 'Ürünün yüzde kaçı sizin olacak, yaz',
    path: ['sahipPay'],
  });
export type KiralikGirdi = z.input<typeof kiralikSema>;

/** Dönüm başı yıllık kira (TL), karşılaştırma için; 1 dönüm = 1 dekar. */
export function donumBasi(fiyatTlYil: number, dekar: number): number {
  return Math.round(fiyatTlYil / dekar);
}
