import { useSyncExternalStore } from 'react';

/**
 * Bağlantı durumu: her istekten sonra güncellenir (sunucudan yanıt geldi: çevrimiçi; ağ hatası/zaman aşımı:
 * çevrimdışı). Yerel modül gerekmez; ekranın üstündeki "Çevrimdışı moddasınız" şeridi bunu okur.
 */
let cevrimdisi = false;
const dinleyiciler = new Set<() => void>();

export function baglantiBildir(cevrimici: boolean): void {
  const yeni = !cevrimici;
  if (yeni === cevrimdisi) return;
  cevrimdisi = yeni;
  for (const d of dinleyiciler) d();
}

export function cevrimdisiMi(): boolean {
  return cevrimdisi;
}

export function useCevrimdisi(): boolean {
  return useSyncExternalStore(
    (d) => {
      dinleyiciler.add(d);
      return () => dinleyiciler.delete(d);
    },
    () => cevrimdisi,
    () => false,
  );
}
