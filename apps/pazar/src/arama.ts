import type { AramaKosulu } from './api';
import { tl } from './bicim';

const KATEGORI: Record<string, string> = {
  mahsul: 'Ürün',
  traktor: 'Traktör',
  ekipman: 'Ekipman',
  sulama: 'Sulama',
  'yedek-parca': 'Yedek parça',
  'tohum-fide': 'Tohum, fide',
  diger: 'Diğer',
};

/** Kayıtlı aramanın okunur adı ve koşulları: "Pulluk" · "Ekipman · Karatay, Konya · en çok 25.000 TL". */
export function aramaOzeti(a: AramaKosulu): { ad: string; kosul: string } {
  const kategori = a.kategori ? (KATEGORI[a.kategori] ?? a.kategori) : null;
  const kelime = a.kelime ? a.kelime[0]!.toLocaleUpperCase('tr') + a.kelime.slice(1) : null;
  const birim = a.kategori === 'mahsul' ? '/kg' : '';
  return {
    ad: kelime ?? kategori ?? 'Arama',
    kosul: [
      kelime ? kategori : null,
      [a.ilce, a.il].filter(Boolean).join(', ') || 'Tüm iller',
      a.durumUrun === 'sifir' ? 'Sıfır' : a.durumUrun === 'ikinci-el' ? 'İkinci el' : null,
      a.fiyatMin ? `en az ${tl(a.fiyatMin)}${birim}` : null,
      a.fiyatMax ? `en çok ${tl(a.fiyatMax)}${birim}` : null,
    ]
      .filter(Boolean)
      .join(' · '),
  };
}

/** Alarm kurulabilir mi: kategori ya da en az 2 harfli kelime ister; yalnız rakamla (ilan no) arama alarm olmaz. */
export function alarmKurulur(a: AramaKosulu): boolean {
  const k = a.kelime?.trim() ?? '';
  if (/^#?\d{6,9}$/.test(k)) return false;
  return !!a.kategori || k.length >= 2;
}
