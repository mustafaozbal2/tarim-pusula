import type { AnnouncementDto, HaftalikOzetDto } from '../api/client';

/**
 * Canlı Gazete (Mustafa, 19.12.2026): uygulamadaki haberleri ve haftalık özeti eski usul gazete sayfalarına
 * dizer. Yeni kaynak yoktur; içerik arazinin duyuru akışından (il/ilçe hedefli, ülke geneli arkada) ve
 * `GET /me/haftalik-ozet`ten gelir. Baskı seçili arazinin ilçesine özeldir; ilçe haberi azsa ülke geneli
 * haberlerle tamamlanır.
 */

export interface GazeteHaberi {
  id: string | null;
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

/**
 * Sayfalar: 1 Ön sayfa (manşet + bölge haberleri + haftanın uyarıları), 2 Destek ve Hibe (duyurular + son
 * başvuru günleri), 3 Bölgeden (kalan yerel haberler), 4 Türkiye (ülke geneli), 5 Piyasa (hal ve borsa).
 * Boş sayfa basılmaz; hiçbir haber yoksa tek sayfa döner.
 */
export function gazeteSayfalari(
  duyurular: AnnouncementDto[],
  ozet: HaftalikOzetDto | null,
): GazeteSayfasi[] {
  const yerel = duyurular.filter((a) => !a.nationwide);
  const ulke = duyurular.filter((a) => a.nationwide);
  const kullanildi = new Set<string>();
  const al = (l: AnnouncementDto[], n: number, f: (a: AnnouncementDto) => boolean = () => true) => {
    const out = l.filter((a) => !kullanildi.has(a.id) && f(a)).slice(0, n);
    out.forEach((a) => kullanildi.add(a.id));
    return out;
  };
  const sayfalar: GazeteSayfasi[] = [];

  // Ön sayfa: manşet ilçeden, yoksa ülke genelinden.
  const [m] = al(yerel.length ? yerel : ulke, 1);
  const on = al(yerel, 3);
  if (on.length < 3) on.push(...al(ulke, 3 - on.length));
  const uyarilar = (ozet?.uyarilar ?? []).slice(0, 5);
  sayfalar.push({
    bolum: 'Ön Sayfa',
    manset: m ? haber(m, 320) : null,
    haberler: on.map((a) => haber(a, 150)),
    kutu: uyarilar.length
      ? {
          baslik: 'Haftanın uyarıları',
          satirlar: uyarilar.map((u) => `${kisaTarih(u.tarih)} · ${UYARI_ADI[u.tur]} · ${u.tarla}`),
          kaynak: 'Tarım Pusula hava taraması',
        }
      : null,
  });

  // Destek ve Hibe
  const destek = [...al(yerel, 4, destekMi), ...al(ulke, 4, destekMi)].slice(0, 4);
  const sonGunler = [
    ...(ozet?.destekler ?? [])
      .filter((d) => d.sonGun)
      .map((d) => `${kisaTarih(d.sonGun!)} · ${d.baslik}`),
    ...(ozet?.tarihler ?? [])
      .filter((t) => t.tur === 'basvuru')
      .map((t) => `${kisaTarih(t.tarih)} · ${t.baslik}`),
  ];
  if (destek.length || sonGunler.length)
    sayfalar.push({
      bolum: 'Destek ve Hibe',
      manset: destek[0] ? haber(destek[0], 300) : null,
      haberler: destek.slice(1).map((a) => haber(a, 170)),
      kutu: sonGunler.length
        ? {
            baslik: 'Son başvuru günleri',
            satirlar: [...new Set(sonGunler)].slice(0, 6),
            kaynak: 'Kurum duyuruları',
          }
        : null,
    });

  // Bölgeden ve Türkiye: sayfa başına manşet + 3 haber.
  for (const [bolum, liste] of [
    ['Bölgeden', yerel],
    ['Türkiye', ulke],
  ] as const) {
    const s = al(liste, 4);
    if (s.length)
      sayfalar.push({
        bolum,
        manset: haber(s[0]!, 300),
        haberler: s.slice(1).map((a) => haber(a, 170)),
        kutu: null,
      });
  }

  // Piyasa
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
