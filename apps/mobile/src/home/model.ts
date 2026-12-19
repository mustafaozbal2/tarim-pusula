import { duyuruCizim, ornekCizim } from './cizim';
import { gorselAnahtari, gorselUri, gosterilir } from '../today/duyuru';
import { haberGorselEslesen } from '../today/haberGorseli';
import type {
  AnnouncementDto,
  CalendarDto,
  CalendarEventDto,
  OrnekIcerikDto,
  SupportMatchDto,
  TodayDto,
} from '../api/client';
import type { ImageName } from '../assets';
import { dayText, rangeText } from '../calendar/model';
import { frostCardModel } from '../today/model';

/** Ana sayfadaki sekmeler (docs/ANASAYFA_SPEC.md + sensör verileri). */
export type HomeTab = 'zaman' | 'rehber' | 'uyari' | 'hibe' | 'sensor' | 'hepsi';
export const HOME_TABS: { key: HomeTab; label: string }[] = [
  { key: 'zaman', label: 'Faaliyet Zamanı' },
  { key: 'rehber', label: 'Faaliyet Rehberi' },
  { key: 'uyari', label: 'Erken Uyarılar' },
  { key: 'hibe', label: 'Hibe, Kredi ve Desteklemeler' },
  { key: 'sensor', label: 'Sensör Verileri' },
  { key: 'hepsi', label: 'Hepsi' },
];

export interface HomeRow {
  id: string;
  /** Satırın gösterdiği tür; "Hepsi" sekmesi rehber dışındakileri toplar. */
  kind: Exclude<HomeTab, 'hepsi'> | 'duyuru';
  /** YYYY-MM-DD */
  date: string;
  title: string;
  /** Dokununca açılan ayrıntı. */
  detail: string;
  /** Kaynak + tarih (+ sürüm) etiketi; atıfsız satır yoktur (değişmez kural 2). */
  source: string;
  tone: 'normal' | 'warning';
  /** "Hepsi" sekmesinde gösterilmez (takvimden gelen rehber satırı, zaman satırının tekrarıdır). */
  hideInAll?: boolean;
  /** Demo örnek verisi (kaynak etiketi "Örnek veri (demo)"). */
  sample?: boolean;
}

const MONTHS = [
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

/** Tarih kutusu: üç satır (ay / gün / yıl). Girdi ISO tarih ya da tarih-saat. */
export function dateBox(iso: string): { month: string; day: string; year: string } {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return { month: MONTHS[(m ?? 1) - 1] ?? '', day: String(d ?? ''), year: String(y ?? '') };
}

export interface HomeInput {
  calendar: CalendarDto | null;
  today: TodayDto | null;
  supports: SupportMatchDto[];
  announcements: AnnouncementDto[];
  /** Ürünün demo örnek içeriği (yalnız demo sunucusu verir); gerçek modda null. */
  sample?: OrnekIcerikDto | null;
  /** Bugünün yerel tarihi (YYYY-MM-DD): örnek satırların tarihi buna göre hesaplanır. */
  todayIso?: string;
  /** Seçili arazinin adı (birden çok arazi varken satırların başına yazılır). */
  seciliAd?: string;
  /** Kullanıcının diğer arazileri: işleri ve uyarıları da gösterilir. */
  digerleri?: DigerArazi[];
  /** Çiftçinin takvime kendi aldığı notlar (bugün ve sonrası). */
  notlar?: { id: string; tarih: string; metin: string }[];
}

/** Her sekmede gösterilecek kayıt sayısı; demo örnek verisi gerçek kaydı bu sayıya tamamlar. */
export const ROWS_PER_TAB = 5;

/** ISO tarihe gün ekler (UTC hesabı; saat dilimi kayması olmaz). */
export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + n)).toISOString().slice(0, 10);
}

/** Yerel takvim günü (YYYY-MM-DD). */
export function localIso(now = new Date()): string {
  const p = (v: number) => String(v).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

const SAMPLE_KINDS: [Exclude<HomeRow['kind'], 'duyuru'>, keyof OrnekIcerikDto][] = [
  ['zaman', 'faaliyetZamani'],
  ['rehber', 'faaliyetRehberi'],
  ['uyari', 'erkenUyarilar'],
  ['hibe', 'destekler'],
];

/**
 * Demo: her sekmeyi gerçek (onaylı) kayıtlardan sonra örnek veriyle ROWS_PER_TAB'a tamamlar.
 * Örnek satırlar uyarı tonunda DEĞİLDİR (Dikkat rozeti yakmaz) ve kaynakları "Örnek veri (demo)"dur.
 */
function sampleRows(rows: HomeRow[], sample: OrnekIcerikDto, todayIso: string): HomeRow[] {
  const out: HomeRow[] = [];
  const src = `${sample.kaynak} · ${sample.surum} · ${sample.tarih}`;
  for (const [kind, key] of SAMPLE_KINDS) {
    const have = rows.filter((r) => r.kind === kind).length;
    const list = sample[key] as OrnekIcerikDto['faaliyetZamani'];
    list.slice(0, Math.max(0, ROWS_PER_TAB - have)).forEach((r, i) => {
      out.push({
        id: `ornek-${kind}-${sample.urunId}-${i}`,
        kind,
        date: addDays(todayIso, r.gunFarki),
        title: r.baslik,
        detail: r.ozet,
        source: src,
        tone: 'normal',
        sample: true,
      });
    });
  }
  return out;
}

/** Kayan şerit kartı: onaylı duyuru ya da demo örnek kartı. */
export interface HomeCard {
  id: string;
  title: string;
  /** images/ yuvası (kart_1..5); duyurunun kendi görseli varsa `uri` öncelikli. */
  image: ImageName;
  uri?: string | null;
  /** Duyuru kartıysa duyuru kimliği; örnek kartsa sıra numarası. */
  announcementId?: string;
  sampleIndex?: number;
}

/** Kayan şeritteki en çok kart sayısı (G23: 10-12 kart). */
export const MAX_CARDS = 12;
// kart_10 (oyuncak örümcek robot) profesyonel durmadığı için yedek havuzdan çıkarıldı (TP-T3).
const CARD_IMAGES = Array.from(
  { length: MAX_CARDS },
  (_, i) => `kart_${i + 1}.jpg` as ImageName,
).filter((f) => f !== 'kart_10.jpg');
/**
 * Yedek havuz: kart görselleri bitince konuya özgü kütüphane fotoğrafları da kullanılır; şeritte (12 kart)
 * aynı fotoğraf hiçbir zaman iki kez çıkmaz. Hayvancılık fotoğrafları yedeğe girmez (uygulama bitkisel üretim).
 */
const YEDEK_HAVUZ: ImageName[] = [
  ...CARD_IMAGES,
  ...(
    [
      'haber_bugday',
      'haber_meyve',
      'haber_sulama',
      'haber_sera',
      'haber_zeytin',
      'haber_uzum',
      'haber_domates',
      'haber_narenciye',
      'haber_pamuk',
    ] as const
  ).map((n) => `${n}.jpg` as ImageName),
  'genis_tarla.jpg',
  'genis_ciftciler.jpg',
];

/**
 * Şerit: önce onaylı duyurular (uzman içerikleri), sonra demo örnek kartları; en çok MAX_CARDS.
 * Görsel her zaman vardır ve şeritte aynı görsel iki kez kullanılmaz (duyurunun kendi görseli yoksa).
 */
export function homeCards(
  announcements: AnnouncementDto[],
  sample: OrnekIcerikDto | null | undefined,
): HomeCard[] {
  const anns = announcements.filter(gosterilir).slice(0, MAX_CARDS);
  const samples = (sample?.kartlar ?? [])
    .slice(0, Math.max(0, MAX_CARDS - anns.length))
    .map((k, i) => ({
      id: `ornek-kart-${i}`,
      title: k.baslik,
      image: /^kart_[1-5]\.jpg$/.test(k.gorsel)
        ? (k.gorsel as ImageName)
        : (`kart_${(i % 5) + 1}.jpg` as ImageName),
      uri: ornekCizim(k.baslik),
      sampleIndex: i,
    }));
  // Duyurular, örnek kartların kullanmadığı görselleri alır: şeritte aynı görsel iki kez görünmez.
  const used = new Set<string>(samples.map((c) => c.image));
  const gorulen = new Set<string>();
  const cards: HomeCard[] = anns.map((a, i) => {
    // Yedek fotoğraf (çizim gelmezse): konuya uyan, şeritte henüz kullanılmamış olan.
    const konu = haberGorselEslesen(a);
    const serbest = YEDEK_HAVUZ.filter((f) => !used.has(f));
    const image =
      konu && !used.has(konu) ? konu : (serbest[i % Math.max(1, serbest.length)] ?? 'kart_1.jpg');
    used.add(image);
    // Duyurunun kendi görseli varsa o; yoksa ya da başka kartla aynıysa içeriğe özgü çizim.
    const kendi = gorselUri(a);
    const uri = kendi && !gorulen.has(gorselAnahtari(kendi)) ? kendi : duyuruCizim(a.id);
    gorulen.add(gorselAnahtari(uri));
    return { id: `duyuru-${a.id}`, title: a.title, image, uri, announcementId: a.id };
  });
  return [...cards, ...samples];
}

/**
 * Arazi adının yazı boyutu: kutuya tek satırda sığacak en büyük boyut (19 px'ten 13 px'e kadar).
 * Manrope orta kalınlıkta ortalama harf genişliği ≈ 0,55 x yazı boyutu (ölçülerek seçildi).
 */
export function fitFontSize(text: string, boxWidth: number, max = 19, min = 13): number {
  const len = Math.max(1, [...text].length);
  return Math.max(min, Math.min(max, Math.floor(boxWidth / (len * 0.55))));
}

export const SICAK_ESIK_C = 38;
export const YAGIS_ESIK_MM = 25;

const gunAdi = (n: number): string => (n <= 0 ? 'Bugün' : n === 1 ? 'Yarın' : `${n} gün sonra`);

/**
 * Erken uyarılar: tahmin edilen hava olaylarından (gerçek tahmin verisi; kaynak + tarih satırda). Yalnız
 * ölçülen/tahmin edilen değer bildirilir, ilaç/uygulama önerisi yoktur (kural 1-2); mevsimle çelişen satır
 * üretilmez çünkü satır yalnız tahminde o olay varsa çıkar (ör. Kasım'da "başaklanma" gibi evre iddiası yok).
 */
export function havaUyariSatirlari(today: TodayDto, todayIso: string): HomeRow[] {
  const w = today.weather as TodayDto['weather'] | undefined;
  if (!w) return [];
  const rows: HomeRow[] = [];
  const source = `${w.source} · ${w.fetchedAt.slice(0, 10)}`;
  const t0 = Date.parse(`${todayIso}T00:00:00Z`);
  for (const d of w.days ?? []) {
    const n = Math.round((Date.parse(`${d.date}T00:00:00Z`) - t0) / 86_400_000);
    if (!Number.isFinite(n) || n < 0 || n > 4) continue;
    if (d.tMaxC >= SICAK_ESIK_C) {
      rows.push({
        id: `uyari-sicak-${d.date}`,
        kind: 'uyari',
        date: d.date,
        title: `${gunAdi(n)} yüksek sıcaklık bekleniyor (${Math.round(d.tMaxC)}°)`,
        detail: `Tahmini en yüksek sıcaklık ${Math.round(d.tMaxC)}°, en düşük ${Math.round(d.tMinC)}°.`,
        source,
        tone: 'normal',
      });
    }
    if (d.precipMm !== null && d.precipMm >= YAGIS_ESIK_MM) {
      rows.push({
        id: `uyari-yagis-${d.date}`,
        kind: 'uyari',
        date: d.date,
        title: `${gunAdi(n)} çok yağış bekleniyor (${Math.round(d.precipMm)} mm)`,
        detail: `Tahmini günlük yağış ${Math.round(d.precipMm)} mm.`,
        source,
        tone: 'normal',
      });
    }
  }
  // Sunucunun hava tehlikeleri (WMO/FAO tanımlı olgular): hava donu, kar, kuvvetli rüzgâr.
  for (const t of today.tehlikeler ?? []) {
    if (t.tur === 'yagis') continue; // yukarıda hesaplandı
    rows.push({
      id: `uyari-${t.tur}-${t.tarih}`,
      kind: 'uyari',
      date: t.tarih,
      title: t.baslik,
      detail:
        t.tur === 'don'
          ? 'Hava sıcaklığı 0° ve altına iniyor (tahmin). Açık ve durgun gecede bitki yüzeyi daha soğuk olabilir.'
          : t.tur === 'kar'
            ? 'Kar yağışı bekleniyor (tahmin). Sera ve örtü altı yapılarını kontrol edin.'
            : 'Kuvvetli rüzgâr bekleniyor (tahmin). Örtü, sera naylonu ve fidan bağlarını kontrol edin.',
      source,
      tone: t.tur === 'don' ? 'warning' : 'normal',
    });
  }
  return rows;
}

/**
 * Tüm satırlar: yalnız ONAYLI ve kaynaklı bilgi. Onaysız (needsBadge/badge) satır hiç üretilmez ve
 * ekranda "onay bekliyor" yazısı da çıkmaz (G19.7, değişmez kural 1).
 */
/** Diğer araziler: seçili olmasa da onların işleri ve uyarıları da ana sayfada görünür. */
export interface DigerArazi {
  ad: string;
  today: TodayDto | null;
  calendar: CalendarDto | null;
}

/** "Ev" · "Ev, Tarlam" · "Ev, Tarlam ve 2 arazi" */
export function araziEtiketi(adlar: string[]): string {
  const t = [...new Set(adlar)];
  return t.length <= 2 ? t.join(', ') : `${t.slice(0, 2).join(', ')} ve ${t.length - 2} arazi`;
}

/**
 * Resmî haberin ana sayfa sekmesi: başvuru/hibe/destek → Hibe sekmesi; önlem (don, zararlı, hastalık) →
 * Erken Uyarılar; bilgilendirme ve teknoloji → Faaliyet Rehberi; diğerleri yalnız "Hepsi".
 */
export function duyuruSekmesi(kategori: string | null | undefined): HomeRow['kind'] {
  switch (kategori) {
    case 'yonlendirme':
      return 'hibe';
    case 'onlem':
      return 'uyari';
    case 'bilgilendirme':
    case 'teknoloji':
      return 'rehber';
    default:
      return 'duyuru';
  }
}

export function buildHomeRows(input: HomeInput): HomeRow[] {
  const rows: HomeRow[] = [];
  const kaynaklar: DigerArazi[] = [
    { ad: input.seciliAd ?? '', today: input.today, calendar: input.calendar },
    ...(input.digerleri ?? []),
  ];
  const cokArazi = kaynaklar.length > 1;
  const onEk = (adlar: string[]) => (cokArazi ? `${araziEtiketi(adlar)}: ` : '');
  // Takvim: aynı iş (aynı ürün şablonu, aynı gün) birden çok arazide varsa tek satırda arazi adlarıyla.
  const isler = new Map<string, { e: CalendarEventDto; adlar: string[] }>();
  for (const k of kaynaklar)
    for (const e of k.calendar?.events ?? []) {
      if (e.needsBadge || !e.source) continue;
      const key = `${e.templateId}-${e.start}`;
      const m = isler.get(key) ?? { e, adlar: [] };
      m.adlar.push(k.ad);
      isler.set(key, m);
    }
  for (const { e, adlar } of isler.values()) {
    const src = `${e.source} · ${e.sourceVersion} · ${e.sourceDate}`;
    rows.push({
      id: `zaman-${e.templateId}-${e.start}`,
      kind: 'zaman',
      date: e.start,
      title: `${onEk(adlar)}${e.title} (${rangeText(e)})`,
      detail: e.detail,
      source: src,
      tone: 'normal',
    });
    rows.push({
      id: `rehber-${e.templateId}-${e.start}`,
      kind: 'rehber',
      date: e.start,
      title: `${onEk(adlar)}${e.detail ? `${e.title}: ${e.detail}` : e.title}`,
      detail: e.why,
      source: src,
      tone: 'normal',
      hideInAll: true,
    });
  }
  const bugun = input.todayIso ?? localIso();
  for (const n of input.notlar ?? []) {
    if (n.tarih < bugun) continue;
    rows.push({
      id: `not-${n.id}`,
      kind: 'zaman',
      date: n.tarih,
      title: `Notum: ${n.metin}`,
      detail: 'Takvime kendi aldığın not. 2 gün ve 1 gün önce, bir de o gün sabah bildirim gelir.',
      source: 'Kendi notun',
      tone: 'normal',
    });
  }
  kaynaklar.forEach((k, i) => {
    if (!k.today) return;
    const f = frostCardModel(k.today.frost);
    if (f.kind === 'warning' || f.kind === 'watch') {
      rows.push({
        id: `uyari-don-${i}`,
        kind: 'uyari',
        // Yerel gün (UTC değil): gece yarısından sonra UTC tarihi dünü gösterir ve uyarı listenin altına düşerdi.
        date: bugun,
        title: `${onEk([k.ad])}${f.title}`,
        detail: `${f.body} ${f.why}`,
        source: `${k.today.frost.source} · ${k.today.frost.fetchedAt.slice(0, 10)}`,
        tone: 'warning',
      });
    }
    for (const r of havaUyariSatirlari(k.today, bugun))
      rows.push({ ...r, id: `${r.id}-${i}`, title: `${onEk([k.ad])}${r.title}` });
  });
  for (const m of input.supports) {
    if (m.badge || m.status === 'kapali' || m.status === 'onay-bekliyor') continue;
    const s = m.support;
    if (!s.source || !s.sourceDate) continue;
    rows.push({
      id: `hibe-${s.id}`,
      kind: 'hibe',
      date: s.applyFrom ?? s.sourceDate,
      title: s.title,
      detail: [s.summary, ...m.why].filter(Boolean).join(' · '),
      source: `${s.source} · ${s.sourceVersion} · ${s.sourceDate}`,
      tone: 'normal',
    });
  }
  for (const a of input.announcements) {
    if (!gosterilir(a) || !a.sourceOrg) continue;
    const kaynak = `${a.sourceOrg} · ${a.publishedAt.slice(0, 10)}`;
    rows.push({
      id: `duyuru-${a.id}`,
      // G36: resmî haber konusuna göre kendi sekmesine de düşer (hibe/destek, erken uyarı, rehber).
      kind: duyuruSekmesi(a.category),
      date: a.publishedAt.slice(0, 10),
      title: a.title,
      detail: a.body,
      source: kaynak,
      tone: 'normal',
    });
    // Başvuru son günü olan duyuru "Faaliyet Zamanı"nda son gün satırı olur (geçmiş son gün yazılmaz).
    if (a.applyUntil && a.applyUntil >= bugun) {
      rows.push({
        id: `songun-${a.id}`,
        kind: 'zaman',
        date: a.applyUntil,
        title: `Son başvuru günü: ${a.title}`,
        detail: a.body,
        source: kaynak,
        tone: 'normal',
        hideInAll: true,
      });
    }
  }
  if (input.sample) rows.push(...sampleRows(rows, input.sample, input.todayIso ?? localIso()));
  // Bugün ve sonrası önce (yakından uzağa: yapılacaklar), geçmiş sonra (en yeniden eskiye: son duyurular
  // ilk ekranda görünsün). Aynı günde gerçek (onaylı) kayıt örnek veriden önce gelir.
  const today = input.todayIso ?? localIso();
  const upcoming = (r: HomeRow) => r.date >= today;
  return rows.sort((a, b) => {
    if (upcoming(a) !== upcoming(b)) return upcoming(a) ? -1 : 1;
    if (a.date !== b.date) return upcoming(a) === a.date < b.date ? -1 : 1;
    if (Boolean(a.sample) !== Boolean(b.sample)) return a.sample ? 1 : -1;
    return a.id < b.id ? -1 : 1;
  });
}

/**
 * Sekmeye göre satırlar. "Hepsi" hepsini birleştirir; yalnız takvimden gelen rehber satırları çıkar
 * (onlar aynı işin açıklamasıdır; tekrar olmasın).
 */
export function rowsForTab(rows: HomeRow[], tab: HomeTab): HomeRow[] {
  if (tab === 'hepsi') return rows.filter((r) => !r.hideInAll);
  return rows.filter((r) => r.kind === tab);
}

/** Sol köşe "Dikkat" rozetinin sayısı: yalnız aktif VE onaylı uyarılar. */
export function attentionCount(rows: HomeRow[]): number {
  return rows.filter((r) => r.kind === 'uyari' && r.tone === 'warning').length;
}

/** Sekme boşken kısa, dürüst metin. */
export function emptyText(tab: HomeTab): string {
  switch (tab) {
    case 'zaman':
      return 'Yaklaşan iş ya da başvuru son günü yok. Takvime kendi notunu ekleyebilirsin.';
    case 'rehber':
      return 'Bölgen için yeni bir bilgilendirme yok. Resmî siteler günde 5 kez taranıyor; gelince burada görünür.';
    case 'uyari':
      return 'Şu an erken uyarı yok. Hava değişirse burada görünür.';
    case 'hibe':
      return 'Bölgen için açık hibe, kredi ya da destek duyurusu yok. Resmî siteler günde 5 kez taranıyor.';
    default:
      return 'Bu hafta için önemli bir kayıt yok.';
  }
}

/** Kayan şeritte sıradaki kart (döngüsel). */
export function nextCardIndex(current: number, count: number): number {
  return count <= 0 ? 0 : (current + 1) % count;
}

export const CARD_INTERVAL_MS = 3000;

/** Yavaş başlayıp yavaş duran geçiş eğrisi (kübik giriş-çıkış): 0→0, 0.5→0.5, 1→1. */
export const yumusak = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);

/** İl, ilçe satırı: "Isparta, Merkez". */
export function placeLine(f: {
  province: string | null;
  district: string | null;
  village: string | null;
}): string {
  return [f.province, f.district].filter(Boolean).join(', ') || f.village || '';
}

export { dayText };
