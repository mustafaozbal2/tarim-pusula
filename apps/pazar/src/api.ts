import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { BEKLEMELER, hataMetni, yenidenDenenir } from './yeniden';

/**
 * Pusula Pazar sunucu istemcisi. Sunucu Tarım Pusula API'sidir (aynı hesap, /pazar/* uçları).
 * Adres: EXPO_PUBLIC_API_URL, yoksa canlı Tarım Pusula sunucusu.
 */
export const API_URL = (
  process.env['EXPO_PUBLIC_API_URL'] || 'https://tarim-pusula-api.onrender.com'
).replace(/\/+$/, '');

/** Sunucu sürüm yollamayan eski uygulamaya kilo fiyatlı ilanı göstermez; değer yalnız varlığıyla önemlidir. */
const SURUM = Constants.expoConfig?.version ?? '0.3.0';

const TOKEN_KEY = 'pazar.token';

// Web'de güvenli depo yok: tarayıcı deposu kullanılır.
const depo = {
  get: (): Promise<string | null> =>
    Platform.OS === 'web'
      ? Promise.resolve(globalThis.localStorage?.getItem(TOKEN_KEY) ?? null)
      : SecureStore.getItemAsync(TOKEN_KEY),
  set: (v: string | null): Promise<void> => {
    if (Platform.OS === 'web') {
      if (v) globalThis.localStorage?.setItem(TOKEN_KEY, v);
      else globalThis.localStorage?.removeItem(TOKEN_KEY);
      return Promise.resolve();
    }
    return v ? SecureStore.setItemAsync(TOKEN_KEY, v) : SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};

let token: string | null = null;
let oturumDustu: (() => void) | null = null;

export async function tokenYukle(): Promise<string | null> {
  token = await depo.get();
  return token;
}
export async function tokenYaz(t: string | null): Promise<void> {
  token = t;
  await depo.set(t);
}
export function oturumDusunce(fn: () => void) {
  oturumDustu = fn;
}

export class ApiHata extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const uyu = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Tek deneme: ağ hatasında status 0. Gövde JSON değilse (ör. ağ geçidi HTML sayfası) yok sayılır. */
async function dene(method: string, path: string, gonderilen: string | null, body?: unknown) {
  const iptal = new AbortController();
  const sure = setTimeout(() => iptal.abort(), 30_000);
  try {
    const res = await fetch(API_URL + path, {
      method,
      signal: iptal.signal,
      headers: {
        'content-type': 'application/json',
        'x-pazar-surum': SURUM,
        ...(gonderilen ? { authorization: `Bearer ${gonderilen}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let data: unknown;
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      data = undefined;
    }
    return { status: res.status, ok: res.ok, data };
  } catch {
    return { status: 0, ok: false, data: undefined };
  } finally {
    clearTimeout(sure);
  }
}

async function istek<T>(method: string, path: string, body?: unknown): Promise<T> {
  const gonderilen = token;
  let r = await dene(method, path, gonderilen, body);
  // Anlık kesinti ya da sunucu uyanırken: birkaç saniye bekleyip yeniden dene.
  for (const ms of BEKLEMELER) {
    if (!yenidenDenenir(r.status, method)) break;
    await uyu(ms);
    r = await dene(method, path, gonderilen, body);
  }
  // Yalnız bu istekte giden oturum reddedildiyse düşür (yükleme sırasında jetonsuz giden istek, sonradan
  // yüklenen geçerli oturumu silmesin).
  if (r.status === 401 && gonderilen && gonderilen === token) {
    await tokenYaz(null);
    oturumDustu?.();
  }
  if (!r.ok) {
    const m = (r.data as { message?: string | string[] } | undefined)?.message;
    throw new ApiHata(r.status, hataMetni(r.status, Array.isArray(m) ? m.join('; ') : (m ?? null)));
  }
  return r.data as T;
}

// ---------------------------------------------------------------- tipler

export type Rol = 'ciftci' | 'esnaf' | 'bayi';
export interface Puan {
  ortalama: number | null;
  sayi: number;
}
export interface Profil {
  rol: Rol;
  isletmeAdi: string | null;
  vergiNo: string | null;
  province: string;
  district: string | null;
  durum: 'onay-bekliyor' | 'onayli' | 'askida';
}
export interface ProfilYanit {
  profil: Profil | null;
  oneri: { rol: Rol; province: string | null; district: string | null } | null;
  urunlerim: { id: string; ad: string }[];
  puan: Puan;
}
export interface Talep {
  id: string;
  cropId: string;
  urun: string;
  miktarKg: number;
  /** Henüz anlaşılmamış miktar. */
  kalanKg: number;
  sonTarih: string;
  fiyatTlKg: number | null;
  aciklama: string | null;
  province: string;
  district: string | null;
  createdAt: string;
}
export interface BolgeTalep extends Talep {
  esnafAdi: string;
  esnafPuan: Puan;
  sohbetId: string | null;
  benimUrunum: boolean;
  ayniIlce: boolean;
  /** Bu esnafla aynı ürün için daha önce anlaştınız. */
  tanidik: boolean;
  /** Başka ilçeden (komşu ilçe genişlemesi). */
  komsu: boolean;
}
export interface BenimTalep extends Talep {
  durum: 'acik' | 'anlasildi' | 'kapandi';
  teklifSayisi: number;
}
export const KATEGORILER = [
  ['mahsul', 'Ürün'],
  ['traktor', 'Traktör'],
  ['ekipman', 'Ekipman'],
  ['sulama', 'Sulama'],
  ['yedek-parca', 'Yedek parça'],
  ['tohum-fide', 'Tohum, fide'],
  ['diger', 'Diğer'],
] as const;
export type Kategori = (typeof KATEGORILER)[number][0];
export const kategoriAdi = (k: string) => KATEGORILER.find(([id]) => id === k)?.[1] ?? k;

export interface Ilan {
  id: string;
  kategori: Kategori;
  baslik: string;
  fiyatTl: number;
  durumUrun: 'sifir' | 'ikinci-el';
  province: string;
  district: string | null;
  createdAt: string;
  sahipAdi: string;
  sahipRol: Rol | null;
  sahipPuan: Puan;
  benim: boolean;
  kapakFoto: number | null;
  ilanNo: number;
  goruntulenme: number;
  favoride: boolean;
  /** Yalnız ürün (mahsul) ilanında: fiyat TL/kg'dır. */
  cropId: string | null;
  urun: string | null;
  miktarKg: number | null;
  /** Yalnız "Sana önerilen" listesinde: neden önerildi (ör. "Zeytin araziniz için"). */
  neden?: string | null;
  /** Yalnız kendi ilanlarımda ve ayrıntıda: yenilenmediği için listeden düştü. */
  suresiDoldu?: boolean;
  /** Yalnız favoriler listesinde. */
  satildi?: boolean;
  aktif?: boolean;
}
export interface IlanAyrinti extends Ilan {
  aciklama: string;
  aktif: boolean;
  sohbetId: string | null;
  fotolar: number[];
  telefon: string | null;
  satildiAt: string | null;
  fiyatGecmisi: { fiyatTl: number; tarih: string }[];
  /** Yalnız sahibi görür. */
  favoriSayisi: number | null;
}
export type Sira = 'yeni' | 'ucuz' | 'pahali';
export type Sure = '48s' | '1h' | '1a';
export interface IlanSuzgec {
  kategori?: string;
  il?: string;
  ilce?: string;
  q?: string;
  durumUrun?: string;
  fiyatMin?: number;
  fiyatMax?: number;
  sure?: Sure;
  sira?: Sira;
  sonNo?: number;
  sonFiyat?: number;
  adet?: number;
}
export interface SohbetOzet {
  id: string;
  talepId: string | null;
  ilanId: string | null;
  benimRolum: 'alici' | 'satici';
  karsiAd: string;
  konu: string;
  sonMesaj: string | null;
  okunmamis: number;
  anlasildi: boolean;
  sonMesajAt: string;
}
export interface AramaKosulu {
  kategori?: Kategori | null;
  kelime?: string | null;
  il?: string | null;
  ilce?: string | null;
  durumUrun?: 'sifir' | 'ikinci-el' | null;
  fiyatMin?: number | null;
  fiyatMax?: number | null;
}
export interface KayitliArama extends AramaKosulu {
  id: string;
  bildirim: boolean;
  /** Son bakıştan beri çıkan uygun ilan. */
  yeni: number;
}
export interface HalFiyati {
  urunAdi: string;
  yer: string;
  il: string | null;
  enAz: number;
  enCok: number;
  tarih: string;
  kaynak: string;
}
export interface Mesaj {
  id: number;
  metin: string;
  teklifFiyat: number | null;
  teklifMiktar: number | null;
  createdAt: string;
  benim: boolean;
}
export interface Sohbet {
  id: string;
  benimRolum: 'alici' | 'satici';
  karsi: { ad: string; rol: Rol | null; puan: Puan };
  konu:
    | {
        tur: 'talep';
        id: string;
        baslik: string;
        miktarKg: number;
        fiyatTlKg: number | null;
        sonTarih: string;
        durum: string;
      }
    | {
        tur: 'ilan';
        id: string;
        baslik: string;
        fiyatTl: number;
        aktif: boolean;
        satildi: boolean;
        miktarKg: number | null;
      };
  anlasma: { fiyat: number; miktar: number | null; tarih: string } | null;
  benimPuanim: number | null;
  engelledim: boolean;
  /** İki taraftan biri engelledi: yazışma kapalı. */
  kapali: boolean;
  /** Daha eski mesaj var, gösterilmiyor. */
  eskiVar: boolean;
  mesajlar: Mesaj[];
}

const q = encodeURIComponent;

export const api = {
  otpIste: (phone: string) => istek<{ ok: boolean }>('POST', '/auth/otp/request', { phone }),
  kayit: (b: { phone: string; code: string; password: string; name?: string; kvkk: true }) =>
    istek<{ token: string; userId: string }>('POST', '/auth/register', b),
  giris: (phone: string, password: string) =>
    istek<{ token: string; mfaRequired: boolean }>('POST', '/auth/login', { phone, password }),
  sifreYenile: (b: { phone: string; code: string; password: string }) =>
    istek<{ token: string; userId: string }>('POST', '/auth/password/reset', b),
  cikis: () => istek<void>('POST', '/auth/logout'),
  iller: () => istek<string[]>('GET', '/places/provinces'),
  ilceler: (il: string) => istek<string[]>('GET', `/places/districts?province=${q(il)}`),
  /** Pazar ürün listesi (sade adlar). */
  urunler: () => istek<{ id: string; ad: string }[]>('GET', '/pazar/urunler'),
  /** Hal ve borsadaki son fiyatlar (en çok 3 yer). */
  urunFiyat: (id: string) => istek<HalFiyati[]>('GET', `/pazar/urunler/${q(id)}/fiyat`),

  profil: () => istek<ProfilYanit>('GET', '/pazar/profil'),
  profilKaydet: (b: {
    rol: Rol;
    isletmeAdi?: string | null;
    vergiNo?: string | null;
    province: string;
    district?: string | null;
    kvkk: true;
  }) => istek<Profil>('PUT', '/pazar/profil', b),

  talepler: () => istek<{ benim: BenimTalep[]; bolge: BolgeTalep[] }>('GET', '/pazar/talepler'),
  talepAc: (b: {
    cropId: string;
    miktarKg: number;
    sonTarih: string;
    fiyatTlKg?: number | null;
    aciklama?: string | null;
    istemciNo: string;
  }) => istek<{ id: string; bildirilen: number | null }>('POST', '/pazar/talepler', b),
  talepKapat: (id: string) => istek('POST', `/pazar/talepler/${q(id)}/kapat`),
  talepIlgi: (id: string) =>
    istek<{ sohbetId: string }>('POST', `/pazar/talepler/${q(id)}/ilgi`, {}),

  ilanlar: (f: IlanSuzgec) => {
    const s = Object.entries(f)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => `${k}=${q(String(v))}`)
      .join('&');
    return istek<Ilan[]>('GET', `/pazar/ilanlar${s ? '?' + s : ''}`);
  },
  aramalar: () => istek<KayitliArama[]>('GET', '/pazar/aramalar'),
  aramaKaydet: (b: AramaKosulu) =>
    istek<{ id: string; yeni: boolean }>('POST', '/pazar/aramalar', b),
  aramaIlanlari: (id: string) =>
    istek<(Ilan & { yeniMi: boolean })[]>('GET', `/pazar/aramalar/${q(id)}/ilanlar`),
  aramaBildirim: (id: string, bildirim: boolean) =>
    istek('PUT', `/pazar/aramalar/${q(id)}`, { bildirim }),
  aramaSil: (id: string) => istek('DELETE', `/pazar/aramalar/${q(id)}`),
  ilanOneri: () => istek<Ilan[]>('GET', '/pazar/ilanlar-oneri'),
  favoriler: () => istek<Ilan[]>('GET', '/pazar/favoriler'),
  favoriEkle: (id: string) =>
    istek<{ favoride: boolean }>('POST', `/pazar/ilanlar/${q(id)}/favori`),
  favoriCikar: (id: string) =>
    istek<{ favoride: boolean }>('DELETE', `/pazar/ilanlar/${q(id)}/favori`),
  fiyatGuncelle: (id: string, fiyatTl: number) =>
    istek<{ degisti: boolean; bildirilen: number }>('PUT', `/pazar/ilanlar/${q(id)}/fiyat`, {
      fiyatTl,
    }),
  satildi: (id: string) => istek<{ bildirilen: number }>('POST', `/pazar/ilanlar/${q(id)}/satildi`),
  /** Paylaşım kartı: kısa bağlantı ve WhatsApp'a hazır mesaj. */
  paylas: (b: { tur: 'ilan'; id: string }) =>
    istek<{ url: string; mesaj: string; baslik: string }>('POST', '/paylas', b),
  ilan: (id: string) => istek<IlanAyrinti>('GET', `/pazar/ilanlar/${q(id)}`),
  ilanVer: (b: {
    kategori: Kategori;
    baslik: string;
    aciklama: string;
    fiyatTl: number;
    durumUrun: 'sifir' | 'ikinci-el';
    telefon?: string | null;
    cropId?: string;
    miktarKg?: number;
    istemciNo: string;
  }) => istek<{ id: string; ilanNo: number }>('POST', '/pazar/ilanlar', b),
  ilanDuzelt: (
    id: string,
    b: { baslik: string; aciklama: string; telefon: string | null; miktarKg?: number },
  ) => istek<{ id: string }>('PUT', `/pazar/ilanlar/${q(id)}`, b),
  ilanYenile: (id: string) => istek('POST', `/pazar/ilanlar/${q(id)}/yenile`),
  ilanlarim: () => istek<Ilan[]>('GET', '/pazar/ilanlarim'),
  ilanKaldir: (id: string) => istek('POST', `/pazar/ilanlar/${q(id)}/kaldir`),
  ilanIlgi: (id: string, b: { metin: string; istemciNo: string }) =>
    istek<{ sohbetId: string }>('POST', `/pazar/ilanlar/${q(id)}/ilgi`, b),

  sohbetler: () => istek<SohbetOzet[]>('GET', '/pazar/sohbetler'),
  sohbet: (id: string) => istek<Sohbet>('GET', `/pazar/sohbetler/${q(id)}`),
  engelle: (sohbetId: string) => istek('POST', `/pazar/sohbetler/${q(sohbetId)}/engel`),
  engelKaldir: (sohbetId: string) => istek('DELETE', `/pazar/sohbetler/${q(sohbetId)}/engel`),
  okunmamis: () => istek<{ n: number; arama: number }>('GET', '/pazar/okunmamis'),
  mesaj: (
    id: string,
    b: { metin: string; teklifFiyat?: number; teklifMiktar?: number; istemciNo: string },
  ) => istek<{ id: number }>('POST', `/pazar/sohbetler/${q(id)}/mesaj`, b),
  kabul: (id: string, mesajId: number) =>
    istek('POST', `/pazar/sohbetler/${q(id)}/kabul`, { mesajId }),
  puan: (id: string, puan: number) => istek('POST', `/pazar/sohbetler/${q(id)}/puan`, { puan }),
  /** Uzun yoklama: `son` kimliğinden sonra mesaj gelince (ya da ~25 sn sonra) döner. */
  bekle: (id: string, son: number) =>
    istek<{ yeni: boolean }>('GET', `/pazar/sohbetler/${q(id)}/bekle?son=${son}`),
  sikayet: (b: {
    hedefTur: 'ilan' | 'talep' | 'sohbet';
    hedefId: string;
    neden: SikayetNeden;
    aciklama?: string;
  }) => istek<{ kaydedildi: boolean; yeni: boolean }>('POST', '/pazar/sikayet', b),
  fotoYukle: (ilanId: string, sira: number, mime: string, veri: string) =>
    istek('PUT', `/pazar/ilanlar/${q(ilanId)}/fotolar/${sira}`, { mime, veri }),
  fotoSil: (ilanId: string, sira: number) =>
    istek('DELETE', `/pazar/ilanlar/${q(ilanId)}/fotolar/${sira}`),
  /** Bildirim jetonu: bu uygulamaya (pazar) özel kaydedilir. */
  pushKaydet: (token: string, platform: 'ios' | 'android') =>
    istek('POST', '/me/push-token', { token, platform, uygulama: 'pazar' }),
  pushSil: (token: string) => istek<void>('DELETE', '/me/push-token', { token }),
};

export type SikayetNeden = 'dolandiricilik' | 'uygunsuz' | 'yaniltici' | 'taciz' | 'diger';
export const SIKAYET_NEDENLERI: readonly (readonly [SikayetNeden, string])[] = [
  ['dolandiricilik', 'Dolandırıcılık şüphesi'],
  ['yaniltici', 'Yanıltıcı bilgi'],
  ['uygunsuz', 'Uygunsuz içerik'],
  ['taciz', 'Taciz'],
  ['diger', 'Diğer'],
];

/** İlan fotoğrafı adresi; görüntülerken oturum başlığı (fotoBasligi) gerekir. */
export const fotoUri = (ilanId: string, sira: number) =>
  `${API_URL}/pazar/ilanlar/${encodeURIComponent(ilanId)}/fotolar/${sira}`;
export const fotoBasligi = () => (token ? { authorization: `Bearer ${token}` } : undefined);
