/** Pusula Pazar saf kuralları (veritabanısız, birim testli). */
import { foldTr } from '../places';

/**
 * Yer adı ve arama karşılaştırması: Türkçe harfler ve büyük/küçük ayrımı veritabanının diline bırakılmadan
 * tek biçime iner ("Isparta", "ısparta", "ISPARTA" aynı). JS karşılığı `foldTr`; ikisi aynı sonucu verir.
 */
export const katla = (x: string) => `lower(translate(${x}, 'IİıÇçĞğÖöŞşÜü', 'iiiccggoossuu'))`;

export interface TalepSatiri {
  id: string;
  cropId: string;
  district: string | null;
  createdAt: string | Date;
}

/**
 * Çiftçinin bölge akışı sırası: önce kendi yetiştirdiği ürün, sonra aynı ilçe, sonra en yeni.
 * `ben.ilceler` foldTr ile katlanmış adlardır. Her satıra `benimUrunum` ve `ayniIlce` bayrakları eklenir (ekranda rozet olarak gösterilir).
 */
export function siralaTalepler<T extends TalepSatiri>(
  satirlar: T[],
  ben: { urunler: Set<string>; ilceler: Set<string> },
): (T & { benimUrunum: boolean; ayniIlce: boolean })[] {
  return satirlar
    .map((s) => ({
      ...s,
      benimUrunum: ben.urunler.has(s.cropId),
      ayniIlce: !!s.district && ben.ilceler.has(foldTr(s.district)),
    }))
    .sort(
      (a, b) =>
        Number(b.benimUrunum) - Number(a.benimUrunum) ||
        Number(b.ayniIlce) - Number(a.ayniIlce) ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
}

export interface Teklif {
  id: number;
  gonderenId: string;
  fiyat: number;
  miktar: number | null;
}

/**
 * Kabul kuralı: yalnız karşı tarafın teklifi, yalnız o tarafın EN SON teklifi (eski teklif sonradan
 * kabul edilip pazarlık atlanmasın) ve sohbette daha önce anlaşma yoksa.
 */
export function teklifKabulEdilebilir(
  teklifler: Teklif[],
  mesajId: number,
  benId: string,
  anlasmaVar: boolean,
): { ok: true; teklif: Teklif } | { ok: false; neden: string } {
  if (anlasmaVar) return { ok: false, neden: 'Bu sohbette zaten anlaşma yapıldı' };
  const t = teklifler.find((x) => x.id === mesajId);
  if (!t) return { ok: false, neden: 'Teklif bulunamadı' };
  if (t.gonderenId === benId) return { ok: false, neden: 'Kendi teklifinizi kabul edemezsiniz' };
  const sonKarsi = teklifler.filter((x) => x.gonderenId === t.gonderenId).at(-1);
  if (sonKarsi?.id !== t.id) return { ok: false, neden: 'Yalnız en son teklif kabul edilebilir' };
  return { ok: true, teklif: t };
}

/** Telefon numarasına benzeyen yazı (7 ve daha çok rakam, araya boşluk/tire girebilir). */
export const TELEFON_GIBI = /(\d[\s\-().]*){7,}/;

const IMZA: Record<string, (b: Buffer) => boolean> = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  'image/webp': (b) =>
    b.subarray(0, 4).toString('latin1') === 'RIFF' &&
    b.subarray(8, 12).toString('latin1') === 'WEBP',
};

/** En çok 600 KB. */
export const FOTO_AZAMI = 600 * 1024;

/**
 * İlan fotoğrafı: base64 çözülür, boyut ve dosya imzası (bildirilen türle aynı mı) denetlenir.
 * Geçersizse neden döner; dosya içeriğine güvenilmez, yalnız bildirilen türle sunulur.
 */
export function fotoCoz(
  mime: string,
  veri: string,
): { ok: true; buf: Buffer } | { ok: false; neden: string } {
  const temiz = veri.replace(/^data:[^,]*,/, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(temiz)) return { ok: false, neden: 'Fotoğraf okunamadı' };
  const buf = Buffer.from(temiz, 'base64');
  if (buf.length < 100) return { ok: false, neden: 'Fotoğraf okunamadı' };
  if (buf.length > FOTO_AZAMI) return { ok: false, neden: 'Fotoğraf en çok 600 KB olabilir' };
  const imza = IMZA[mime];
  if (!imza || !imza(buf)) return { ok: false, neden: 'Yalnız JPEG, PNG ya da WebP fotoğraf' };
  return { ok: true, buf };
}

// ---------------------------------------------------------------- G44: arama, süzgeç, öneri, fiyat

/** Arama kutusu: yalnız rakam (6-9 hane) ise ilan numarası, değilse kelime. */
export function aramaCoz(q: string | undefined): { ilanNo: number | null; kelime: string | null } {
  const s = (q ?? '').trim().replace(/^#/, '');
  if (!s) return { ilanNo: null, kelime: null };
  if (/^\d{6,9}$/.test(s)) return { ilanNo: Number(s), kelime: null };
  return { ilanNo: null, kelime: s };
}

export const SURELER = { '48s': 48, '1h': 24 * 7, '1a': 24 * 30 } as const;
export type Sure = keyof typeof SURELER;

/** "Son 48 saat / 1 hafta / 1 ay" süzgecinin başlangıç anı. */
export function sureBaslangic(sure: Sure | undefined, simdi: Date): Date | null {
  return sure ? new Date(simdi.getTime() - SURELER[sure] * 3_600_000) : null;
}

/** Fiyat değişimi bildirimi: yön ve tam sayı yüzde (eski fiyata göre). Değişmediyse null. */
export function fiyatDegisimi(
  eski: number,
  yeni: number,
): { yon: 'dustu' | 'artti'; yuzde: number } | null {
  if (!(eski > 0) || eski === yeni) return null;
  return {
    yon: yeni < eski ? 'dustu' : 'artti',
    yuzde: Math.round((Math.abs(yeni - eski) / eski) * 100),
  };
}

/**
 * Ürüne göre ilgili ilan kelimeleri. Öneri yalnız sıralama içindir: çiftçi her ilde, her kategoride ilana
 * yine bakabilir; burada yalnız "Sana önerilen" bölümü kendi arazisine göre seçilir.
 */
const URUN_KELIMELERI: [RegExp, string[]][] = [
  [/^zeytin/, ['zeytin', 'silkeleme', 'tırmık', 'hasat file', 'budama']],
  [/^antep-fistigi/, ['fıstık', 'silkeleme', 'budama', 'atomizör']],
  [
    /^(bugday|arpa)/,
    ['biçerdöver', 'mibzer', 'pulluk', 'balya', 'hububat', 'buğday', 'arpa', 'tırmık'],
  ],
  [/^(misir)/, ['mısır', 'silaj', 'mibzer', 'çapa', 'pulluk']],
  [/^pamuk/, ['pamuk', 'çapa', 'pulluk', 'mibzer']],
  [/^uzum/, ['bağ', 'üzüm', 'budama', 'atomizör', 'ilaçlama']],
  [
    /^(elma|kayisi|ceviz|badem|incir|nar|narenciye|findik)/,
    ['budama', 'atomizör', 'ilaçlama', 'bahçe', 'hasat'],
  ],
  [
    /^(domates|biber|patlican|salatalik|cilek|kavun|fasulye)/,
    ['fide', 'sera', 'damla', 'çapa', 'ilaçlama'],
  ],
  [/^(patates|sogan|seker-pancari)/, ['söküm', 'pulluk', 'mibzer', 'çapa']],
];

export function urunKelimeleri(cropId: string, ad: string): string[] {
  const ilk = ad.split(/[\s(]/)[0]!.toLocaleLowerCase('tr');
  const ek = URUN_KELIMELERI.find(([r]) => r.test(cropId))?.[1] ?? [];
  return [...new Set([ilk, ...ek])];
}

export interface OneriBen {
  /** Arazilerin ürünleri: kimlik ve ekrandaki ad (ör. zeytin, "Zeytin"). */
  urunler: { id: string; ad: string }[];
  il: string | null;
  ilceler: Set<string>;
}

/**
 * "Sana önerilen" puanı: ilan metni arazideki ürünle ilgiliyse +3 (neden "Zeytin bahçen için"),
 * aynı ilçe +2, aynı il +1. Hiçbiri yoksa 0 (önerilmez).
 */
export function oneriPuani(
  ilan: { baslik: string; aciklama: string; province: string; district: string | null },
  ben: OneriBen,
): { puan: number; neden: string | null } {
  const metin = `${ilan.baslik} ${ilan.aciklama}`.toLocaleLowerCase('tr');
  let puan = 0;
  let neden: string | null = null;
  for (const u of ben.urunler) {
    if (urunKelimeleri(u.id, u.ad).some((k) => metin.includes(k))) {
      puan += 3;
      neden = `${u.ad.split(' (')[0]} araziniz için`;
      break;
    }
  }
  const ayniIl = !!ben.il && foldTr(ilan.province) === foldTr(ben.il);
  if (ayniIl && ilan.district && ben.ilceler.has(foldTr(ilan.district))) {
    puan += 2;
    neden ??= 'İlçenizde';
  } else if (ayniIl) {
    puan += 1;
    neden ??= 'İlinizde';
  }
  return { puan, neden };
}
