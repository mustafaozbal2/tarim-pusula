import { useRef } from 'react';

/** Rastgele UUID v4. Gizli değildir; yalnız aynı gönderimin iki kez kaydedilmesini önler. */
export function yeniKimlik(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/**
 * Gönderim kimliği üreteci: içerik değişmedikçe aynı kimliği verir (kullanıcı "Gönder"e yeniden bassa da sunucu ikinci
 * kaydı açmaz). Gönderim başarılı olunca `bitti` çağrılır; aynı metin sonra yeniden gönderilebilir.
 */
export function gonderimKimligi() {
  let son: { icerik: string; no: string } | null = null;
  return {
    al(icerik: unknown): string {
      const k = JSON.stringify(icerik);
      if (son?.icerik !== k) son = { icerik: k, no: yeniKimlik() };
      return son.no;
    },
    bitti() {
      son = null;
    },
  };
}

export function useGonderim() {
  const r = useRef<ReturnType<typeof gonderimKimligi> | null>(null);
  r.current ??= gonderimKimligi();
  return r.current;
}
