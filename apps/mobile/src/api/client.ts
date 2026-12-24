import type { CurrentDto } from '../today/weatherView';
import type { WalletDto } from '../wallet/model';
import type {
  CommandCreate,
  CommandDto,
  DeviceRegister,
  DeviceStatusDto,
  FieldCreate,
  FieldUpdate,
} from '@tarim/schemas';

/** Sunucu yanıt verdi ama hata döndü (400/403/404/429...). Yeniden denemek işe yaramaz. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Sunucuya ulaşılamadı (internet yok / zaman aşımı). Sıraya alınıp sonra denenir. */
export class NetworkError extends Error {
  constructor() {
    super('Sunucuya ulaşılamadı');
    this.name = 'NetworkError';
  }
}

export interface PusulaSourceDto {
  title: string;
  publisher?: string;
  date: string;
  version?: string;
  page?: number;
  needsBadge: boolean;
}

/** Pusula AI kısa kartı: başlık, 1-3 adım, kaynak, "Neden?". */
export interface PusulaCardDto {
  kind: 'answer' | 'refusal' | 'handoff' | 'info';
  title: string;
  steps: string[];
  sources: PusulaSourceDto[];
  why: string;
  expertQuestionId?: string;
  reason?: string;
}

/** Demo ana sayfa örnek kaydı: tarih demo gününe `gunFarki` eklenerek bulunur (kesin tarih iddiası yok). */
export interface OrnekSatirDto {
  baslik: string;
  ozet: string;
  gunFarki: number;
}

/** Ürün başına örnek ana sayfa içeriği (yalnız demo sunucusunda vardır; G22). */
export interface OrnekIcerikDto {
  urunId: string;
  urunAdi: string;
  kaynak: string;
  tarih: string;
  surum: string;
  kartlar: { baslik: string; ozet: string; gorsel: string }[];
  faaliyetZamani: OrnekSatirDto[];
  faaliyetRehberi: OrnekSatirDto[];
  erkenUyarilar: OrnekSatirDto[];
  destekler: OrnekSatirDto[];
}

// --- G24 tipleri ---
export type InstitutionKey =
  | 'bakanlik'
  | 'il_mudurlugu'
  | 'ilce_mudurlugu'
  | 'belediye'
  | 'ziraat_odasi'
  | 'kooperatif'
  | 'universite'
  | 'arastirma_enstitusu'
  | 'danismanlik';

export interface StaffRegisterBody {
  phone: string;
  code: string;
  password: string;
  name: string;
  institution: InstitutionKey;
  institutionName: string;
  province?: string;
  district?: string;
  title: string;
  registryNo: string;
  expertise: string[];
  wantsRole: 'expert' | 'institution_admin';
  kvkk: true;
}

export interface StaffProfileDto {
  userId: string;
  institution: InstitutionKey;
  institutionName: string;
  province: string | null;
  district: string | null;
  title: string;
  registryNo: string;
  expertise: string[];
  wantsRole: 'expert' | 'institution_admin';
  status: 'basvuru' | 'onayli' | 'reddedildi';
  decisionNote: string | null;
  createdAt: string;
}

export type ScopeDto =
  | { level: 'ulke' }
  | { level: 'il'; province: string }
  | { level: 'ilce'; province: string; district: string };

export interface StaffMeDto {
  profile: StaffProfileDto | null;
  roles: string[];
  mfa: boolean;
  scope: ScopeDto | null;
  scopeLabel: string | null;
}

export interface StaffAnnouncementDto {
  id: string;
  title: string;
  body: string;
  category: string | null;
  targeting: { places?: { province: string; district?: string }[]; cropIds?: string[] };
  reviewStatus: string;
  publishedAt: string;
  hasImage: boolean;
}

export interface AnnouncementCreateBody {
  sourceOrg: string;
  title: string;
  body: string;
  publishedAt: string;
  category?: 'guncel' | 'bilgilendirme' | 'yonlendirme' | 'onlem' | 'teknoloji';
  imageDataUrl?: string | null;
  targeting: {
    places: { province: string; district?: string }[];
    circle: null;
    cropIds: string[];
  };
}

export interface StaffDraftDto {
  id: string;
  title: string;
  body: string;
  category: string | null;
  sourceOrg: string;
  targeting: { places?: { province: string; district?: string }[]; cropIds?: string[] };
  publishedAt: string;
  hasImage: boolean;
  authorName: string | null;
}

export interface QueueItemDto {
  id: string;
  question: string;
  reason: string;
  hasImage: boolean;
  createdAt: string;
  province: string | null;
  district: string | null;
  cropId: string | null;
  cropName: string | null;
  mine: boolean | null;
}

export interface AnsweredItemDto {
  id: string;
  question: string;
  answer: string;
  answerSource: string;
  answeredAt: string;
  province: string | null;
  district: string | null;
  cropName: string | null;
}

export interface MyQuestionDto {
  id: string;
  question: string;
  status: 'bekliyor' | 'cevaplandi';
  answer: string | null;
  answerSource: string | null;
  answeredAt: string | null;
  createdAt: string;
  hasImage: boolean;
  assigned: boolean;
  /** Uzman cevaplamazsa Nuvia'nın geçici yapay zekâ cevabı (uzman cevabı gelince o esastır). */
  aiAnswer?: string | null;
  aiSource?: string | null;
}

/** Üretim planlaması (`GET /uretim-planlama`); sunucudaki `apps/api/src/planlama.ts` ile aynı biçim. */
export interface PlanUrunuDto {
  cropIds: string[];
  ad: string;
  urunTuik: string;
  uretim2024: number;
  uretim2025: number;
  degisimPct: number;
  yeterlilikPct: number | null;
  yeterlilikDonem: string | null;
  sinyal: 'acik-buyuyor' | 'acik' | 'dengede' | 'fazla' | 'bilinmiyor';
  aciklama: string;
  bolgemde: boolean | null;
  not: string;
}
export interface UretimPlanlamaDto {
  bolge: {
    il: string;
    ilce: string | null;
    havzaUrunleri: { id: string; ad: string }[];
    havzaKaynak: string | null;
    havzaNot: string | null;
  } | null;
  urunler: PlanUrunuDto[];
  kaynaklar: { ad: string; tarih: string; url: string; ne: string }[];
  not: string | null;
}

/** Hastalık ve zararlı radarı (`GET /radar`); sunucudaki `apps/api/src/radar.ts` ile aynı biçim. */
export interface RadarSatiriDto {
  il: string;
  ilce: string | null;
  kod: string;
  ad: string;
  bilimsel: string;
  tur: string;
  seviye: 'yuksek' | 'dikkat' | 'izleniyor';
  artiyor: boolean;
  kayit: number;
  ciftci: number;
  sonTarih: string;
  belirtiler: string[];
  onlemler: string[];
  yakin: boolean;
  urunumu: boolean;
}
export interface RadarDto {
  kapsam: 'bolge' | 'turkiye';
  guncel: string;
  kaynak: string;
  esik: { gun: number; kayit: number; ciftci: number; guven: number };
  bolgeler: { il: string; ilce: string | null }[];
  uyarilar: RadarSatiriDto[];
  izlenen: RadarSatiriDto[];
  iller?: { il: string; sorunlar: { kod: string; ad: string; kayit: number; ciftci: number }[] }[];
  not: string | null;
}

/** Maliyet defteri (`/maliyet`); sunucudaki `apps/api/src/maliyet.ts` ile aynı biçim. */
export interface MaliyetKaydiDto {
  id: string;
  fieldId: string | null;
  sezon: string;
  tur: 'gider' | 'gelir';
  kategori: string;
  tutar: number;
  miktar: number | null;
  birim: 'kg' | 'ton' | null;
  aciklama: string | null;
  tarih: string;
}
export interface MaliyetOzetiDto {
  toplamGider: number;
  toplamGelir: number;
  net: number;
  kategoriler: { kod: string; ad: string; tur: 'gider' | 'gelir'; tutar: number; pay: number }[];
  dekarBasiGider: number | null;
  satilanKg: number;
  kiloMaliyeti: number | null;
  verimKaynagi: 'satis' | 'tahmin' | null;
  ortalamaSatisFiyati: number | null;
}
export interface MaliyetDefteriDto {
  sezon: string;
  sezonlar: string[];
  tarla: {
    id: string;
    name: string;
    area: number | null;
    cropId: string | null;
    cropName: string | null;
    province: string | null;
  } | null;
  verimKg: number | null;
  kayitlar: MaliyetKaydiDto[];
  ozet: MaliyetOzetiDto;
  hal: {
    fiyat: number;
    tarih: string;
    yer: string;
    kaynak: string;
    kaynakUrl: string;
    karsilastirma: { durum: 'kar' | 'zarar' | 'basabas'; farkKg: number; marjYuzde: number } | null;
  } | null;
}
export interface MaliyetTarlalarDto {
  sezon: string;
  genel: MaliyetOzetiDto;
  tarlalar: {
    id: string;
    name: string;
    area: number | null;
    cropName: string | null;
    toplamGider: number;
    toplamGelir: number;
    net: number;
    kayit: number;
  }[];
  tarlasiz: { toplamGider: number; toplamGelir: number; net: number; kayit: number };
}
export interface MaliyetTaslakDto {
  tur: 'gider' | 'gelir';
  kategori: string;
  tutar: number | null;
  miktar: number | null;
  birim: 'kg' | 'ton' | null;
  aciklama: string;
  tarih: string;
  tam: boolean;
}
export interface YeniMaliyetKaydi {
  fieldId?: string | null;
  tur: 'gider' | 'gelir';
  kategori: string;
  tutar: number;
  miktar?: number | null;
  birim?: 'kg' | 'ton' | null;
  aciklama?: string | null;
  tarih?: string;
}

/** Haftalık özet (`GET /me/haftalik-ozet`); sunucudaki `apps/api/src/haftalik.ts` ile aynı biçim. */
export interface HaftalikOzetDto {
  hafta: string;
  bugun: string;
  destekler: {
    id: string;
    baslik: string;
    sonGun: string | null;
    kaynak: string;
    kaynakTarihi: string;
    kaynakUrl: string | null;
    tarlalar: string[];
  }[];
  tarihler: {
    tarih: string;
    baslik: string;
    tur: 'basvuru' | 'takvim';
    tarla: string | null;
    kaynak: string;
  }[];
  uyarilar: { tur: 'don' | 'kar' | 'ruzgar' | 'yagis'; tarih: string; tarla: string }[];
  fiyatlar: {
    cropId: string;
    urun: string;
    yer: string;
    son: number;
    sonTarih: string;
    onceki: number;
    oncekiTarih: string;
    degisimPct: number;
    kaynak: string;
    kaynakUrl: string;
  }[];
  not: string | null;
}

/** Kritik uyarıların SMS/WhatsApp ile de gitmesi; `whatsappHazir` sunucuda WhatsApp anahtarı var mı. */
export interface BildirimAyarDto {
  sms: boolean;
  whatsapp: boolean;
  whatsappHazir: boolean;
}

/** Tanıdık çiftçini davet et: kişisel kod, paylaşım metni, davetle katılan sayısı. */
export interface DavetDto {
  kod: string | null;
  metin: string | null;
  katilan: number;
}

export interface InboxItemDto {
  id: string;
  kind: 'uzman_cevap' | 'duyuru' | 'basvuru';
  title: string;
  body: string;
  refId: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface StaffApplicationDto extends StaffProfileDto {
  name: string | null;
  phone: string;
}

export interface FieldDto {
  id: string;
  name: string;
  province: string | null;
  district: string | null;
  village: string | null;
  lat: number | null;
  lon: number | null;
  areaDecare: number | null;
  /** Ada / parsel (isteğe bağlı, zorunlu değil). */
  parcelBlock?: string | null;
  parcelNo?: string | null;
  cropId: string | null;
  locationSource: string | null;
  clientId: string | null;
}

export interface DeviceDto {
  id: string;
  fieldId: string;
  name: string;
  kind: string;
  manufacturer?: string | null;
  model?: string | null;
  connectionMethod?: string;
  providerId?: string | null;
  /** Veri kaynağı (adaptör kimliği). */
  source?: string;
  adapterVersion?: string;
  createdAt?: string;
}

export interface ReadingsDto {
  deviceId: string;
  deviceName: string;
  metric: string;
  source: string;
  readings: { at: string; value: number; unit: string }[];
}

export type ReminderDecisionDto =
  | { kind: 'none'; reason: string }
  | {
      kind: 'due';
      type: 'nem-esigi' | 'gunluk-sulama';
      title: string;
      body: string;
      why: string[];
    };

export interface RemindersDto {
  fieldId: string;
  generatedAt: string;
  hasSensor: boolean;
  daily: ReminderDecisionDto;
  moisture: ReminderDecisionDto;
  basis: {
    dailyIsEstimate: boolean;
    note: string;
    windowDays: number;
    sinceIrrigation: string | null;
  } | null;
}

export interface SourceStampDto {
  name: string;
  date: string;
  version: string;
}

export type SavingsReportDto = {
  kind: 'report';
  days: number;
  areaDecare: number;
  traditionalMm: number;
  pusulaMm: number;
  traditionalM3: number;
  pusulaM3: number;
  savedM3: number;
  savedPct: number;
  traditionalBasis: 'olculen' | 'beyan' | 'varsayim';
  pusulaBasis: 'olculen' | 'hesap';
  isEstimate: boolean;
  pusulaStressDays: number;
  traditionalStressDays: number;
  traditionalDeepPercolationMm: number;
  pusulaDeepPercolationMm: number;
  irrigationsPusula: number;
  irrigationsTraditional: number;
  assumptions: string[];
};

// ---- İkiz Tarım (dijital ikiz) ----
export interface TwinQuantiles {
  p10: number;
  p50: number;
  p90: number;
}
export interface TwinStateDayDto {
  date: string;
  drStart: number;
  drEnd: number;
  taw: number;
  raw: number;
  ks: number;
  etc: number;
  etcAdj: number;
  rainMm: number;
  irrigationMm: number;
  deepPercolationMm: number;
  sigmaMm: number;
  corrected: { drObs: number; gain: number; source: string } | null;
  stress: boolean;
}
export interface TwinScenarioDto {
  plan:
    | { kind: 'yok' }
    | { kind: 'kural' }
    | { kind: 'bekle'; days: number }
    | { kind: 'aralik'; everyDays: number; depthMm: number }
    | { kind: 'simdi'; fraction: number }
    | { kind: 'kisintili'; fraction: number };
  label: string;
  days: { date: string; dr: TwinQuantiles; stressFraction: number; irrigationMm: number }[];
  waterMm: TwinQuantiles;
  irrigations: number;
  stressDays: TwinQuantiles;
  minKs: number;
  deepPercolationMm: number;
  etaOverEtx: TwinQuantiles;
  members: number;
  yieldLoss: {
    fraction: TwinQuantiles;
    model:
      | { kind: 'ky'; ky: number; basis: 'kaynak' | 'varsayim'; source: string }
      | { kind: 'egri'; source: string };
    caveat: string;
  };
}
export interface TwinEventDto {
  id: string;
  date: string;
  kind: 'sulama' | 'yagis';
  mm: number;
  source: string;
  note: string | null;
}
export interface NeEksemRankedDto {
  cropId: string;
  name: string;
  lifespan: 'yillik' | 'cok-yillik';
  gap: number | null;
  band: 'acik-buyuk' | 'acik' | 'dengede' | 'fazla' | 'cok-fazla' | null;
  bandLabel: string | null;
  bar: number;
  score: number;
  confidence: 'temel' | 'uydu-destekli' | 'yerinde-dogrulanmis';
  inDistrictPlan: boolean;
  inProvincePlan: boolean;
  suitability: 'cok-uygun' | 'uygun' | 'sinirda' | 'uygun-degil' | null;
  priceTrend: number | null;
  restricted: { rule: string; source: string; reviewStatus: string } | null;
  reasons: string[];
  balanceSource: { period: string; source: string; date: string } | null;
  intents: { decare: number; count: number };
  remainingQuota: number | null;
  mine: number | null;
}
export interface NeEksemDto {
  fieldId: string;
  fieldName: string;
  province: string | null;
  district: string | null;
  areaDecare: number | null;
  currentCropId: string | null;
  season: string;
  generatedAt: string;
  mode: 'oneri' | 'bilgi';
  badge: boolean;
  confidence: 'temel' | 'uydu-destekli' | 'yerinde-dogrulanmis';
  confidenceLabel: string;
  plan: { district: boolean; provinceRows: number; source: string | null; date: string | null };
  ranked: NeEksemRankedDto[];
  restricted: Omit<NeEksemRankedDto, 'intents' | 'remainingQuota' | 'mine'>[];
  noData: { cropId: string; name: string }[];
  myIntents: { id: string; cropId: string; name: string; dekar: number }[];
  weights: Record<string, unknown>;
  sources: { balance: string[]; plan: string | null; restriction: string | null; prices: string };
  assumptions: string[];
}
export interface TwinDto {
  fieldId: string;
  fieldName: string;
  cropId: string | null;
  generatedAt: string;
  today: string;
  mode: 'oneri' | 'bilgi';
  badge: boolean;
  unapproved: string[];
  params: {
    kc: number;
    thetaFc: number;
    thetaWp: number;
    rootDepthM: number;
    pTable: number;
    soilKey: string;
  };
  state: {
    days: TwinStateDayDto[];
    end: { date: string; dr: number; sigmaMm: number; taw: number; raw: number };
    assumptions: string[];
  };
  scenarios: TwinScenarioDto[];
  ruleFirstIrrigation: { date: string; mm: number } | null;
  gdd: { sum: number; baseC: number; from: string; source: string; days: number } | null;
  events: TwinEventDto[];
  observations: number;
  scorecard: { count: number; maeMm: number; coverage: number; biasMm: number };
  weather: { source: string; version: string; sample: boolean; stale: boolean; fetchedAt: string };
  sources: {
    kc: string | null;
    soil: string | null;
    waterParams: string;
    yield: string;
    method: string;
  };
  assumptions: string[];
}

export interface SavingsDto {
  fieldId: string;
  fieldName: string;
  generatedAt: string;
  period: { from: string | null; to: string | null; days: number };
  method: string;
  sources: {
    weather: SourceStampDto;
    kc: SourceStampDto | null;
    soil: SourceStampDto | null;
    waterParams: SourceStampDto | null;
  };
  singleKcNote: string;
  result: SavingsReportDto | { kind: 'none'; reason: string; missing: string[] };
}

export interface CropDto {
  id: string;
  nameTr: string;
  group: string;
  commonRank: number | null;
  needsBadge: boolean;
  canDriveAdvice: boolean;
}

export interface KcRowDto {
  id: string;
  nameTr: string;
  group: string;
  kcIni: number | null;
  kcMid: number | null;
  kcEnd: number | null;
  packVersion: number | null;
  source: string | null;
  retrievedAt: string | null;
  needsBadge: boolean;
}

export type IotOneriDto =
  | {
      durum:
        'cihaz-yok' | 'olcum-yok' | 'toprak-sec' | 'urun-verisi-yok' | 'veri-eski' | 'gecersiz';
    }
  | {
      durum: 'gerek-yok' | 'sulayin';
      tawMm: number;
      rawMm: number;
      drMm: number;
      kalanMm: number;
      netMm: number;
      hacimM3: number | null;
      acil: boolean;
    };

export interface HizmetPuanDto {
  ortalama: number | null;
  sayi: number;
}
export interface HizmetEkipmanDto {
  traktorMarka?: string | null;
  traktorModel?: string | null;
  beygir?: number | null;
  aletler?: string[];
}
export interface HizmetKartDto {
  userId: string;
  ad: string;
  telefon: string;
  isler: string[];
  ekipman: HizmetEkipmanDto;
  aciklama: string | null;
  lat: number;
  lon: number;
  il: string | null;
  ilce: string | null;
  koy: string | null;
  yaricapKm: number;
  aktif: boolean;
  updatedAt: string;
  goruntulenme: number;
}
export interface HizmetBenimDto {
  kart: HizmetKartDto | null;
  puan: HizmetPuanDto;
  yorumlar: { puan: number; yorum: string | null; tarih: string }[];
  arayanSayisi: number;
}
export interface YakinYerDto {
  id: string;
  ad: string;
  lat: number;
  lon: number;
  il: string;
  ilce: string;
  /** Başında 0 olmadan 10 hane ya da 7 haneli 444 hattı. */
  telefon: string | null;
  adres: string | null;
  mesafeKm: number;
}
export interface KartOyuDto {
  gecti: number;
  gecmedi: number;
  benim: boolean | null;
}
export interface IstasyonDto extends YakinYerDto {
  marka: string | null;
  fiyat: {
    benzin: number | null;
    motorin: number | null;
    duzey: 'ilce' | 'il';
    alindi: string;
  } | null;
  kart: KartOyuDto;
}
export type SatisDto = 'ilac' | 'gubre' | 'tohum';
export interface BayiDto extends YakinYerDto {
  satis: SatisDto[];
}
export interface YakinKunyeDto {
  kaynak: string;
  lisans: string;
  tarih: string;
}
export interface AkaryakitDto {
  istasyonlar: IstasyonDto[];
  fiyatKaynaklari: { marka: string; ad: string; sayfa: string; ulasildi: boolean }[];
  kunye: YakinKunyeDto;
}

export interface RizaDto {
  purpose: string;
  granted: boolean;
  policyVersion: string;
}
export interface EngelDto {
  userId: string;
  ad: string;
  createdAt: string;
}
export interface HizmetKisiDto {
  userId: string;
  ad: string;
  telefon: string;
  isler: string[];
  ekipman: HizmetEkipmanDto;
  aciklama: string | null;
  yer: string | null;
  mesafeKm: number;
  puan: HizmetPuanDto;
  yorumlar: { puan: number; yorum: string | null; tarih: string }[];
  benimPuanim: number | null;
  goruntulenme: number;
}

/** Arazi Kiralama (G44). */
export interface KiralikDto {
  id: string;
  ilanNo: number;
  ad: string;
  telefon: string;
  tur: 'kira' | 'ortakcilik';
  dekar: number;
  fiyatTlYil: number | null;
  sahipPay: number | null;
  sureYil: number;
  sulu: boolean | null;
  urun: string | null;
  aciklama: string | null;
  il: string | null;
  ilce: string | null;
  koy: string | null;
  adres: string | null;
  aktif: boolean;
  kiralandiAt: string | null;
  goruntulenme: number;
  createdAt: string;
  benim: boolean;
  yer: string | null;
  mesafeKm: number | null;
  /** Yalnız kendi ilanında. */
  fieldId?: string | null;
  lat?: number;
  lon?: number;
  arayanSayisi?: number;
}
export interface KiralikGirdiDto {
  fieldId?: string | null;
  ad: string;
  telefon: string;
  tur: 'kira' | 'ortakcilik';
  dekar: number;
  fiyatTlYil?: number | null;
  sahipPay?: number | null;
  sureYil: number;
  sulu?: boolean | null;
  urun?: string | null;
  aciklama?: string | null;
  adres?: string | null;
  lat: number;
  lon: number;
  aktif: boolean;
}
export interface KiralikSuzgecDto {
  lat?: number;
  lon?: number;
  tur?: 'kira' | 'ortakcilik';
  dekarMin?: number;
  dekarMax?: number;
  fiyatMax?: number;
  yaricapKm?: number;
  sulu?: 'evet' | 'hayir';
  q?: string;
}
export type PaylasGirdiDto =
  | { tur: 'ilan' | 'kiralik' | 'duyuru'; id: string }
  | { tur: 'uyari'; baslik: string; metin: string; kaynak?: string | null };
export interface IlceMudurluguDto {
  mudurluk: {
    il: string;
    ilce: string;
    telefon: string;
    eposta: string;
    adres: string;
    kaynak: string;
    tarih: string;
  } | null;
  ilMudurlugu: {
    ad: string;
    site: string;
    telefon: string | null;
    eposta: string | null;
    adres: string | null;
  } | null;
  alo: { numara: string; ad: string; kaynak: string };
}
export interface HizmetKartGirdiDto {
  ad: string;
  telefon: string;
  isler: string[];
  ekipman: {
    traktorMarka: string | null;
    traktorModel: string | null;
    beygir: number | null;
    aletler: string[];
  };
  aciklama: string | null;
  lat: number;
  lon: number;
  yaricapKm: number;
  aktif: boolean;
}

export interface IotOzetDto {
  fieldId: string;
  fieldName: string;
  cihazlar: {
    id: string;
    name: string;
    kind: string;
    son: Record<string, { value: number; at: string }>;
  }[];
  nemSeri: { saat: string; nem: number }[];
  oneri: IotOneriDto;
  azamiYasSaat: number;
  kaynaklar: {
    yontem: string;
    toprak: { ad: string; kaynak: string; surum: string } | null;
    bitki: { kaynak: string; surum: string } | null;
  };
}

export interface SoilRowDto {
  key: string;
  nameTr: string;
  thetaFc: number;
  thetaWp: number;
  source: string;
  /** Çiftçi dilinde tarif (G23). */
  hint?: string | null;
  needsBadge: boolean;
}

export interface DailyDto {
  date: string;
  tMinC: number;
  tMaxC: number;
  precipMm: number | null;
  rhMeanPct?: number | null;
  windMeanMs?: number | null;
  gustMaxMs?: number | null;
  snowCm?: number | null;
  et0OpenMeteoMm?: number | null;
}

export type FrostAssessmentDto =
  | {
      kind: 'frost';
      probability: number;
      members: number;
      level: 'none' | 'watch' | 'warning';
      thresholdC: number;
      medianMinC: number;
      minMemberC: number;
    }
  | { kind: 'none'; reason: 'uzman-onayi-bekliyor' | 'deger-yok'; badge: boolean };

export type WaterNeedDto =
  | { kind: 'water-need'; etcMmPerDay: number; kc: number; source?: string }
  | { kind: 'none'; reason: 'uzman-onayi-bekliyor' | 'deger-yok'; badge: boolean };

export interface AnnouncementDto {
  id: string;
  sourceOrg: string;
  title: string;
  body: string;
  sourceUrl: string | null;
  publishedAt: string;
  needsBadge: boolean;
  why: string;
  /** İsteğe bağlı küçük görsel (png/jpeg/webp veri adresi). */
  imageDataUrl?: string | null;
  /** G30: resmi siteden otomatik alındı (uzman onayı yok); özgün sayfa `sourceUrl`. */
  auto?: boolean;
  /** Resmi sitedeki https görsel. */
  imageUrl?: string | null;
  /** Slayt kategorisi: guncel, bilgilendirme, yonlendirme (hibe/destek/başvuru), onlem, teknoloji. */
  category?: string | null;
  /** G36: metinden bulunan başvuru son günü (YYYY-MM-DD). */
  applyUntil?: string | null;
  /** G36: ülke geneli duyuru (TÜİK, TKDK...): yerel haberlerin arkasına sıralanır. */
  nationwide?: boolean;
  /** Gazete (genis=1): tarlayla eşleşmeyen, başka bölgenin duyurusu; `why` bölge adını taşır. */
  baskaBolge?: boolean;
}

export interface CalendarEventDto {
  templateId: string;
  title: string;
  detail: string;
  stage: string | null;
  /** YYYY-MM-DD */
  start: string;
  end: string;
  ongoing: boolean;
  needsBadge: boolean;
  actionable: boolean;
  source: string;
  sourceVersion: string;
  sourceDate: string;
  why: string;
}

export interface CalendarDto {
  fieldId: string;
  today: string;
  days: number;
  cropId: string | null;
  events: CalendarEventDto[];
  note: string | null;
}

export interface TodayDto {
  fieldId: string;
  fieldName: string;
  generatedAt: string;
  weather: {
    source: string;
    /** Veri sürümü (API ve model). Eski sunucuda yoktur. */
    version?: string | null;
    /** Örnek veri (gerçek sağlayıcıya ulaşılamadı ya da demo/test). */
    sample?: boolean;
    fetchedAt: string;
    stale: boolean;
    elevationM: number;
    current: CurrentDto | null;
    today: DailyDto;
    /** 5 günlük tahmin. */
    days?: DailyDto[];
  };
  et0: { mmPerDay: number; method: string };
  waterNeed: WaterNeedDto;
  frost: {
    assessment: FrostAssessmentDto;
    date: string | null;
    dayOffset: number | null;
    stageName: string | null;
    unavailable: boolean;
    source: string;
    fetchedAt: string;
    /** G30: önümüzdeki 7 gecenin görünümü (eski sunucuda yoktur). */
    outlook?: FrostDayDto[];
  };
  /** Bu gecenin hava donu penceresi (saatlik tahmin; olgu). Eski sunucuda yoktur. */
  gece?: GeceDonuDto | null;
  /** 7 günün hava tehlikeleri (don, kar, kuvvetli rüzgâr, kuvvetli yağış). */
  tehlikeler?: TehlikeDto[];
}

export interface GeceDonuDto {
  var: boolean;
  sabah: string;
  enDusukC: number | null;
  enDusukSaat: string | null;
  baslangic: string | null;
  bitis: string | null;
  sure: number;
  tur: 'radyasyon' | 'adveksiyon' | 'karisik' | null;
  saatler: { saat: string; tempC: number }[];
  ortRuzgarMs: number | null;
  ortBulutPct: number | null;
}

export interface TehlikeDto {
  tur: 'don' | 'kar' | 'ruzgar' | 'yagis';
  tarih: string;
  gunFarki: number;
  deger: number;
  baslik: string;
}

export interface FrostDayDto {
  date: string;
  dayOffset: number;
  probability: number | null;
  level: 'none' | 'watch' | 'warning' | null;
  tMinC: number | null;
  precipMm: number | null;
  icing: boolean;
}

export interface SupportMatchDto {
  support: {
    id: string;
    title: string;
    summary: string;
    applyFrom?: string | null;
    applyTo?: string | null;
    source: string;
    sourceUrl?: string | null;
    sourceDate: string;
    sourceVersion: string;
  };
  why: string[];
  /** Taslak kayıt: çiftçi ekranında hiç gösterilmez. */
  badge: boolean;
  status: 'acik' | 'kapali' | 'donem-bilinmiyor' | 'onay-bekliyor';
}

export interface ResmiKaynakDto {
  id: string;
  name: string;
  kind: string;
  province: string | null;
  district: string | null;
  url: string;
  lastCheckedAt: string | null;
  lastStatus: string | null;
  lastNewCount: number;
}

export interface PlaceDto {
  name: string;
  lat: number;
  lon: number;
}

export interface ProposalDto {
  id: string;
  status: 'pending' | 'approved' | 'rejected';
  as: 'owner' | 'helper';
  payload: FieldCreate;
  createdAt: string;
}

export interface MarketSourceDto {
  name: string;
  date: string;
  version: string;
  url?: string;
}

export interface MarketTrendDto {
  direction: 'up' | 'down' | 'flat' | 'unknown';
  changePct30d: number | null;
  days: number;
}

export interface MarketNetDto {
  kind: 'range' | 'insufficient';
  p10: number | null;
  p50: number | null;
  p90: number | null;
  samples: number;
  assumptions: string[];
}

export interface MarketPlaceDto {
  placeId: string;
  name: string;
  province?: string | null;
  lat?: number | null;
  lon?: number | null;
  product: string;
  price: number;
  priceMin: number;
  priceMax: number;
  date: string;
  stale: boolean;
  distanceKm: number | null;
  approxLocation: boolean;
  source: MarketSourceDto;
  trend: MarketTrendDto;
  net: MarketNetDto;
}

export interface MarketDto {
  cropId: string;
  cropName: string;
  current: MarketPlaceDto | null;
  places: MarketPlaceDto[];
  national: MarketPlaceDto[];
}

export type NdviTrendDto =
  | { kind: 'drop'; latest: number; baseline: number; drop: number; date: string }
  | { kind: 'normal'; latest: number; baseline: number; date: string }
  | { kind: 'unknown'; reason: 'yetersiz-veri' };

export type NdviDto =
  | {
      kind: 'series';
      fieldId: string;
      fieldName: string;
      points: { from: string; to: string; mean: number; validFraction: number }[];
      skipped: number;
      trend: NdviTrendDto;
      source: { name: string; version: string; date: string };
      fetchedAt: string;
      stale: boolean;
      sample: boolean;
      needsBadge: true;
    }
  | { kind: 'none'; reason: 'sinir-yok' | 'veri-yok'; fieldId: string };

export interface ApiOptions {
  baseUrl: string | (() => Promise<string> | string);
  getToken: () => Promise<string | null> | string | null;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  /** Her istekten sonra: sunucudan yanıt geldi (true) ya da ağ hatası/zaman aşımı oldu (false). */
  onBaglanti?: (cevrimici: boolean) => void;
}

export function createApi(opts: ApiOptions) {
  const doFetch = opts.fetchImpl ?? fetch;

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = await opts.getToken();
    const baseUrl = typeof opts.baseUrl === 'function' ? await opts.baseUrl() : opts.baseUrl;
    const ctrl = typeof AbortController === 'undefined' ? null : new AbortController();
    const timer = ctrl ? setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 15_000) : null;
    let res: Response;
    try {
      res = await doFetch(baseUrl + path, {
        method,
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: ctrl?.signal,
      });
    } catch {
      opts.onBaglanti?.(false);
      throw new NetworkError();
    } finally {
      if (timer) clearTimeout(timer);
    }
    opts.onBaglanti?.(true);
    const text = await res.text();
    const data = text ? (JSON.parse(text) as unknown) : undefined;
    if (!res.ok) {
      const msg = (data as { message?: string | string[] } | undefined)?.message;
      throw new ApiError(res.status, Array.isArray(msg) ? msg.join('; ') : (msg ?? 'Hata'));
    }
    return data as T;
  }

  const q = encodeURIComponent;
  return {
    /** Bağlantı denemesi (çevrimdışı şeridi için). */
    health: () => request<unknown>('GET', '/health'),
    // --- G24: şifreli giriş, kayıt, yetkili ---
    register: (b: {
      phone: string;
      code: string;
      password: string;
      name?: string;
      davetKodu?: string;
      kvkk: true;
    }) => request<{ token: string; userId: string }>('POST', '/auth/register', b),
    login: (phone: string, password: string) =>
      request<{ token: string; userId: string; roles: string[]; mfaRequired: boolean }>(
        'POST',
        '/auth/login',
        { phone, password },
      ),
    /** Google ile giriş/kayıt; yeni hesapta kvkk true olmalı. */
    google: (b: { idToken: string; kvkk?: boolean; davetKodu?: string }) =>
      request<{ token: string; userId: string }>('POST', '/auth/google', b),
    resetPassword: (b: { phone: string; code: string; password: string }) =>
      request<{ token: string; userId: string }>('POST', '/auth/password/reset', b),
    staffRegister: (b: StaffRegisterBody) =>
      request<{ token: string; userId: string }>('POST', '/auth/staff/register', b),
    mfaSmsRequest: () => request<{ expiresInSeconds: number }>('POST', '/auth/mfa/sms/request'),
    mfaSmsVerify: (code: string) => request<{ ok: true }>('POST', '/auth/mfa/sms/verify', { code }),
    logout: () => request<void>('POST', '/auth/logout'),
    staffMe: () => request<StaffMeDto>('GET', '/staff/me'),
    staffAnnouncements: () => request<StaffAnnouncementDto[]>('GET', '/staff/announcements'),
    createAnnouncement: (b: AnnouncementCreateBody) =>
      request<{ id: string; reviewStatus: string }>('POST', '/announcements', b),
    staffDrafts: () => request<StaffDraftDto[]>('GET', '/staff/drafts'),
    approveAnnouncement: (id: string) =>
      request<{ id: string }>('POST', `/announcements/${q(id)}/approve`),
    deleteAnnouncement: (id: string) => request<unknown>('DELETE', `/announcements/${q(id)}`),
    expertQueue: () => request<QueueItemDto[]>('GET', '/pusula/queue'),
    expertAnswered: () => request<AnsweredItemDto[]>('GET', '/pusula/answered'),
    questionImage: (id: string) =>
      request<{ mime: string; base64: string } | null>('GET', `/pusula/queue/${q(id)}/image`),
    answerQuestion: (id: string, b: { answer: string; source: string; cacheable: boolean }) =>
      request<{ id: string }>('POST', `/pusula/queue/${q(id)}/answer`, b),
    myQuestions: () => request<MyQuestionDto[]>('GET', '/pusula/my'),
    inbox: () => request<InboxItemDto[]>('GET', '/me/notifications'),
    inboxRead: () => request<{ ok: true }>('POST', '/me/notifications/read'),
    staffApplications: () => request<StaffApplicationDto[]>('GET', '/panel/staff'),
    staffDecision: (userId: string, approve: boolean, note?: string) =>
      request<{ status: string }>('POST', `/panel/staff/${q(userId)}/decision`, { approve, note }),
    requestOtp: (phone: string) => request<{ ok: boolean }>('POST', '/auth/otp/request', { phone }),
    verifyOtp: (phone: string, code: string) =>
      request<{ token: string; userId: string }>('POST', '/auth/otp/verify', { phone, code }),
    /** Yalnız demo sunucusunda vardır; başka yerde 404 (ApiError) döner. */
    demoInfo: () =>
      request<{ demo: true; code: string; farmerPhone: string; staffPhone: string }>(
        'GET',
        '/demo/info',
      ),
    /** Ürünün örnek ana sayfa içeriği. Yalnız demo sunucusunda vardır; başka yerde 404 (ApiError). */
    ornekIcerik: (cropId: string) =>
      request<OrnekIcerikDto>('GET', `/demo/ornek-icerik/${q(cropId)}`),
    provinces: () => request<string[]>('GET', '/places/provinces'),
    districts: (province: string) =>
      request<string[]>('GET', `/places/districts?province=${q(province)}`),
    villages: (province: string, district: string, search?: string) =>
      request<PlaceDto[]>(
        'GET',
        `/places/villages?province=${q(province)}&district=${q(district)}${search ? `&q=${q(search)}` : ''}`,
      ),
    resmiKaynaklar: () => request<{ sources: ResmiKaynakDto[] }>('GET', '/resmi-kaynaklar'),
    marketCrops: () => request<{ id: string; name: string }[]>('GET', '/market/crops'),
    marketPrices: (cropId: string, fieldId?: string) =>
      request<MarketDto>(
        'GET',
        `/market/prices?crop=${q(cropId)}${fieldId ? `&fieldId=${q(fieldId)}` : ''}`,
      ),
    wallet: () => request<WalletDto>('GET', '/me/wallet'),
    exportData: () => request<unknown>('GET', '/me/export'),
    /** Hesap silme (KVKK/Play): kullanıcıya ait tüm veri sunucuda silinir. Onay sözcüğü SIL. */
    deleteAccount: () => request<undefined>('DELETE', '/me', { confirm: 'SIL' }),
    revokeShare: (id: string) => request<undefined>('DELETE', `/me/shares/${q(id)}`),
    today: (fieldId: string) => request<TodayDto>('GET', `/fields/${q(fieldId)}/today`),
    ndvi: (fieldId: string) => request<NdviDto>('GET', `/fields/${q(fieldId)}/ndvi`),
    calendar: (fieldId: string, days = 90) =>
      request<CalendarDto>('GET', `/fields/${q(fieldId)}/calendar?days=${days}`),
    supports: (fieldId: string) =>
      request<{ matches: SupportMatchDto[]; today: string }>(
        'GET',
        `/supports?fieldId=${q(fieldId)}`,
      ),
    announcements: (fieldId: string, genis = false) =>
      request<{ announcements: AnnouncementDto[] }>(
        'GET',
        `/fields/${q(fieldId)}/announcements${genis ? '?genis=1' : ''}`,
      ),
    haftalikOzet: () => request<HaftalikOzetDto>('GET', '/me/haftalik-ozet'),
    uretimPlanlama: () => request<UretimPlanlamaDto>('GET', '/uretim-planlama'),
    radar: (kapsam: 'bolge' | 'turkiye') => request<RadarDto>('GET', `/radar?kapsam=${kapsam}`),
    maliyet: (p: { sezon?: string; field?: string }) =>
      request<MaliyetDefteriDto>(
        'GET',
        `/maliyet?${[p.sezon ? `sezon=${q(p.sezon)}` : '', p.field ? `field=${q(p.field)}` : '']
          .filter(Boolean)
          .join('&')}`,
      ),
    maliyetTarlalar: (sezon?: string) =>
      request<MaliyetTarlalarDto>('GET', `/maliyet/tarlalar${sezon ? `?sezon=${q(sezon)}` : ''}`),
    maliyetEkle: (body: YeniMaliyetKaydi) => request<{ id: string }>('POST', '/maliyet', body),
    maliyetSil: (id: string) => request<void>('DELETE', `/maliyet/${q(id)}`),
    maliyetSesten: (metin: string) =>
      request<MaliyetTaslakDto>('POST', '/maliyet/sesten', { metin }),
    maliyetVerim: (fieldId: string, sezon: string, verimKg: number) =>
      request<{ ok: boolean }>('PUT', '/maliyet/verim', { fieldId, sezon, verimKg }),
    davet: () => request<DavetDto>('GET', '/me/davet'),
    bildirimAyar: () => request<BildirimAyarDto>('GET', '/me/bildirim-ayar'),
    bildirimAyarKaydet: (body: { sms?: boolean; whatsapp?: boolean }) =>
      request<BildirimAyarDto>('PATCH', '/me/bildirim-ayar', body),
    registerPush: (token: string, platform: 'ios' | 'android' | 'web') =>
      request<{ ok: boolean }>('POST', '/me/push-token', { token, platform }),
    crops: () => request<CropDto[]>('GET', '/crops'),
    kcTable: () => request<KcRowDto[]>('GET', '/crops/kc-table'),
    soils: () => request<SoilRowDto[]>('GET', '/soils'),
    devices: () => request<DeviceDto[]>('GET', '/devices'),
    registerDevice: (body: DeviceRegister) =>
      request<DeviceDto & { sample: boolean; message: string }>('POST', '/devices', body),
    iotOzet: (fieldId: string, toprak?: string) =>
      request<IotOzetDto>(
        'GET',
        `/fields/${q(fieldId)}/iot${toprak ? `?toprak=${q(toprak)}` : ''}`,
      ),
    yakinAkaryakit: (lat: number, lon: number) =>
      request<AkaryakitDto>('GET', `/yakin/akaryakit?lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}`),
    yakitKartBildir: (id: string, gecti: boolean) =>
      request<KartOyuDto>('PUT', `/yakin/akaryakit/${q(id)}/kart`, { gecti }),
    yakinBayi: (lat: number, lon: number, satis?: SatisDto) =>
      request<{ bayiler: BayiDto[]; kunye: YakinKunyeDto }>(
        'GET',
        `/yakin/bayi?lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}${satis ? `&satis=${satis}` : ''}`,
      ),
    hizmetBenim: () => request<HizmetBenimDto>('GET', '/hizmet/benim'),
    hizmetKaydet: (b: HizmetKartGirdiDto) => request<HizmetBenimDto>('PUT', '/hizmet/benim', b),
    hizmetSil: () => request<undefined>('DELETE', '/hizmet/benim'),
    hizmetYakin: (fieldId: string, is?: string) =>
      request<{ fieldId: string; fieldName: string; kisiler: HizmetKisiDto[] }>(
        'GET',
        `/hizmet/yakin?fieldId=${q(fieldId)}${is ? `&is=${q(is)}` : ''}`,
      ),
    hizmetIletisim: (userId: string, b: { fieldId?: string; is?: string }) =>
      request<{ telefon: string }>('POST', `/hizmet/${q(userId)}/iletisim`, b),
    hizmetPuanla: (userId: string, b: { puan: number; yorum: string | null }) =>
      request<HizmetPuanDto>('POST', `/hizmet/${q(userId)}/puan`, b),
    kiralikListe: (f: KiralikSuzgecDto) => {
      const s = Object.entries(f)
        .filter(([, v]) => v !== undefined && v !== '')
        .map(([k, v]) => `${k}=${q(String(v))}`)
        .join('&');
      return request<KiralikDto[]>('GET', `/kiralama${s ? '?' + s : ''}`);
    },
    kiralikBenim: () => request<KiralikDto[]>('GET', '/kiralama/benim'),
    kiralikAyrinti: (id: string) => request<KiralikDto>('GET', `/kiralama/${q(id)}`),
    kiralikOlustur: (b: KiralikGirdiDto) => request<KiralikDto>('POST', '/kiralama', b),
    kiralikGuncelle: (id: string, b: KiralikGirdiDto) =>
      request<KiralikDto>('PUT', `/kiralama/${q(id)}`, b),
    kiralikKaldir: (id: string) => request<{ id: string }>('POST', `/kiralama/${q(id)}/kaldir`),
    kiralikKiralandi: (id: string) =>
      request<{ id: string }>('POST', `/kiralama/${q(id)}/kiralandi`),
    kiralikIletisim: (id: string) =>
      request<{ telefon: string }>('POST', `/kiralama/${q(id)}/iletisim`),
    /** Şikâyet: Arazime Bakan kartı ya da kiralık arazi ilanı (yönetici kuyruğuna düşer). */
    sikayet: (b: {
      hedefTur: 'hizmet' | 'kiralik';
      hedefId: string;
      neden: 'dolandiricilik' | 'uygunsuz' | 'yaniltici' | 'taciz' | 'diger';
      aciklama?: string;
    }) => request<{ kaydedildi: boolean; yeni: boolean }>('POST', '/pazar/sikayet', b),
    rizalar: () => request<RizaDto[]>('GET', '/me/consents'),
    rizaVer: (b: RizaDto) => request<RizaDto>('POST', '/me/consents', b),
    /** Engelleme: Arazi Kiralama ve Arazime Bakan'da iki yönde geçerli. */
    engeller: () => request<EngelDto[]>('GET', '/engel'),
    engelle: (b: { hedefTur: 'hizmet' | 'kiralik'; hedefId: string }) =>
      request<{ engelledim: boolean }>('POST', '/engel', b),
    engelKaldir: (userId: string) =>
      request<{ engelledim: boolean }>('DELETE', `/engel/${q(userId)}`),
    /** Paylaşım kartı: kısa bağlantı ve WhatsApp'a hazır mesaj. */
    paylas: (b: PaylasGirdiDto) =>
      request<{ url: string; mesaj: string; baslik: string }>('POST', '/paylas', b),
    ilceMudurlugu: (il: string, ilce?: string | null) =>
      request<IlceMudurluguDto>(
        'GET',
        `/ilce-mudurlugu?il=${q(il)}${ilce ? `&ilce=${q(ilce)}` : ''}`,
      ),
    /** Cihaz anahtarını (yeniden) üretir; sır yalnız bu yanıtta görünür. */
    cihazAnahtari: (id: string) =>
      request<{ deviceId: string; secret: string; olcumKodu: string }>(
        'POST',
        `/devices/${q(id)}/provision`,
      ),
    deleteDevice: (id: string) => request<undefined>('DELETE', `/devices/${q(id)}`),
    readings: (id: string, metric = 'soil-moisture', hours = 72) =>
      request<ReadingsDto>('GET', `/devices/${q(id)}/readings?metric=${q(metric)}&hours=${hours}`),
    addReadings: (id: string, csv: string) =>
      request<{ inserted: number; duplicates: number; rejected: number; errors: unknown[] }>(
        'POST',
        `/devices/${q(id)}/readings`,
        { csv },
      ),
    reminders: (fieldId: string, params: string) =>
      request<RemindersDto>('GET', `/fields/${q(fieldId)}/reminders?${params}`),
    twin: (fieldId: string, params = '') =>
      request<TwinDto>('GET', `/fields/${q(fieldId)}/twin${params ? `?${params}` : ''}`),
    twinAddEvent: (
      fieldId: string,
      e: { onDate: string; kind: 'sulama' | 'yagis'; mm: number; note?: string },
    ) => request<{ id: string }>('POST', `/fields/${q(fieldId)}/twin/events`, e),
    twinRemoveEvent: (fieldId: string, eventId: string) =>
      request<undefined>('DELETE', `/fields/${q(fieldId)}/twin/events/${q(eventId)}`),
    neEksem: (fieldId: string) => request<NeEksemDto>('GET', `/fields/${q(fieldId)}/ne-eksem`),
    neEksemNiyet: (fieldId: string, b: { cropId: string; dekar: number }) =>
      request<{ id: string; season: string }>('POST', `/fields/${q(fieldId)}/ne-eksem/niyet`, b),
    neEksemNiyetSil: (fieldId: string, niyetId: string) =>
      request<undefined>('DELETE', `/fields/${q(fieldId)}/ne-eksem/niyet/${q(niyetId)}`),
    savings: (fieldId: string, params: string) =>
      request<SavingsDto>('GET', `/fields/${q(fieldId)}/savings?${params}`),
    deviceStatus: (id: string) => request<DeviceStatusDto>('GET', `/devices/${q(id)}/status`),
    /** Sulama komutu ASLA çevrimdışı sıraya alınmaz: geç icra edilen vana komutu tehlikelidir. */
    sendCommand: (id: string, body: CommandCreate) =>
      request<CommandDto>('POST', `/devices/${q(id)}/commands`, body),
    fields: () => request<FieldDto[]>('GET', '/fields'),
    createField: (f: FieldCreate) => request<FieldDto>('POST', '/fields', f),
    deleteField: (id: string) => request<void>('DELETE', `/fields/${q(id)}`),
    updateField: (id: string, patch: FieldUpdate) =>
      request<FieldDto>('PATCH', `/fields/${q(id)}`, patch),
    pusulaAsk: (body: {
      question: string;
      fieldId?: string;
      image?: { mime: 'image/jpeg' | 'image/png' | 'image/webp'; base64: string };
    }) => request<{ card: PusulaCardDto }>('POST', '/pusula/ask', body),
    robotSohbet: (body: {
      soru: string;
      urun?: string | null;
      il?: string | null;
      gecmis?: string[];
    }) =>
      request<{ cevap: string; yonlendir: string | null; kaynak: string }>(
        'POST',
        '/robot/sohbet',
        body,
      ),
    robotFoto: (body: {
      soru?: string | null;
      urun?: string | null;
      il?: string | null;
      gorsel: { mime: 'image/jpeg' | 'image/png' | 'image/webp'; base64: string };
    }) =>
      request<{ cevap: string; kaynak: string; guven?: number | null; olasilar?: string[] }>(
        'POST',
        '/robot/foto',
        body,
      ),
    /** Yapay zekâ cevabını bildir (yanlış, sakıncalı, zararlı): yönetim panelinde incelenir. */
    robotBildir: (body: {
      mesaj: string;
      neden: 'yanlis' | 'sakincali' | 'zararli' | 'diger';
      not?: string | null;
    }) => request<{ alindi: boolean }>('POST', '/robot/bildir', body),
    robotSes: (metin: string) =>
      request<{ ses: { mime: string; ses_b64: string } | null }>('POST', '/robot/ses', { metin }),
    nearbyCreateCode: () => request<{ code: string; expiresAt: string }>('POST', '/nearby/codes'),
    nearbyClaim: (code: string, field: FieldCreate) =>
      request<{ proposalId: string }>('POST', '/nearby/claim', { code, field }),
    nearbyProposals: () => request<ProposalDto[]>('GET', '/nearby/proposals'),
    nearbyDecide: (id: string, approve: boolean) =>
      request<{ status: string }>('POST', `/nearby/proposals/${id}/decision`, { approve }),
  };
}

export type Api = ReturnType<typeof createApi>;
