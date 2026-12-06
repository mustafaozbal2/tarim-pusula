/** Pusula Pazar saf kuralları (veritabanısız, birim testli). */

export interface TalepSatiri {
  id: string;
  cropId: string;
  district: string | null;
  createdAt: string | Date;
}

/**
 * Çiftçinin bölge akışı sırası: önce kendi yetiştirdiği ürün, sonra aynı ilçe, sonra en yeni.
 * Her satıra `benimUrunum` ve `ayniIlce` bayrakları eklenir (ekranda rozet olarak gösterilir).
 */
export function siralaTalepler<T extends TalepSatiri>(
  satirlar: T[],
  ben: { urunler: Set<string>; ilceler: Set<string> },
): (T & { benimUrunum: boolean; ayniIlce: boolean })[] {
  return satirlar
    .map((s) => ({
      ...s,
      benimUrunum: ben.urunler.has(s.cropId),
      ayniIlce: !!s.district && ben.ilceler.has(s.district.toLocaleLowerCase('tr')),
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
