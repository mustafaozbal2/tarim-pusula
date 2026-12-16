/**
 * Tarım Pusula yalnız bitkisel üretim içindir (Mustafa, 15.12.2026: "Hayvancılıkla uğraşmıyoruz"). Başlığı
 * yalnız hayvancılıkla ilgili olan kurum haberi (küçükbaş desteği, süt üretimi, kümes...) çiftçi akışına
 * girmez. Başlıkta bitkisel üretim de geçiyorsa (ör. "bitkisel ve hayvansal üretim") haber kalır.
 */
const HAYVAN =
  /hayvanc|hayvan|küçükbaş|büyükbaş|buzağı|malak|süt |süt$|sütü|kümes|tavuk|yumurta|kırmızı et|beyaz et|arıcılık|bal üret|su ürünleri|balık|koyun|keçi|sığır|manda|damızlık|veteriner|şap hastal|kurban/;
const BITKI =
  /bitki|tohum|fidan|fide|tarla|meyve|sebze|hububat|tahıl|sulama|toprak|ekimi|hasat|zeytin|fıstık|üzüm|buğday|arpa|pamuk|mısır|yem bitki/;

export function yalnizHayvancilik(baslik: string): boolean {
  const b = baslik.toLocaleLowerCase('tr');
  return HAYVAN.test(b) && !BITKI.test(b);
}
