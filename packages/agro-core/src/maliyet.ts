/**
 * Çiftçi Maliyet Defteri: tarla ve sezon başına gider/gelir kaydı, kâr-zarar, dekar ve kilo maliyeti,
 * başa baş fiyatı ve hal fiyatıyla karşılaştırma. Tüm tutarlar TL; kuruş hassasiyetinde yuvarlanır.
 *
 * Sesle kayıt: "bugün 2 dekara 3 çuval gübre attım 4.200 lira" gibi bir cümleden tür, kategori, tutar ve
 * (satışta) kilo çıkarılır. Çözücü kurallıdır (yapay zekâ uydurmaz); çiftçi kaydı kaydetmeden önce görür ve düzeltir.
 */

export type MaliyetTuru = 'gider' | 'gelir';

export interface MaliyetKategorisi {
  kod: string;
  ad: string;
  tur: MaliyetTuru;
  /** Sesle kayıtta bu kategoriyi seçtiren kelime kökleri (küçük harf, Türkçe karakterli). */
  kokler: readonly string[];
}

export const MALIYET_KATEGORILERI: readonly MaliyetKategorisi[] = [
  { kod: 'tohum-fide', ad: 'Tohum ve fide', tur: 'gider', kokler: ['tohum', 'fide', 'fidan'] },
  {
    kod: 'gubre',
    ad: 'Gübre',
    tur: 'gider',
    kokler: ['gübre', 'üre', 'dap', 'kompoze', 'amonyum', 'çiftlik gübresi'],
  },
  {
    kod: 'ilac',
    ad: 'İlaç (bitki koruma)',
    tur: 'gider',
    kokler: ['ilaç', 'ilaçla', 'zirai', 'mantar ilac', 'böcek ilac'],
  },
  {
    kod: 'yakit',
    ad: 'Mazot ve yakıt',
    tur: 'gider',
    kokler: ['mazot', 'motorin', 'yakıt', 'benzin'],
  },
  {
    kod: 'sulama',
    ad: 'Sulama ve elektrik',
    tur: 'gider',
    kokler: ['sulama', 'elektrik', 'su parası', 'su ücreti', 'kuyu', 'damla'],
  },
  {
    kod: 'iscilik',
    ad: 'İşçilik',
    tur: 'gider',
    kokler: ['işçi', 'yevmiye', 'işçilik', 'ırgat', 'çapa'],
  },
  {
    kod: 'makine',
    ad: 'Makine ve hizmet',
    tur: 'gider',
    kokler: [
      'traktör',
      'biçerdöver',
      'sürüm',
      'sürdür',
      'makine',
      'tamir',
      'pulluk',
      'hasat makin',
    ],
  },
  {
    kod: 'arazi-kira',
    ad: 'Arazi kirası',
    tur: 'gider',
    kokler: ['arazi kira', 'tarla kira', 'kirası', 'kira ver', 'kira öde', 'kiraya', 'icar'],
  },
  {
    kod: 'nakliye',
    ad: 'Nakliye',
    tur: 'gider',
    kokler: ['nakliye', 'nakliyat', 'taşıma', 'kamyon', 'hale götür'],
  },
  {
    kod: 'ambalaj',
    ad: 'Ambalaj ve kasa',
    tur: 'gider',
    kokler: ['kasa', 'çuval', 'ambalaj', 'file', 'kutu'],
  },
  { kod: 'sigorta', ad: 'Sigorta (TARSİM)', tur: 'gider', kokler: ['sigorta', 'tarsim'] },
  { kod: 'diger-gider', ad: 'Diğer gider', tur: 'gider', kokler: [] },
  {
    kod: 'urun-satisi',
    ad: 'Ürün satışı',
    tur: 'gelir',
    kokler: ['sattım', 'satış', 'sattık', 'satıldı', 'satılan'],
  },
  {
    kod: 'destek',
    ad: 'Destek ve hibe',
    tur: 'gelir',
    kokler: ['destek', 'hibe', 'mazot desteği', 'gübre desteği', 'prim'],
  },
  { kod: 'diger-gelir', ad: 'Diğer gelir', tur: 'gelir', kokler: [] },
];

const KAT = new Map(MALIYET_KATEGORILERI.map((k) => [k.kod, k]));
export function maliyetKategorisi(kod: string): MaliyetKategorisi | null {
  return KAT.get(kod) ?? null;
}

export interface MaliyetKaydi {
  tur: MaliyetTuru;
  kategori: string;
  /** TL, > 0. */
  tutar: number;
  /** Satışta satılan miktar. */
  miktar?: number | null;
  birim?: 'kg' | 'ton' | null;
}

const kurus = (x: number) => Math.round(x * 100) / 100;

/** Miktarı kilograma çevirir (ton -> kg). */
export function kiloya(
  miktar: number | null | undefined,
  birim: string | null | undefined,
): number {
  if (!miktar || miktar <= 0) return 0;
  return birim === 'ton' ? miktar * 1000 : miktar;
}

export interface MaliyetOzeti {
  toplamGider: number;
  toplamGelir: number;
  /** Gelir - gider. */
  net: number;
  kategoriler: { kod: string; ad: string; tur: MaliyetTuru; tutar: number; pay: number }[];
  /** Dekar başına gider (alan bilinmiyorsa null). */
  dekarBasiGider: number | null;
  /** Satılan toplam kg (ürün satışı kayıtlarından). */
  satilanKg: number;
  /** Kilo maliyeti = toplam gider / verim kg (verim bilinmiyorsa null). Bu aynı zamanda başa baş satış fiyatıdır. */
  kiloMaliyeti: number | null;
  /** Verim kaynağı: satış kayıtları mı, çiftçinin tahmini mi. */
  verimKaynagi: 'satis' | 'tahmin' | null;
  /** Ortalama satış fiyatı (TL/kg; satış kaydı yoksa null). */
  ortalamaSatisFiyati: number | null;
}

/**
 * Sezon özeti. `alanDekar`: tarlanın alanı. `tahminiVerimKg`: hasat önce çiftçinin beklediği toplam verim;
 * satış kaydı varsa kilo maliyeti satılan kiloya göre hesaplanır (gerçek veri tahmini geçer).
 */
export function maliyetOzeti(
  kayitlar: readonly MaliyetKaydi[],
  alanDekar?: number | null,
  tahminiVerimKg?: number | null,
): MaliyetOzeti {
  let gider = 0;
  let gelir = 0;
  let satilanKg = 0;
  let satisTutari = 0;
  const kat = new Map<string, number>();
  for (const k of kayitlar) {
    if (!(k.tutar > 0)) continue;
    if (k.tur === 'gider') gider += k.tutar;
    else gelir += k.tutar;
    kat.set(k.kategori, (kat.get(k.kategori) ?? 0) + k.tutar);
    if (k.tur === 'gelir' && k.kategori === 'urun-satisi') {
      const kg = kiloya(k.miktar, k.birim);
      if (kg > 0) {
        satilanKg += kg;
        satisTutari += k.tutar;
      }
    }
  }
  const kategoriler = [...kat.entries()]
    .map(([kod, tutar]) => {
      const m = maliyetKategorisi(kod);
      const tur = m?.tur ?? 'gider';
      const taban = tur === 'gider' ? gider : gelir;
      return {
        kod,
        ad: m?.ad ?? kod,
        tur,
        tutar: kurus(tutar),
        pay: taban > 0 ? Math.round((tutar / taban) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => (a.tur === b.tur ? b.tutar - a.tutar : a.tur === 'gider' ? -1 : 1));
  const verim =
    satilanKg > 0 ? satilanKg : tahminiVerimKg && tahminiVerimKg > 0 ? tahminiVerimKg : 0;
  return {
    toplamGider: kurus(gider),
    toplamGelir: kurus(gelir),
    net: kurus(gelir - gider),
    kategoriler,
    dekarBasiGider: alanDekar && alanDekar > 0 ? kurus(gider / alanDekar) : null,
    satilanKg: Math.round(satilanKg * 10) / 10,
    kiloMaliyeti: verim > 0 && gider > 0 ? kurus(gider / verim) : null,
    verimKaynagi: satilanKg > 0 ? 'satis' : verim > 0 ? 'tahmin' : null,
    ortalamaSatisFiyati: satilanKg > 0 ? kurus(satisTutari / satilanKg) : null,
  };
}

export interface HalKarsilastirma {
  durum: 'kar' | 'zarar' | 'basabas';
  /** Hal fiyatı - kilo maliyeti (TL/kg). */
  farkKg: number;
  /** Kâr marjı yüzde (hal fiyatına göre). */
  marjYuzde: number;
}

/**
 * Kilo maliyetini hal fiyatıyla karşılaştırır. Hal fiyatı toptan fiyattır; çiftçinin eline geçen fiyat
 * komisyon ve nakliye nedeniyle daha düşüktür. Bu yüzden ±%3 bant "başa baş" sayılır.
 */
export function halKarsilastir(kiloMaliyeti: number, halFiyati: number): HalKarsilastirma | null {
  if (!(kiloMaliyeti > 0) || !(halFiyati > 0)) return null;
  const fark = kurus(halFiyati - kiloMaliyeti);
  const marj = Math.round((fark / halFiyati) * 1000) / 10;
  return {
    durum: Math.abs(marj) <= 3 ? 'basabas' : fark > 0 ? 'kar' : 'zarar',
    farkKg: fark,
    marjYuzde: marj,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Sesle kayıt çözücü

const BIRLER: Record<string, number> = {
  bir: 1,
  iki: 2,
  üç: 3,
  dört: 4,
  beş: 5,
  altı: 6,
  yedi: 7,
  sekiz: 8,
  dokuz: 9,
};
const ONLAR: Record<string, number> = {
  on: 10,
  yirmi: 20,
  otuz: 30,
  kırk: 40,
  elli: 50,
  altmış: 60,
  yetmiş: 70,
  seksen: 80,
  doksan: 90,
};

/** "dört bin iki yüz elli" -> 4250. Tanımadığı kelimede durur; hiç sayı yoksa null. */
export function yaziyiSayiyaCevir(
  kelimeler: readonly string[],
): { sayi: number; uzunluk: number } | null {
  let toplam = 0;
  let grup = 0;
  let i = 0;
  let gordu = false;
  for (; i < kelimeler.length; i++) {
    const w = kelimeler[i]!;
    if (w in BIRLER) grup += BIRLER[w]!;
    else if (w in ONLAR) grup += ONLAR[w]!;
    else if (w === 'yüz') grup = (grup || 1) * 100;
    else if (w === 'bin') {
      toplam += (grup || 1) * 1000;
      grup = 0;
    } else if (w === 'milyon') {
      toplam += (grup || 1) * 1_000_000;
      grup = 0;
    } else break;
    gordu = true;
  }
  return gordu ? { sayi: toplam + grup, uzunluk: i } : null;
}

/** "4.200", "4200", "4.200,50", "12,5" -> sayı. Binlik ayıracı nokta, ondalık virgül (Türkçe). */
export function tlSayisi(s: string): number | null {
  const t = s.trim();
  if (!/^\d{1,3}(\.\d{3})+(,\d+)?$|^\d+(,\d+)?$|^\d+\.\d{1,2}$/.test(t)) return null;
  // "12.5" gibi tek noktalı ve 1-2 basamaklı: ondalık. "4.200": binlik.
  if (/^\d+\.\d{1,2}$/.test(t)) return Number(t);
  return Number(t.replace(/\./g, '').replace(',', '.'));
}

export interface SestenKayit {
  tur: MaliyetTuru;
  kategori: string;
  tutar: number | null;
  miktar: number | null;
  birim: 'kg' | 'ton' | null;
  /** Bugüne göre gün farkı ("dün" -> -1). */
  gunFarki: number;
  aciklama: string;
  /** Tutar ve kategori çözüldüyse true; değilse çiftçi elle tamamlamalı. */
  tam: boolean;
}

const PARA = /^(lira|tl|liralık|lirası|liraya|₺)$/;
const KILO = /^(kilo|kg|kilogram|kiloyu|kilosu)$/;
const TON = /^(ton|tonu)$/;

/** Konuşma metninden maliyet kaydı taslağı çıkarır. */
export function sestenMaliyet(metin: string): SestenKayit {
  const temiz = metin.toLocaleLowerCase('tr').replace(/[!?;]/g, ' ').replace(/\s+/g, ' ').trim();
  const kelimeler = temiz.split(' ').map((w) => w.replace(/^[,.]+|[,.]+$/g, ''));

  // Sayıları (rakam ya da yazı) birimleriyle birlikte topla.
  const sayilar: { deger: number; sonraki: string; idx: number }[] = [];
  for (let i = 0; i < kelimeler.length; i++) {
    const w = kelimeler[i]!;
    const n = tlSayisi(w);
    if (n !== null) {
      // "4 bin" gibi rakam + çarpan
      let deger = n;
      let j = i + 1;
      if (kelimeler[j] === 'bin') {
        deger *= 1000;
        j++;
      } else if (kelimeler[j] === 'milyon') {
        deger *= 1_000_000;
        j++;
      }
      sayilar.push({ deger, sonraki: kelimeler[j] ?? '', idx: i });
      i = j - 1;
      continue;
    }
    const y = yaziyiSayiyaCevir(kelimeler.slice(i));
    if (y) {
      sayilar.push({ deger: y.sayi, sonraki: kelimeler[i + y.uzunluk] ?? '', idx: i });
      i += y.uzunluk - 1;
    }
  }

  const para = sayilar.filter((s) => PARA.test(s.sonraki));
  const kilo = sayilar.find((s) => KILO.test(s.sonraki));
  const ton = sayilar.find((s) => TON.test(s.sonraki));
  // Para birimi söylenmediyse en büyük sayı tutar sayılır (miktar/dekar sayıları hariç).
  const birimli = new Set([kilo?.idx, ton?.idx].filter((x) => x !== undefined));
  const adaylar = para.length
    ? para
    : sayilar.filter(
        (s) =>
          !birimli.has(s.idx) &&
          !/^(dekar|dönüm|çuval|kasa|saat|gün|litre|adet|işçi|kişi)/.test(s.sonraki),
      );
  const tutar = adaylar.length ? Math.max(...adaylar.map((s) => s.deger)) : null;

  // Kategori: önce gelir işaretleri, sonra gider kökleri.
  const icerir = (kok: string) => temiz.includes(kok);
  let kategori: MaliyetKategorisi | undefined = MALIYET_KATEGORILERI.find(
    (k) => k.tur === 'gelir' && k.kokler.some(icerir),
  );
  if (!kategori)
    kategori = MALIYET_KATEGORILERI.find((k) => k.tur === 'gider' && k.kokler.some(icerir));
  const tur: MaliyetTuru = kategori?.tur ?? 'gider';
  const kod = kategori?.kod ?? 'diger-gider';

  const gunFarki = /\bdün\b/.test(temiz)
    ? -1
    : /\bevvelsi gün\b|\bönceki gün\b/.test(temiz)
      ? -2
      : 0;
  const miktarKaynagi = kod === 'urun-satisi' ? (kilo ?? ton) : undefined;
  return {
    tur,
    kategori: kod,
    tutar: tutar !== null && tutar > 0 ? kurus(tutar) : null,
    miktar: miktarKaynagi ? miktarKaynagi.deger : null,
    birim: miktarKaynagi ? (miktarKaynagi === ton ? 'ton' : 'kg') : null,
    gunFarki,
    aciklama: metin.trim().slice(0, 200),
    tam: tutar !== null && tutar > 0 && !!kategori,
  };
}
