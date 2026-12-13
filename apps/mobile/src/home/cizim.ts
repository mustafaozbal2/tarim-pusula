import { normalizeApiUrl } from '../config';

/**
 * İçeriğe özgü resim adresleri. Örnek kartların resimleri sitede hazır durur (scripts/ciz.py), duyurularınkini
 * sunucu bir kez çizer (apps/api/src/cizim.ts). Adres açılmazsa kart hazır fotoğrafa düşer.
 */
export const SITE_ADRESI = 'https://tarimpusula.onrender.com';

/** FNV-1a 32 (UTF-16 birimleri): scripts/ciz.py ile aynı. */
export function cizimAnahtari(baslik: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < baslik.length; i++) h = Math.imul(h ^ baslik.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}

export const ornekCizim = (baslik: string): string =>
  `${SITE_ADRESI}/cizim/${cizimAnahtari(baslik)}.jpg`;

export const duyuruCizim = (id: string): string =>
  `${normalizeApiUrl(process.env.EXPO_PUBLIC_API_URL) ?? 'https://tarim-pusula-api.onrender.com'}/cizim/duyuru/${id}.jpg`;
