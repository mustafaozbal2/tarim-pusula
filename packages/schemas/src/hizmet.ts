import { z } from 'zod';

/**
 * "Arazime Bakan": hizmet veren çiftçinin yapabildiği işler ve ekipmanı. Anahtarlar sunucu ve
 * uygulamada aynıdır; ad ekranda gösterilir.
 */
export const HIZMET_ISLERI = {
  surme: 'Çift sürme',
  ekim: 'Ekim',
  capalama: 'Çapalama, ot temizliği',
  ilaclama: 'İlaçlama',
  gubreleme: 'Gübreleme',
  sulama: 'Sulama',
  budama: 'Budama',
  'bahce-bakimi': 'Bahçe bakımı',
  hasat: 'Hasat',
  nakliye: 'Nakliye, taşıma',
} as const;
export type HizmetIsi = keyof typeof HIZMET_ISLERI;

export const HIZMET_ALETLERI = {
  pulluk: 'Pulluk',
  kultivator: 'Kültivatör',
  diskaro: 'Diskaro',
  tirmik: 'Tırmık',
  rotovator: 'Rotovatör (çapa makinesi)',
  mibzer: 'Mibzer (ekim makinesi)',
  'ilaclama-makinesi': 'İlaçlama makinesi (pülverizatör)',
  atomizor: 'Atomizör',
  'gubre-serpme': 'Gübre serpme',
  romork: 'Römork',
  'su-tankeri': 'Su tankeri',
  balya: 'Balya makinesi',
  bicerdover: 'Biçerdöver',
  'hasat-makinesi': 'Hasat / silkeleme makinesi',
} as const;
export type HizmetAleti = keyof typeof HIZMET_ALETLERI;

const isAnahtarlari = Object.keys(HIZMET_ISLERI) as [HizmetIsi, ...HizmetIsi[]];
const aletAnahtarlari = Object.keys(HIZMET_ALETLERI) as [HizmetAleti, ...HizmetAleti[]];

/** Türkiye cep telefonu: 05xx..., 5xx..., +905xx... → +905XXXXXXXXX; değilse null. */
export function cepTelefonu(s: string): string | null {
  const d = s.replace(/[\s\-().]/g, '');
  const m = /^(?:\+?90|0)?(5\d{9})$/.exec(d);
  return m ? `+90${m[1]}` : null;
}

const metin = (en: number) =>
  z
    .string()
    .trim()
    .max(en)
    .transform((s) => (s === '' ? null : s))
    .nullish();

export const hizmetKartiSema = z.object({
  ad: z.string().trim().min(2, 'Adını yaz').max(60),
  telefon: z.string().transform((s, ctx) => {
    const t = cepTelefonu(s);
    if (!t)
      ctx.addIssue({ code: 'custom', message: 'Cep telefonunu 05xx xxx xx xx biçiminde yaz' });
    return t ?? '';
  }),
  isler: z.array(z.enum(isAnahtarlari)).min(1, 'En az bir iş seç').max(12),
  ekipman: z.object({
    traktorMarka: metin(40),
    traktorModel: metin(40),
    beygir: z.number().int().min(10).max(600).nullish(),
    aletler: z.array(z.enum(aletAnahtarlari)).max(20).default([]),
  }),
  aciklama: metin(300),
  lat: z.number().min(35).max(43),
  lon: z.number().min(25).max(45),
  yaricapKm: z.number().int().min(1).max(50),
  aktif: z.boolean().default(true),
});
export type HizmetKartiGirdi = z.input<typeof hizmetKartiSema>;

export const hizmetPuanSema = z.object({
  puan: z.number().int().min(1).max(5),
  yorum: metin(300),
});
