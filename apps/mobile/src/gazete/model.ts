import type { AnnouncementDto, HaftalikOzetDto } from '../api/client';

/**
 * Pusula Gazete (Mustafa, 19.12.2026): uygulamadaki haberleri ve haftalık özeti eski usul gazete sayfalarına
 * dizer. Yeni kaynak yoktur; içerik arazilerin duyuru akışından ve `GET /me/haftalik-ozet`ten gelir.
 * İlk sayfa kişiye özeldir (ilçesi, arazileri, ürünleri); arka sayfalar sırayla ilçe, il, Türkiye haberleri.
 */

export interface GazeteHaberi {
  id: string | null;
  /** Ön sayfada neden seçildi (ör. "İlçenize özel"). */
  neden?: string;
  baslik: string;
  ozet: string;
  kaynak: string;
  tarih: string | null;
}
export interface GazeteKutusu {
  baslik: string;
  satirlar: string[];
  kaynak: string | null;
}
export interface GazeteSayfasi {
  bolum: string;
  manset: GazeteHaberi | null;
  haberler: GazeteHaberi[];
  kutu: GazeteKutusu | null;
}

const AY = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];
const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

/** "2026-12-19" → "19 Aralık 2026 Cumartesi". */
export function gazeteTarihi(iso: string): string {
  const [y, a, g] = iso.slice(0, 10).split('-').map(Number) as [number, number, number];
  const d = new Date(Date.UTC(y, a - 1, g));
  return `${g} ${AY[a - 1]} ${y} ${GUN[d.getUTCDay()]}`;
}

/** Sayı numarası: yılın kaçıncı günü (her gün yeni sayı). */
export function sayiNo(iso: string): number {
  const [y, a, g] = iso.slice(0, 10).split('-').map(Number) as [number, number, number];
  return Math.round((Date.UTC(y, a - 1, g) - Date.UTC(y, 0, 1)) / 86_400_000) + 1;
}

/** Metni kelime sınırında kısaltır. */
export function kisalt(s: string, en: number): string {
  const t = s.replace(/\s+/g, ' ').trim();
  if (t.length <= en) return t;
  const k = t.slice(0, en);
  return `${k.slice(0, Math.max(k.lastIndexOf(' '), en - 20))}...`;
}

const kisaTarih = (iso: string) => {
  const [, a, g] = iso.slice(0, 10).split('-').map(Number) as [number, number, number];
  return `${g} ${AY[a - 1]}`;
};

function haber(a: AnnouncementDto, ozetEn: number): GazeteHaberi {
  return {
    id: a.id,
    baslik: a.title,
    ozet: kisalt(a.body, ozetEn),
    kaynak: a.sourceOrg,
    tarih: a.publishedAt ? a.publishedAt.slice(0, 10) : null,
  };
}

const destekMi = (a: AnnouncementDto) =>
  a.category === 'yonlendirme' || !!a.applyUntil || /hibe|destek|başvuru|kredi/i.test(a.title);

const UYARI_ADI = {
  don: 'Don',
  kar: 'Kar',
  ruzgar: 'Kuvvetli rüzgâr',
  yagis: 'Kuvvetli yağış',
} as const;

/** Okuyucu: ilçeleri ve ürün adları (arazilerinden). */
export interface Okuyucu {
  ilceler: string[];
  urunler: string[];
}

const kucuk = (x: string) => x.toLocaleLowerCase('tr');
/** Ek almış hâlleri de yakalar ("Akhisar'da", "Akhisarlı"): kelimenin başında eşleşir. */
const gecer = (metin: string, ad: string) =>
  new RegExp(`(^|[^\\p{L}])${ad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'iu').test(metin);

/** Ön sayfa puanı: ilçe +4, ürün +3, destek/başvuru +1; en yeni biraz öne geçer. */
export function onSayfaPuani(a: AnnouncementDto, k: Okuyucu): { puan: number; neden?: string } {
  const metin = kucuk(`${a.title} ${a.body}`);
  let puan = 0;
  let neden: string | undefined;
  const ilce = k.ilceler.find((x) => gecer(metin, kucuk(x)));
  if (ilce) {
    puan += 4;
    neden = `${ilce} için`;
  }
  const urun = k.urunler.find((x) => gecer(metin, kucuk(x.split(' (')[0]!)));
  if (urun) {
    puan += 3;
    neden ??= `${urun.split(' (')[0]} için`;
  }
  if (destekMi(a)) puan += 1;
  return { puan, neden };
}

const SAYFA_HABER = 4;
const BOLUM_SAYFA = 2;

/**
 * Sayfalar: 1 Ön Sayfa (kişiye özel manşet + haberler + haftanın uyarıları), sonra İlçeniz, İliniz, Türkiye
 * (her biri en çok 2 sayfa; il sayfasında son başvuru günleri), en sonda Piyasa. Boş sayfa basılmaz; her
 * haber bir kez. Hiç haber yoksa tek sayfa döner.
 */
export function gazeteSayfalari(
  duyurular: AnnouncementDto[],
  ozet: HaftalikOzetDto | null,
  okuyucu: Okuyucu = { ilceler: [], urunler: [] },
): GazeteSayfasi[] {
  const benzersiz = [...new Map(duyurular.map((a) => [a.id, a])).values()].sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt),
  );
  const puanli = benzersiz.map((a) => ({ a, ...onSayfaPuani(a, okuyucu) }));
  const kullanildi = new Set<string>();

  // Ön sayfa: en yüksek puanlı 1 + 3 haber (eşitlikte en yeni).
  const on = [...puanli].sort((x, y) => y.puan - x.puan).slice(0, 1 + 3);
  on.forEach((x) => kullanildi.add(x.a.id));
  const uyarilar = (ozet?.uyarilar ?? []).slice(0, 5);
  const [m, ...diger] = on;
  const sayfalar: GazeteSayfasi[] = [
    {
      bolum: 'Ön Sayfa · Size Özel',
      manset: m ? { ...haber(m.a, 320), neden: m.neden } : null,
      haberler: diger.map((x) => ({ ...haber(x.a, 150), neden: x.neden })),
      kutu: uyarilar.length
        ? {
            baslik: 'Haftanın uyarıları',
            satirlar: uyarilar.map(
              (u) => `${kisaTarih(u.tarih)} · ${UYARI_ADI[u.tur]} · ${u.tarla}`,
            ),
            kaynak: 'Tarım Pusula hava taraması',
          }
        : null,
    },
  ];

  const kalan = benzersiz.filter((a) => !kullanildi.has(a.id));
  const ilceHaber = kalan.filter(
    (a) => !a.nationwide && onSayfaPuani(a, { ...okuyucu, urunler: [] }).puan >= 4,
  );
  const ilceIds = new Set(ilceHaber.map((a) => a.id));
  const ilHaber = kalan.filter((a) => !a.nationwide && !ilceIds.has(a.id));
  const ulkeHaber = kalan.filter((a) => a.nationwide);

  const sonGunler = [
    ...(ozet?.destekler ?? [])
      .filter((d) => d.sonGun)
      .map((d) => `${kisaTarih(d.sonGun!)} · ${d.baslik}`),
    ...(ozet?.tarihler ?? [])
      .filter((t) => t.tur === 'basvuru')
      .map((t) => `${kisaTarih(t.tarih)} · ${t.baslik}`),
  ];
  const sonGunKutu: GazeteKutusu | null = sonGunler.length
    ? {
        baslik: 'Son başvuru günleri',
        satirlar: [...new Set(sonGunler)].slice(0, 6),
        kaynak: 'Kurum duyuruları',
      }
    : null;

  for (const [bolum, liste, kutu] of [
    ['İlçeniz', ilceHaber, null],
    ['İliniz', ilHaber, sonGunKutu],
    ['Türkiye', ulkeHaber, null],
  ] as const) {
    for (let n = 0; n < BOLUM_SAYFA; n++) {
      const dilim = liste.slice(n * SAYFA_HABER, (n + 1) * SAYFA_HABER);
      const kutuBu = n === 0 ? kutu : null;
      if (!dilim.length && !kutuBu) break;
      sayfalar.push({
        bolum: n ? `${bolum} · 2` : bolum,
        manset: dilim[0] ? haber(dilim[0], 300) : null,
        haberler: dilim.slice(1).map((a) => haber(a, 170)),
        kutu: kutuBu,
      });
    }
  }

  const fiyatlar = ozet?.fiyatlar ?? [];
  if (fiyatlar.length)
    sayfalar.push({
      bolum: 'Piyasa',
      manset: null,
      haberler: [],
      kutu: {
        baslik: 'Haftalık hal ve borsa fiyatları',
        satirlar: fiyatlar.map(
          (f) =>
            `${f.urun} (${f.yer}): ${f.son.toLocaleString('tr-TR')} TL/kg · ${f.degisimPct > 0 ? '+' : ''}${f.degisimPct.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}% geçen haftaya göre`,
        ),
        kaynak: [...new Set(fiyatlar.map((f) => f.kaynak))].join(', '),
      },
    });
  return sayfalar;
}
