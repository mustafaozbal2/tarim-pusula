import * as Speech from 'expo-speech';
import { useSyncExternalStore } from 'react';

/**
 * Robotun sesi. Sıra: (1) Nuvia'nın kadın sesi (sunucudan WAV; expo-audio kuruluysa), (2) cihazın en iyi Türkçe sesi.
 * Hangisi çökerse sıradaki devreye girer; çiftçi hata görmez. Okunmayacak işaretler (madde noktası, satır sonu) temizlenir.
 */
export interface SesApi {
  robotSes(metin: string): Promise<{ ses: { mime: string; ses_b64: string } | null }>;
}

export function okunacakMetin(m: string): string {
  return m
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[•*_#>`]/g, ' ')
    .replace(/\n+/g, '. ')
    .replace(/\s+/g, ' ')
    .replace(/([.:;!?])\s*\./g, '$1')
    .trim()
    .slice(0, 600);
}

interface CihazSesi {
  identifier: string;
  language: string;
  quality?: string;
}
const agSesi = (s: CihazSesi) => /network|online/i.test(s.identifier);

/**
 * Seçilebilir Türkçe sesler, iyiden kötüye: önce telefonda kayıtlı olanlar. Ağ sesleri her cümlede internetten
 * indirilir ve konuşmayı saniyelerce geciktirir; yalnız telefonda başka ses yoksa kalır.
 */
export function turkceSesler(sesler: CihazSesi[]): string[] {
  const tr = sesler.filter((s) => /^tr/i.test(s.language));
  const yerel = tr.filter((s) => !agSesi(s));
  const puan = (s: CihazSesi) =>
    (s.quality === 'Enhanced' ? 2 : 0) + (/-x-/.test(s.identifier) ? 1 : 0);
  return (yerel.length > 0 ? yerel : tr)
    .sort((a, b) => puan(b) - puan(a) || a.identifier.localeCompare(b.identifier))
    .map((s) => s.identifier);
}

let sesListesi: Promise<string[]> | null = null;
/** Cihazın Türkçe sesleri. İlk çağrı ses motorunu da başlatır: uygulama açılınca çağrılır ki konuşma beklemesin. */
export function cihazSesleri(): Promise<string[]> {
  sesListesi ??= Speech.getAvailableVoicesAsync().then(
    (l) => {
      const s = turkceSesler(l);
      if (s.length === 0) sesListesi = null;
      return s;
    },
    () => {
      sesListesi = null;
      return [];
    },
  );
  return sesListesi;
}
let tercih: string | null = null;
/** Ayarlar'da seçilen ses; null: listenin ilki. */
export function sesTercihi(kimlik: string | null): void {
  tercih = kimlik;
}

let oynatici: { pause(): void; remove(): void } | null = null;
/** Her konuşmaya artan bir jeton verilir; susturulunca eski konuşmanın bekleyen adımları iptal olur. */
let seri = 0;
let sesleniyor = false;

/** Ses gerçekten çıkıyor mu ve okunan metnin kaçıncı harfinde: ağız ve baloncuk buna bağlıdır. */
export interface KonusmaAni {
  cikiyor: boolean;
  harf: number;
}
const SESSIZ: KonusmaAni = { cikiyor: false, harf: 0 };
let an = SESSIZ;
const anDinle = new Set<() => void>();
let tahmin: ReturnType<typeof setInterval> | undefined;
let baslamaBekle: ReturnType<typeof setTimeout> | undefined;
function anKoy(yeni: KonusmaAni): void {
  if (yeni.cikiyor === an.cikiyor && yeni.harf === an.harf) return;
  an = yeni;
  anDinle.forEach((f) => f());
}
function sessizlik(): void {
  clearInterval(tahmin);
  clearTimeout(baslamaBekle);
  anKoy(SESSIZ);
}
export const useKonusmaAni = (): KonusmaAni =>
  useSyncExternalStore(
    (f) => {
      anDinle.add(f);
      return () => anDinle.delete(f);
    },
    () => an,
    () => SESSIZ,
  );
/** Türkçe cihaz sesinin yaklaşık hızı; motorun kelime olayları arasında harf bununla ilerler. */
const HARF_SN = 14;

/** Robot şu an konuşuyor mu (mikrofon açılmadan önce susturulmalı: robot kendi sesini duymasın; MP-5d). */
export const konusuyor = (): boolean => sesleniyor;

export function sustur(): void {
  seri++;
  sesleniyor = false;
  sessizlik();
  try {
    oynatici?.pause();
    oynatici?.remove();
  } catch {
    /* zaten durdu */
  }
  oynatici = null;
  void Speech.stop();
}

function cihazSesiyle(metin: string, bitince?: () => void): void {
  const benim = seri;
  sesleniyor = true;
  void (async () => {
    const sesler = await cihazSesleri();
    if (benim !== seri) return;
    const ses = tercih && sesler.includes(tercih) ? tercih : sesler[0];
    const bitti = () => {
      if (benim === seri) {
        sesleniyor = false;
        sessizlik();
      }
      bitince?.();
    };
    // Harf tahmini her kelime olayında gerçeğe oturtulur; aralarda sabit hızla ilerler.
    let capa = { harf: 0, an: 0 };
    const basla = () => {
      if (benim !== seri || capa.an) return;
      clearTimeout(baslamaBekle);
      capa = { harf: 0, an: Date.now() };
      anKoy({ cikiyor: true, harf: 0 });
      tahmin = setInterval(
        () => anKoy({ cikiyor: true, harf: capa.harf + ((Date.now() - capa.an) / 1000) * HARF_SN }),
        80,
      );
    };
    // Bazı motorlar başlama olayı göndermez; baloncuk yine de görünsün.
    baslamaBekle = setTimeout(basla, 1500);
    Speech.speak(metin, {
      language: 'tr',
      ...(ses ? { voice: ses } : {}),
      // Doğal tını: perde ve hız motorun kendi ayarında (yükseltmek sesi metalleştiriyordu).
      rate: 1,
      pitch: 1,
      onStart: basla,
      onBoundary: (e: { charIndex?: number }) => {
        if (benim !== seri || typeof e?.charIndex !== 'number') return;
        basla();
        capa = { harf: e.charIndex, an: Date.now() };
      },
      onDone: bitti,
      onStopped: bitti,
      onError: bitti,
    });
  })();
}

function dosyayaYaz(b64: string): string | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('expo-file-system') as {
      File: new (...a: unknown[]) => {
        create(o?: { overwrite?: boolean }): void;
        write(b: Uint8Array): void;
        uri: string;
      };
      Paths: { cache: unknown };
    };
    const bin = globalThis.atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const f = new fs.File(fs.Paths.cache, `robot-ses-${Date.now()}.wav`);
    f.create({ overwrite: true });
    f.write(bytes);
    return f.uri;
  } catch {
    return null;
  }
}

/** Nuvia sesini arka planda getirir (dosya ya da data: adresi); expo-audio yoksa ya da ses gelmezse null. */
async function nuviaSesiHazirla(metin: string, api: SesApi): Promise<string | null> {
  try {
    // expo-audio native modüldür; kurulu değilse require hata verir ve cihaz sesine düşülür.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('expo-audio');
    const r = await api.robotSes(metin);
    if (!r.ses) return null;
    return dosyayaYaz(r.ses.ses_b64) ?? `data:${r.ses.mime};base64,${r.ses.ses_b64}`;
  } catch {
    return null;
  }
}

function nuviaSesiOynat(uri: string, boy: number, bitince?: () => void): boolean {
  const benim = seri;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createAudioPlayer } = require('expo-audio') as {
      createAudioPlayer(
        src: { uri: string },
        o?: { updateInterval?: number },
      ): {
        play(): void;
        pause(): void;
        remove(): void;
        addListener(
          e: string,
          f: (s: { didJustFinish?: boolean; currentTime?: number; duration?: number }) => void,
        ): { remove(): void };
      };
    };
    const p = createAudioPlayer({ uri }, { updateInterval: 80 });
    oynatici = p;
    sesleniyor = true;
    p.addListener('playbackStatusUpdate', (s) => {
      if (benim === seri && s.duration && s.currentTime)
        anKoy({ cikiyor: true, harf: (s.currentTime / s.duration) * boy });
      if (!s.didJustFinish) return;
      try {
        p.remove();
      } catch {
        /* kaldırıldı */
      }
      if (oynatici === p) oynatici = null;
      if (benim === seri) {
        sesleniyor = false;
        sessizlik();
      }
      bitince?.();
    });
    p.play();
    return true;
  } catch {
    return false;
  }
}

/** Önceden hazırlanmış Nuvia sesleri (metin -> ses adresi). Sayfa açılınca arka planda doldurulur. */
const sesOnbellek = new Map<string, Promise<string | null>>();

/**
 * Metnin Nuvia sesini arka planda hazırlar; düğmeye dokunulunca bekleme olmadan, tek akıcı sesle (cümle arası
 * boşluk olmadan) okunur. Hazır değilse ya da ses gelmezse cihaz sesi devreye girer.
 */
export function sesiOnHazirla(m: string, api: SesApi): void {
  const metin = okunacakMetin(m);
  if (!metin || sesOnbellek.has(metin)) return;
  sesOnbellek.set(
    metin,
    nuviaSesiHazirla(metin, api).then((u) => {
      if (!u) sesOnbellek.delete(metin);
      return u;
    }),
  );
}

/** Nuvia sesi bu süre içinde gelmezse metin baştan sona cihaz sesiyle okunur. */
const SES_BEKLE_MS = 2200;

/**
 * Robot konuşması: metin baştan sona TEK sesle okunur (yarıda ses değişmesi kulağı tırmalıyordu). Nuvia sesi
 * önceden hazırsa ya da `bekle` süresinde gelirse o, yoksa cihazın en iyi Türkçe sesi. Sayfa anlatımında
 * bekleme sıfırdır: ses dokunur dokunmaz başlar.
 */
export async function konus(
  m: string,
  api: SesApi,
  bitince?: () => void,
  bekle = SES_BEKLE_MS,
): Promise<void> {
  const metin = okunacakMetin(m);
  if (!metin) return bitince?.();
  sustur();
  const benim = seri;
  sesiOnHazirla(metin, api);
  const uri = await Promise.race([
    sesOnbellek.get(metin)!,
    new Promise<null>((r) => setTimeout(() => r(null), bekle)),
  ]);
  if (benim !== seri) return;
  if (uri && nuviaSesiOynat(uri, metin.length, bitince)) return;
  cihazSesiyle(metin, bitince);
}
