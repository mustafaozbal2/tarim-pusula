/**
 * Nuvia'nın uçuş yolu. Her parça "en az sarsıntı" eğrisiyle geçilir (Flash ve Hogan, 1985):
 * s(u) = 10u^3 - 15u^4 + 6u^5. Hız iki uçta sıfır, ortada en yüksektir: yavaş kalkar, hızlanır, yumuşak durur.
 */
export const GIRIS_SN = 1.5;
export const PARCA_SN = 1.9;
export const BEKLE_SN = 0.3;
export const CIKIS_SN = 1.15;
/** Hoparlör düğmesinden çıkarkenki ve oraya dönerkenki boy. */
export const KUCUK = 0.22;

export function yumusak(u: number): number {
  'worklet';
  const x = Math.min(1, Math.max(0, u));
  return x * x * x * (10 + x * (6 * x - 15));
}

export interface UcusAlani {
  /** Robotun sol üst köşesinin gezebileceği sınırlar. */
  solX: number;
  sagX: number;
  ustY: number;
  altY: number;
  /** Çıkış ve dönüş noktası (hoparlör düğmesi). */
  evX: number;
  evY: number;
}

/** i. durak: sağ sol sırayla, yükseklik değişerek (zikzak). */
function durak(i: number, a: UcusAlani): { x: number; y: number } {
  'worklet';
  const yan = [0.12, 0.92, 0.04, 0.78][i % 4]!;
  const boy = [0.35, 0.75, 1, 0.1][i % 4]!;
  return { x: a.solX + (a.sagX - a.solX) * yan, y: a.ustY + (a.altY - a.ustY) * boy };
}

/** t saniyedeki yer ve boy. */
export function ucusYeri(t: number, a: UcusAlani): { x: number; y: number; olcek: number } {
  'worklet';
  if (t < GIRIS_SN) {
    const s = yumusak(t / GIRIS_SN);
    const h = durak(0, a);
    return {
      x: a.evX + (h.x - a.evX) * s,
      y: a.evY + (h.y - a.evY) * s + 26 * Math.sin(Math.PI * s),
      olcek: KUCUK + (1 - KUCUK) * Math.min(1, s * 1.6),
    };
  }
  const gecen = t - GIRIS_SN;
  const i = Math.floor(gecen / (PARCA_SN + BEKLE_SN));
  const s = yumusak((gecen - i * (PARCA_SN + BEKLE_SN) - BEKLE_SN) / PARCA_SN);
  const b = durak(i, a);
  const h = durak(i + 1, a);
  return {
    x: b.x + (h.x - b.x) * s,
    // Yol düz değil: ortada yükselip alçalan küçük bir S; uçlarda sıfır ki duruşta sıçrama olmasın.
    y: b.y + (h.y - b.y) * s + 20 * Math.sin(2 * Math.PI * s) * Math.sin(Math.PI * s),
    olcek: 1,
  };
}

const ACIK = /[aeâ]/;
const YUVARLAK = /[oöuü]/;
const DAR = /[ıiî]/;
const KAPALI = /[bmp]/;

/** Okunan harfe göre ağız açıklığı (0-6): a/e geniş, o/u orta, ı/i dar; b/m/p ve boşlukta kapanır. */
export function agizAcikligi(metin: string, harf: number): number {
  const i = Math.floor(harf);
  const h = (metin[i] ?? '').toLocaleLowerCase('tr-TR');
  if (ACIK.test(h)) return 5.4;
  if (YUVARLAK.test(h)) return 4;
  if (DAR.test(h)) return 2.6;
  if (KAPALI.test(h) || !/\p{L}/u.test(h)) return 0.6;
  return 1.7;
}
