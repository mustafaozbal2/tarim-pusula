import { cepTelefonu, donumBasi } from '@tarim/schemas';
import type { FieldDto, KiralikDto, KiralikGirdiDto } from '../api/client';

/** Arazi Kiralama ekranının saf işlevleri (form, doğrulama, kart satırları). */

export const UZAKLIKLAR = [10, 25, 50, 100] as const;

export interface KiraForm {
  fieldId: string | null;
  ad: string;
  telefon: string;
  tur: 'kira' | 'ortakcilik';
  dekar: string;
  fiyat: string;
  pay: string;
  sureYil: string;
  sulu: boolean | null;
  urun: string;
  aciklama: string;
  adres: string;
  konum: { lat: number; lon: number; ad: string } | null;
  aktif: boolean;
}

export const bosKiraForm = (): KiraForm => ({
  fieldId: null,
  ad: '',
  telefon: '',
  tur: 'kira',
  dekar: '',
  fiyat: '',
  pay: '50',
  sureYil: '1',
  sulu: null,
  urun: '',
  aciklama: '',
  adres: '',
  konum: null,
  aktif: true,
});

/** Arazi seçilince dekar, yer ve adres araziden gelir; çiftçi sonra değiştirebilir. */
export function araziden(f: KiraForm, a: FieldDto): KiraForm {
  return {
    ...f,
    fieldId: a.id,
    dekar: a.areaDecare ? String(Math.round(a.areaDecare * 10) / 10).replace('.', ',') : f.dekar,
    konum: a.lat !== null && a.lon !== null ? { lat: a.lat, lon: a.lon, ad: a.name } : f.konum,
    adres: [a.village, a.district, a.province].filter(Boolean).join(', ') || f.adres,
  };
}

const sayi = (s: string): number | null => {
  const t = s.trim().replace(/\./g, '').replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n > 0 ? n : null;
};

export function kiraFormuGonder(
  f: KiraForm,
): { ok: true; govde: KiralikGirdiDto } | { ok: false; hata: string } {
  if (f.ad.trim().length < 2) return { ok: false, hata: 'Adını yaz.' };
  const telefon = cepTelefonu(f.telefon);
  if (!telefon) return { ok: false, hata: 'Cep telefonunu 05xx xxx xx xx biçiminde yaz.' };
  const dekar = sayi(f.dekar);
  if (!dekar) return { ok: false, hata: 'Arazinin kaç dekar olduğunu yaz.' };
  if (!f.konum) return { ok: false, hata: 'Arazini ya da telefonunun yerini seç.' };
  const fiyat = sayi(f.fiyat);
  if (f.tur === 'kira' && !fiyat) return { ok: false, hata: 'Yıllık kira bedelini TL olarak yaz.' };
  const pay = sayi(f.pay);
  if (f.tur === 'ortakcilik' && (!pay || pay >= 100 || !Number.isInteger(pay)))
    return { ok: false, hata: 'Ürünün yüzde kaçı senin olacak, 1 ile 99 arası yaz.' };
  const sure = sayi(f.sureYil) ?? 1;
  return {
    ok: true,
    govde: {
      fieldId: f.fieldId,
      ad: f.ad.trim(),
      telefon,
      tur: f.tur,
      dekar,
      fiyatTlYil: f.tur === 'kira' ? fiyat : null,
      sahipPay: f.tur === 'ortakcilik' ? pay : null,
      sureYil: Math.min(30, Math.max(1, Math.round(sure))),
      sulu: f.sulu,
      urun: f.urun.trim() || null,
      aciklama: f.aciklama.trim() || null,
      adres: f.adres.trim() || null,
      lat: f.konum.lat,
      lon: f.konum.lon,
      aktif: f.aktif,
    },
  };
}

export function ilaniForma(k: KiralikDto): KiraForm {
  return {
    fieldId: k.fieldId ?? null,
    ad: k.ad,
    telefon: k.telefon,
    tur: k.tur,
    dekar: String(k.dekar).replace('.', ','),
    fiyat: k.fiyatTlYil ? String(k.fiyatTlYil) : '',
    pay: k.sahipPay ? String(k.sahipPay) : '50',
    sureYil: String(k.sureYil),
    sulu: k.sulu,
    urun: k.urun ?? '',
    aciklama: k.aciklama ?? '',
    adres: k.adres ?? '',
    konum:
      k.lat !== undefined && k.lon !== undefined
        ? { lat: k.lat, lon: k.lon, ad: 'Kayıtlı yer' }
        : null,
    aktif: k.aktif,
  };
}

const tl = (n: number) => `${Math.round(n).toLocaleString('tr-TR')} TL`;

/** "Yıllık 50.000 TL · dekarı 2.000 TL" ya da "Ürünün %40'ı arazi sahibinin". */
export function bedelSatiri(
  k: Pick<KiralikDto, 'tur' | 'fiyatTlYil' | 'sahipPay' | 'dekar'>,
): string {
  if (k.tur === 'kira' && k.fiyatTlYil)
    return `Yıllık ${tl(k.fiyatTlYil)} · dekarı ${tl(donumBasi(k.fiyatTlYil, k.dekar))}`;
  return `Ortakçılık · ürünün %${k.sahipPay ?? '-'} payı arazi sahibine`;
}

export function ozellikSatiri(k: Pick<KiralikDto, 'sureYil' | 'sulu' | 'urun'>): string {
  return [
    `${k.sureYil} yıllık`,
    k.sulu === true ? 'Sulu' : k.sulu === false ? 'Kuru' : null,
    k.urun ? `Son ürün: ${k.urun}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function yerSatiri(k: Pick<KiralikDto, 'yer' | 'mesafeKm'>): string {
  const km =
    k.mesafeKm === null
      ? null
      : k.mesafeKm < 1
        ? '1 km içinde'
        : `${k.mesafeKm.toLocaleString('tr-TR')} km`;
  return [k.yer, km].filter(Boolean).join(' · ') || '-';
}
