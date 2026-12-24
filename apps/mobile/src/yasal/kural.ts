import type { RizaDto } from '../api/client';

/** `site/kurallar.html` metninin tarihi. Önemli değişiklikte ikisi birlikte güncellenir; onay yeniden istenir. */
export const KURAL_SURUMU = 'kurallar-2026-12-24';
export const KURAL_AMAC = 'kullanim-sartlari';
export const KURAL_HATASI = 'Önce kullanım kurallarını kabul et.';

/** Bu metin için son kayıt "kabul" mü? Rıza kayıtları yalnız eklenir, bu yüzden sonuncusu geçerlidir. */
export function kuralKabulEdildi(kayitlar: RizaDto[]): boolean {
  const son = kayitlar
    .filter((k) => k.purpose === KURAL_AMAC && k.policyVersion === KURAL_SURUMU)
    .at(-1);
  return son?.granted ?? false;
}
