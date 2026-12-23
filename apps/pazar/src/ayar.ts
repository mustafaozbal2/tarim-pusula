import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { TEXT_SCALE, type TextSize } from '@tarim/ui';

/** Yazı boyutu ayarı (telefonda saklanır). Telefonun kendi yazı büyütmesi ayrıca uygulanır. */
const ANAHTAR = 'pazar.yazi';
let boyut: TextSize = 'normal';
const dinleyen = new Set<() => void>();
const duyur = () => dinleyen.forEach((f) => f());

void (async () => {
  const v =
    Platform.OS === 'web'
      ? globalThis.localStorage?.getItem(ANAHTAR)
      : await SecureStore.getItemAsync(ANAHTAR).catch(() => null);
  if (v === 'large') {
    boyut = 'large';
    duyur();
  }
})();

export function yaziBoyutuYaz(v: TextSize) {
  boyut = v;
  duyur();
  if (Platform.OS === 'web') globalThis.localStorage?.setItem(ANAHTAR, v);
  else void SecureStore.setItemAsync(ANAHTAR, v).catch(() => undefined);
}

export function useYaziBoyutu(): TextSize {
  return useSyncExternalStore(
    (f) => {
      dinleyen.add(f);
      return () => dinleyen.delete(f);
    },
    () => boyut,
    () => 'normal' as const,
  );
}
/** Yazıyla birlikte büyümesi gereken ölçüler için çarpan (sekme çubuğu, kart genişliği). */
export const useOlcek = () => TEXT_SCALE[useYaziBoyutu()];
