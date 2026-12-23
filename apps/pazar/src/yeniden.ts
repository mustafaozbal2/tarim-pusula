/** İstek yeniden deneme kuralları (saf, birim testli). */

/** Denemeler arası bekleme (ms). Render ücretsiz sunucu uyanırken ilk istekler 502/503 dönebilir. */
export const BEKLEMELER = [1500, 3000, 6000];

/**
 * Yeniden denenir mi? Ağ hatası (status 0) ve ağ geçidi hataları (502/503/504) her yöntemde; 500 yalnız GET'te.
 * İstek sunucuya ulaşıp yalnız yanıtı kaybolmuş olabilir: kayıt açan istekler `istemciNo` taşır, sunucu aynı
 * kimliği ikinci kez yazmaz (bkz. kimlik.ts).
 */
export function yenidenDenenir(status: number, method: string): boolean {
  if (status === 0 || status === 502 || status === 503 || status === 504) return true;
  return status === 500 && method === 'GET';
}

/** Kullanıcıya gösterilecek hata metni. Sunucu Türkçe mesaj verdiyse o, değilse durum koduna göre. */
export function hataMetni(status: number, sunucuMesaji: string | null): string {
  if (status === 0) return 'İnternete ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin.';
  if (status >= 500) return 'Sunucu şu an yanıt vermiyor. Birkaç saniye sonra tekrar deneyin.';
  // Nest'in İngilizce varsayılan metinleri çiftçiye gösterilmez.
  if (
    !sunucuMesaji ||
    /^(Internal server error|Bad Request|Unauthorized|Forbidden|Not Found)$/i.test(sunucuMesaji)
  )
    return status === 401
      ? 'Oturumunuz sona erdi. Lütfen yeniden giriş yapın.'
      : status === 404
        ? 'Aradığınız kayıt bulunamadı.'
        : status === 429
          ? 'Çok fazla deneme yapıldı. Biraz bekleyip tekrar deneyin.'
          : 'İşlem yapılamadı. Bilgileri kontrol edip tekrar deneyin.';
  return sunucuMesaji;
}
