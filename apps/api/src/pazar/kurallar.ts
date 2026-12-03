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
