import type { AnnouncementDto, HaftalikOzetDto } from '../api/client';
import type { ImageName } from '../assets';
import { gorselAnahtari, gorselUri } from '../today/duyuru';
import { haberGorselAdi } from '../today/haberGorseli';

/**
 * Pusula Gazete (Mustafa, 19.12.2026): uygulamadaki haberleri ve haftalık özeti eski usul gazete sayfalarına
 * dizer. Yeni kaynak yoktur; içerik arazilerin duyuru akışından ve `GET /me/haftalik-ozet`ten gelir.
 * İlk sayfa kişiye özeldir (ilçesi, arazileri, ürünleri); arka sayfalar sırayla ilçe, il, Türkiye haberleri.
 */

export interface GazeteFoto {
  /** Resmî sitedeki fotoğraf; yoksa `ad` (kütüphane) kullanılır. */
  uri: string | null;
  ad: ImageName;
}
export interface GazeteHaberi {
  id: string | null;
  /** Ön sayfada neden seçildi (ör. "Akhisar için"). */
  neden?: string;
  baslik: string;
  ozet: string;
  kaynak: string;
  tarih: string | null;
  foto: GazeteFoto | null;
}
export interface GazeteKutusu {
  baslik: string;
  satirlar: string[];
  kaynak: string | null;
}
export type GazeteRenk = 'yesil' | 'kirmizi' | 'mavi' | 'turuncu' | 'turkuaz';
export interface GazeteBlok {
  /** Sayfa içi alt başlık (ör. "İLÇENİZ"); tek blokta null. */
  etiket: string | null;
  manset: GazeteHaberi | null;
  haberler: GazeteHaberi[];
}
export interface GazeteSayfasi {
  bolum: string;
  renk: GazeteRenk;
  bloklar: GazeteBlok[];
  kutular: GazeteKutusu[];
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

/** Sayı numarası: yılın kaçıncı haftası (gazete haftalıktır). */
export function sayiNo(iso: string): number {
  const [y, a, g] = iso.slice(0, 10).split('-').map(Number) as [number, number, number];
  const gun = Math.round((Date.UTC(y, a - 1, g) - Date.UTC(y, 0, 1)) / 86_400_000) + 1;
  return Math.ceil(gun / 7);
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
    ...(a.baskaBolge && a.why ? { neden: a.why } : {}),
    baslik: a.title,
    ozet: kisalt(a.body, ozetEn),
    kaynak: a.sourceOrg,
    tarih: a.publishedAt ? a.publishedAt.slice(0, 10) : null,
    foto: null,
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

/**
 * Sayfalar (en çok 4): 1 Ön Sayfa (kişiye özel manşet + 3 haber + haftanın uyarıları), 2 İlçe ve İl,
 * 3 Türkiye, 4 Piyasa ve Başvurular (haftalık özet kutuları). Boş sayfa basılmaz; her haber bir kez.
 * Fotoğraf: haberin resmî sitedeki görseli, yoksa konusuna uygun kütüphane fotoğrafı; gazetede aynı
 * fotoğraf iki kez çıkmaz (yalnız her bloğun manşeti ve ilk haberi fotoğraflıdır).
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
  const fotoKullanildi = new Set<string>();
  const fotolu = (a: AnnouncementDto, h: GazeteHaberi): GazeteHaberi => {
    const uri = gorselUri(a);
    const ad = haberGorselAdi(a);
    const anahtar = uri ? gorselAnahtari(uri) : ad;
    if (fotoKullanildi.has(anahtar) || fotoKullanildi.has(ad)) return h;
    fotoKullanildi.add(anahtar);
    fotoKullanildi.add(ad);
    return { ...h, foto: { uri, ad } };
  };
  const blok = (
    etiket: string | null,
    liste: AnnouncementDto[],
    toplam: number,
    mansetEn = 300,
    digerEn = 170,
    ilkFoto = true,
  ): GazeteBlok => {
    const secilen = liste.slice(0, toplam);
    secilen.forEach((a) => kullanildi.add(a.id));
    const [m, ...diger] = secilen;
    return {
      etiket,
      manset: m ? fotolu(m, haber(m, mansetEn)) : null,
      haberler: diger.map((a, i) => {
        const h = haber(a, digerEn);
        return i === 0 && ilkFoto ? fotolu(a, h) : h;
      }),
    };
  };

  // 1. Ön sayfa: en yüksek puanlı 4 haber (eşitlikte en yeni).
  // Başka bölgenin haberi ön sayfaya yalnız yerel haber yetmezse girer (okuyucunun ilçesi ve ili önce gelir).
  const sirali = [...puanli].sort(
    (x, y) => Number(!!x.a.baskaBolge) - Number(!!y.a.baskaBolge) || y.puan - x.puan,
  );
  const on = sirali.slice(0, 4);
  const onBlok = blok(
    '',
    on.map((x) => x.a),
    4,
    320,
    150,
  );
  const neden = new Map(on.map((x) => [x.a.id, x.neden]));
  for (const h of [onBlok.manset, ...onBlok.haberler])
    if (h && neden.get(h.id ?? '')) h.neden = neden.get(h.id ?? '');
  const uyarilar = (ozet?.uyarilar ?? []).slice(0, 5);
  const sayfalar: GazeteSayfasi[] = [
    {
      bolum: 'Ön Sayfa · Size Özel',
      renk: 'yesil',
      bloklar: [{ ...onBlok, etiket: null }],
      kutular: uyarilar.length
        ? [
            {
              baslik: 'Haftanın uyarıları',
              satirlar: uyarilar.map(
                (u) => `${kisaTarih(u.tarih)} · ${UYARI_ADI[u.tur]} · ${u.tarla}`,
              ),
              kaynak: 'Tarım Pusula hava taraması',
            },
          ]
        : [],
    },
  ];

  const kalan = () => benzersiz.filter((a) => !kullanildi.has(a.id));
  // Bölge sayfası asla boş kalmaz: ilçe, il, (az kaldıysa) çevre iller, o da azsa Türkiye geneli ile genişler.
  const ilceIlk = kalan().filter(
    (a) => !a.nationwide && !a.baskaBolge && onSayfaPuani(a, { ...okuyucu, urunler: [] }).puan >= 4,
  );
  const ilceBlok = ilceIlk.length ? blok('İLÇENİZ', ilceIlk, 3) : null;
  const ilListe = kalan().filter((a) => !a.nationwide && !a.baskaBolge);
  const ilBlok = ilListe.length ? blok('İLİNİZ', ilListe, 4) : null;
  const bolge = [ilceBlok, ilBlok].filter((x): x is GazeteBlok => !!x);
  const sayilan = () => bolge.reduce((n, b) => n + (b.manset ? 1 : 0) + b.haberler.length, 0);
  if (sayilan() < 3) {
    const cevre = kalan().filter((a) => a.baskaBolge);
    if (cevre.length) bolge.push(blok('ÇEVRE İLLER', cevre, 4));
  }
  if (sayilan() < 3) {
    const ulkeDolgu = kalan().filter((a) => a.nationwide);
    if (ulkeDolgu.length) bolge.push(blok('TÜRKİYE GENELİ', ulkeDolgu, 3 - sayilan() + 1));
  }
  if (bolge.length)
    sayfalar.push({
      bolum: 'İlçe ve İl Haberleri',
      renk: 'mavi',
      bloklar: bolge,
      kutular: [],
    });

  // Türkiye sayfası: ülke geneli haberler; yoksa kalan çevre il haberleriyle dolar.
  const ulke = kalan().filter((a) => a.nationwide);
  const ulkeListe = ulke.length ? ulke : kalan().filter((a) => a.baskaBolge);
  if (ulkeListe.length)
    sayfalar.push({
      bolum: ulke.length ? 'Türkiye' : 'Türkiye ve Çevre İller',
      renk: 'turuncu',
      bloklar: [blok(null, ulkeListe, 6, 300, 170)],
      kutular: [],
    });

  const sonGunler = [
    ...(ozet?.destekler ?? [])
      .filter((d) => d.sonGun)
      .map((d) => `${kisaTarih(d.sonGun!)} · ${d.baslik}`),
    ...(ozet?.tarihler ?? [])
      .filter((t) => t.tur === 'basvuru')
      .map((t) => `${kisaTarih(t.tarih)} · ${t.baslik}`),
  ];
  const kutular: GazeteKutusu[] = [];
  if (sonGunler.length)
    kutular.push({
      baslik: 'Son başvuru günleri',
      satirlar: [...new Set(sonGunler)].slice(0, 6),
      kaynak: 'Kurum duyuruları',
    });
  const fiyatlar = ozet?.fiyatlar ?? [];
  if (fiyatlar.length)
    kutular.push({
      baslik: 'Haftalık hal ve borsa fiyatları',
      satirlar: fiyatlar.map(
        (f) =>
          `${f.urun} (${f.yer}): ${f.son.toLocaleString('tr-TR')} TL/kg · ${f.degisimPct > 0 ? '+' : ''}${f.degisimPct.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}% geçen haftaya göre`,
      ),
      kaynak: [...new Set(fiyatlar.map((f) => f.kaynak))].join(', '),
    });
  if (kutular.length)
    sayfalar.push({ bolum: 'Piyasa ve Başvurular', renk: 'turkuaz', bloklar: [], kutular });
  return sayfalar;
}
