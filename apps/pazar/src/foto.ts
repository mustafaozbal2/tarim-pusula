/** Base64 uzunluğundan çözülmüş bayt sayısı (sunucu sınırı 600 KB). */
export const baytOf = (b64: string) =>
  Math.floor((b64.length * 3) / 4) - (b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0);
export const FOTO_AZAMI_BAYT = 600 * 1024;

/** Seçici türü bilinmiyorsa dosya imzasından (base64 başlangıcı) tür; tanınmazsa null. */
export function mimeOf(b64: string): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (b64.startsWith('/9j/')) return 'image/jpeg';
  if (b64.startsWith('iVBORw0KGgo')) return 'image/png';
  if (b64.startsWith('UklG')) return 'image/webp';
  return null;
}

/** Seçilen kalitelerde sırayla denenir; sınırı geçmeyen ilk sonuç döner. */
export async function sigdir(
  al: (kalite: number) => Promise<string | null>,
  kaliteler: readonly number[] = [0.5, 0.3, 0.15],
): Promise<{ veri: string; mime: 'image/jpeg' | 'image/png' | 'image/webp' } | 'buyuk' | null> {
  for (const k of kaliteler) {
    const veri = await al(k);
    if (!veri) return null;
    const mime = mimeOf(veri);
    if (!mime) return null;
    if (baytOf(veri) <= FOTO_AZAMI_BAYT) return { veri, mime };
  }
  return 'buyuk';
}
