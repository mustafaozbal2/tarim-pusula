import { cepTelefonu, HIZMET_ALETLERI, HIZMET_ISLERI } from '@tarim/schemas';
import type { HizmetEkipmanDto, HizmetKartDto, HizmetKartGirdiDto } from '../api/client';

export const IS_ADI = HIZMET_ISLERI as Record<string, string>;
export const ALET_ADI = HIZMET_ALETLERI as Record<string, string>;
export const YARICAPLAR = [5, 10, 15, 25, 50] as const;

/** "New Holland TD75 · 75 beygir · Pulluk, Römork" (boş parça yazılmaz). */
export function ekipmanSatiri(e: HizmetEkipmanDto): string {
  const traktor = [e.traktorMarka, e.traktorModel].filter(Boolean).join(' ');
  const parca = [
    traktor ? `${traktor} traktör` : null,
    e.beygir ? `${e.beygir} beygir` : null,
    (e.aletler ?? []).map((a) => ALET_ADI[a] ?? a).join(', ') || null,
  ].filter(Boolean);
  return parca.join(' · ');
}

export const islerSatiri = (isler: string[]) => isler.map((i) => IS_ADI[i] ?? i).join(', ');

/** "4,3 (12 puan)" ya da "Henüz puan yok". */
export function puanYazisi(p: { ortalama: number | null; sayi: number }): string {
  if (p.ortalama === null || p.sayi === 0) return 'Henüz puan yok';
  return `${p.ortalama.toLocaleString('tr-TR', { minimumFractionDigits: 1 })} (${p.sayi} puan)`;
}

/** "Burç, Şehitkamil · 3,2 km" */
export function yerSatiri(yer: string | null, km: number): string {
  const m = `${km.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} km`;
  return yer ? `${yer} · ${m}` : m;
}

/** "+905321112233" → "0532 111 22 33" (ekranda okunur). */
export function telefonGoster(t: string): string {
  const m = /^\+90(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(t);
  return m ? `0${m[1]} ${m[2]} ${m[3]} ${m[4]}` : t;
}

export interface FormDurumu {
  ad: string;
  telefon: string;
  isler: string[];
  traktorMarka: string;
  traktorModel: string;
  beygir: string;
  aletler: string[];
  aciklama: string;
  yaricapKm: number;
  konum: { lat: number; lon: number; ad: string } | null;
  aktif: boolean;
}

export const bosForm = (): FormDurumu => ({
  ad: '',
  telefon: '',
  isler: [],
  traktorMarka: '',
  traktorModel: '',
  beygir: '',
  aletler: [],
  aciklama: '',
  yaricapKm: 15,
  konum: null,
  aktif: true,
});

export function kartiForma(k: HizmetKartDto): FormDurumu {
  return {
    ad: k.ad,
    telefon: telefonGoster(k.telefon),
    isler: k.isler,
    traktorMarka: k.ekipman.traktorMarka ?? '',
    traktorModel: k.ekipman.traktorModel ?? '',
    beygir: k.ekipman.beygir ? String(k.ekipman.beygir) : '',
    aletler: k.ekipman.aletler ?? [],
    aciklama: k.aciklama ?? '',
    yaricapKm: k.yaricapKm,
    konum: {
      lat: k.lat,
      lon: k.lon,
      ad: [k.koy, k.ilce, k.il].filter(Boolean).join(', ') || 'Kayıtlı konum',
    },
    aktif: k.aktif,
  };
}

/** Form → sunucu gövdesi; eksik ya da yanlışsa çiftçi dilinde ilk hata. */
export function formuGonder(
  f: FormDurumu,
): { ok: true; govde: HizmetKartGirdiDto } | { ok: false; hata: string } {
  if (f.ad.trim().length < 2) return { ok: false, hata: 'Adını yaz.' };
  const tel = cepTelefonu(f.telefon);
  if (!tel) return { ok: false, hata: 'Cep telefonunu 05xx xxx xx xx biçiminde yaz.' };
  if (f.isler.length === 0) return { ok: false, hata: 'Yapabildiğin en az bir işi seç.' };
  if (!f.konum)
    return { ok: false, hata: 'Hizmet verdiğin yeri seç: telefonun konumu ya da bir arazin.' };
  const b = f.beygir.trim() ? Number(f.beygir.trim()) : null;
  if (b !== null && (!Number.isInteger(b) || b < 10 || b > 600))
    return { ok: false, hata: 'Beygir gücünü 10 ile 600 arasında bir sayı olarak yaz.' };
  const bos = (s: string) => (s.trim() ? s.trim() : null);
  return {
    ok: true,
    govde: {
      ad: f.ad.trim(),
      telefon: tel,
      isler: f.isler,
      ekipman: {
        traktorMarka: bos(f.traktorMarka),
        traktorModel: bos(f.traktorModel),
        beygir: b,
        aletler: f.aletler,
      },
      aciklama: bos(f.aciklama),
      lat: f.konum.lat,
      lon: f.konum.lon,
      yaricapKm: f.yaricapKm,
      aktif: f.aktif,
    },
  };
}

/** Listede seç/bırak. */
export const degistir = (l: string[], x: string) =>
  l.includes(x) ? l.filter((y) => y !== x) : [...l, x];
