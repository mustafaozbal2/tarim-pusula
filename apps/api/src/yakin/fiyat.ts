import { foldTr } from '../places';
import { parseRobots, robotsAllows, type RobotsRules } from '../market/robots';

/** Fiyatını ilçe ya da il bazında kendi sitesinde yayınlayan dağıtım şirketleri. */
export type FiyatMarkasi = 'opet' | 'po' | 'tp' | 'aytemiz';

export interface FiyatSatiri {
  /** Sadeleştirilmiş ilçe (ya da il) adı; bkz. `anahtar`. */
  yer: string;
  benzin: number | null;
  motorin: number | null;
}
export interface BulunanFiyat {
  benzin: number | null;
  motorin: number | null;
  /** Fiyat ilçenin mi, il genelinin mi. */
  duzey: 'ilce' | 'il';
}

const ILLER =
  'Adana,Adıyaman,Afyonkarahisar,Ağrı,Amasya,Ankara,Antalya,Artvin,Aydın,Balıkesir,Bilecik,Bingöl,Bitlis,Bolu,Burdur,Bursa,Çanakkale,Çankırı,Çorum,Denizli,Diyarbakır,Edirne,Elazığ,Erzincan,Erzurum,Eskişehir,Gaziantep,Giresun,Gümüşhane,Hakkari,Hatay,Isparta,Mersin,İstanbul,İzmir,Kars,Kastamonu,Kayseri,Kırklareli,Kırşehir,Kocaeli,Konya,Kütahya,Malatya,Manisa,Kahramanmaraş,Mardin,Muğla,Muş,Nevşehir,Niğde,Ordu,Rize,Sakarya,Samsun,Siirt,Sinop,Sivas,Tekirdağ,Tokat,Trabzon,Tunceli,Şanlıurfa,Uşak,Van,Yozgat,Zonguldak,Aksaray,Bayburt,Karaman,Kırıkkale,Batman,Şırnak,Bartın,Ardahan,Iğdır,Yalova,Karabük,Kilis,Osmaniye,Düzce'.split(
    ',',
  );

/** Yer adı karşılaştırma anahtarı: yalnız küçük Latin harf ("K.MARAŞ" ~ "kmaras", "Kâğıthane" ~ "kagithane"). */
export function anahtar(ad: string): string {
  const s = foldTr(ad.normalize('NFC').replace(/[âÂ]/g, 'a').replace(/[îÎ]/g, 'i'))
    .normalize('NFD')
    .replace(/[^a-z]/g, '');
  return s === 'eyup' ? 'eyupsultan' : s;
}

const PLAKA = new Map(ILLER.map((ad, i) => [anahtar(ad), i + 1]));
export const plakaKodu = (il: string): number | null => PLAKA.get(anahtar(il)) ?? null;

/** İstanbul'da fiyat iki yakada ayrıdır; ilçe bulunamayınca yaka fiyatı kullanılır. */
const ANADOLU = new Set(
  'Adalar,Ataşehir,Beykoz,Çekmeköy,Kadıköy,Kartal,Maltepe,Pendik,Sancaktepe,Sultanbeyli,Şile,Tuzla,Ümraniye,Üsküdar'
    .split(',')
    .map(anahtar),
);

/** "76,87" / "76.87" > 76.87; litre fiyatı olamayacak değer (boş, tire, bozuk) null. */
function tl(s: string | undefined): number | null {
  const m = /(\d{1,3})[.,](\d{1,2})(?!\d)/.exec(s ?? '');
  if (!m) return null;
  const n = Number(`${m[1]}.${m[2]}`);
  return n >= 10 && n <= 500 ? n : null;
}

const duzMetin = (html: string) =>
  html
    .replace(/<(span|sup) class="without-tax">[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Petrol Ofisi, TP ve Aytemiz sayfalarındaki fiyat tablosu; sütunlar başlık adından bulunur. */
export function tabloOku(html: string): FiyatSatiri[] {
  const bas = html.search(/<table/i);
  if (bas < 0) return [];
  const son = html.slice(bas).search(/<\/table>/i);
  const tablo = son < 0 ? html.slice(bas) : html.slice(bas, bas + son);
  const satirlar = tablo
    .split(/<tr\b/i)
    .slice(1)
    .map((r) =>
      r
        .split(/<t[dh]\b[^>]*>/i)
        .slice(1)
        .map(duzMetin),
    );
  const [baslik, ...govde] = satirlar;
  if (!baslik) return [];
  const b = baslik.findIndex((h) => /kursunsuz|benzin/.test(anahtar(h)));
  const m = baslik.findIndex((h) => /diesel|motorin/.test(anahtar(h)));
  if (b < 0 || m < 0) return [];
  return govde
    .map((c) => ({ yer: anahtar(c[0] ?? ''), benzin: tl(c[b]), motorin: tl(c[m]) }))
    .filter((r) => r.yer && (r.benzin !== null || r.motorin !== null));
}

export function opetOku(json: string): FiyatSatiri[] {
  const veri = JSON.parse(json) as {
    districtName?: string;
    prices?: { productCode?: string; amount?: number }[];
  }[];
  if (!Array.isArray(veri)) return [];
  const al = (d: (typeof veri)[number], kod: string) =>
    tl(d.prices?.find((p) => p.productCode === kod)?.amount?.toFixed(2));
  return veri
    .map((d) => ({
      yer: anahtar(d.districtName ?? ''),
      benzin: al(d, 'A100'),
      motorin: al(d, 'A121'),
    }))
    .filter((r) => r.yer && (r.benzin !== null || r.motorin !== null));
}

const ortanca = (l: number[]) =>
  l.length === 0 ? null : [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) / 2)]!;

/** Önce ilçe satırı; yoksa ilin (İstanbul'da yakanın) satırı; o da yoksa ilin ortanca fiyatı. */
export function fiyatBul(satirlar: FiyatSatiri[], il: string, ilce: string): BulunanFiyat | null {
  if (satirlar.length === 0) return null;
  const i = anahtar(il);
  const c = anahtar(ilce.replace(/\s+merkez$/i, ''));
  const tam = c && c !== i ? satirlar.find((r) => r.yer === c) : undefined;
  if (tam) return { benzin: tam.benzin, motorin: tam.motorin, duzey: 'ilce' };
  const yaka = i === 'istanbul' ? (ANADOLU.has(c) ? 'anadolu' : 'avrupa') : null;
  const genel = satirlar.find((r) =>
    yaka ? r.yer === `istanbul${yaka}` : r.yer === i || r.yer === 'merkez',
  );
  if (genel) return { benzin: genel.benzin, motorin: genel.motorin, duzey: 'il' };
  return {
    benzin: ortanca(satirlar.flatMap((r) => (r.benzin === null ? [] : [r.benzin]))),
    motorin: ortanca(satirlar.flatMap((r) => (r.motorin === null ? [] : [r.motorin]))),
    duzey: 'il',
  };
}

export const FIYAT_KAYNAKLARI: Record<FiyatMarkasi, { ad: string; sayfa: string }> = {
  opet: { ad: 'Opet', sayfa: 'https://www.opet.com.tr/akaryakit-fiyatlari' },
  po: { ad: 'Petrol Ofisi', sayfa: 'https://www.petrolofisi.com.tr/akaryakit-fiyatlari' },
  tp: { ad: 'Türkiye Petrolleri', sayfa: 'https://www.tppd.com.tr/akaryakit-fiyatlari' },
  aytemiz: {
    ad: 'Aytemiz',
    sayfa: 'https://www.aytemiz.com.tr/akaryakit-fiyatlari/benzin-fiyatlari',
  },
};

function adresler(marka: FiyatMarkasi, il: string): string[] {
  const kod = plakaKodu(il);
  if (kod === null) return [];
  const slug = anahtar(il);
  switch (marka) {
    case 'opet':
      // Opet İstanbul'u iki yaka olarak yayınlar (34 Anadolu, 934 Avrupa).
      return (kod === 34 ? [34, 934] : [kod]).map(
        (k) =>
          `https://api.opet.com.tr/api/fuelprices/prices?ProvinceCode=${String(k).padStart(2, '0')}&IncludeAllProducts=true`,
      );
    case 'po':
      return [`https://www.petrolofisi.com.tr/akaryakit-fiyatlari/${slug}-akaryakit-fiyatlari`];
    case 'tp':
      return [`https://www.tppd.com.tr/${slug}-akaryakit-fiyatlari`];
    case 'aytemiz':
      return [FIYAT_KAYNAKLARI.aytemiz.sayfa];
  }
}

type FetchFn = (
  url: string,
  init?: { headers?: Record<string, string>; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

const USER_AGENT = 'TarimPusulaBot/0.1 (akaryakit fiyati okuyucu; egitim projesi)';
const SAAT = 3_600_000;
/** Aynı sayfa en çok bu sıklıkla çekilir. */
const TAZE_MS = 3 * SAAT;
/** Kaynağa ulaşılamazsa bu yaşa kadar olan son fiyat, alındığı saatle birlikte gösterilir. */
const ESKI_MS = 24 * SAAT;
const HATA_BEKLE_MS = 10 * 60_000;

export interface MarkaFiyati {
  satirlar: FiyatSatiri[];
  /** Fiyatın kaynaktan alındığı an. */
  alindi: Date;
}

/** Şirketlerin yayınladığı fiyatları il il çeker; bellekte tutar. Yasaklı yol çekilmez (robots.txt). */
export class YakitFiyatlari {
  private readonly bellek = new Map<string, MarkaFiyati>();
  private readonly hata = new Map<string, number>();
  private readonly suren = new Map<string, Promise<MarkaFiyati | null>>();
  private readonly robots = new Map<string, { kural: RobotsRules; at: number }>();

  constructor(
    private readonly fetchFn: FetchFn,
    private readonly now: () => Date,
  ) {}

  private async cek(url: string): Promise<{ status: number; body: string }> {
    let son: unknown;
    for (let i = 0; i < 2; i++) {
      try {
        const r = await this.fetchFn(url, {
          headers: { 'user-agent': USER_AGENT, accept: '*/*' },
          signal: AbortSignal.timeout(7_000),
        });
        return { status: r.status, body: await r.text() };
      } catch (e) {
        son = e;
      }
    }
    throw son;
  }

  private async izinli(adres: string): Promise<boolean> {
    const u = new URL(adres);
    const t = this.now().getTime();
    let k = this.robots.get(u.origin);
    if (!k || t - k.at > ESKI_MS) {
      const r = await this.cek(`${u.origin}/robots.txt`);
      if (r.status >= 500) return false;
      k = { kural: parseRobots(r.status < 400 ? r.body : ''), at: t };
      this.robots.set(u.origin, k);
    }
    return robotsAllows(k.kural, u.pathname + u.search);
  }

  private async getir(marka: FiyatMarkasi, urls: string[]): Promise<MarkaFiyati | null> {
    const satirlar: FiyatSatiri[] = [];
    for (const url of urls) {
      if (!(await this.izinli(url))) return null;
      const r = await this.cek(url);
      if (r.status >= 400) return null;
      satirlar.push(...(marka === 'opet' ? opetOku(r.body) : tabloOku(r.body)));
    }
    return satirlar.length > 0 ? { satirlar, alindi: this.now() } : null;
  }

  async al(marka: FiyatMarkasi, il: string): Promise<MarkaFiyati | null> {
    const urls = adresler(marka, il);
    const key = urls[0];
    if (!key) return null;
    const t = this.now().getTime();
    const eldeki = this.bellek.get(key);
    const yas = eldeki ? t - eldeki.alindi.getTime() : Infinity;
    if (eldeki && yas < TAZE_MS) return eldeki;
    const yedek = eldeki && yas < ESKI_MS ? eldeki : null;
    if (t - (this.hata.get(key) ?? -Infinity) < HATA_BEKLE_MS) return yedek;
    let is = this.suren.get(key);
    if (!is) {
      is = this.getir(marka, urls)
        .catch(() => null)
        .then((f) => {
          if (f) this.bellek.set(key, f);
          else this.hata.set(key, this.now().getTime());
          return f;
        })
        .finally(() => this.suren.delete(key));
      this.suren.set(key, is);
    }
    return (await is) ?? yedek;
  }
}
