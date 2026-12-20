import { useSyncExternalStore } from 'react';

/**
 * Sayfa sesi düğmesi (üst bantta) ile konuşmayı yöneten SayfaSesi (kökte) arasındaki küçük bağ:
 * düğme "iste" der, SayfaSesi konuşur ve durumunu bildirir.
 */
let istek = 0;
let konusuyor = false;
const dinleyiciler = new Set<() => void>();
const yay = () => dinleyiciler.forEach((d) => d());

export const sesIste = () => {
  istek++;
  yay();
};
export const sesIstegi = () => istek;
export function sesKonusuyor(v: boolean) {
  if (konusuyor === v) return;
  konusuyor = v;
  yay();
}
const abone = (d: () => void) => {
  dinleyiciler.add(d);
  return () => dinleyiciler.delete(d);
};
export const useSesKonusuyor = () =>
  useSyncExternalStore(
    abone,
    () => konusuyor,
    () => false,
  );
export const useSesIstegi = () =>
  useSyncExternalStore(
    abone,
    () => istek,
    () => 0,
  );
