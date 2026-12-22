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

/** Cihaz seslerinden en kaliteli Türkçe olanı (Enhanced > ağ sesi > diğer). */
export function enIyiSes(
  sesler: { identifier: string; language: string; quality?: string }[],
): string | undefined {
  const tr = sesler.filter((s) => /^tr[-_]TR$/i.test(s.language) || /^tr/i.test(s.language));
  const puan = (s: { identifier: string; quality?: string }) =>
    (s.quality === 'Enhanced' ? 4 : 0) + (/network|neural|wavenet/i.test(s.identifier) ? 2 : 0);
  return tr.sort((a, b) => puan(b) - puan(a))[0]?.identifier;
}

let oynatici: { pause(): void; remove(): void } | null = null;
/** Her konuşmaya artan bir jeton verilir; susturulunca eski konuşmanın bekleyen adımları iptal olur. */
let seri = 0;
let sesleniyor = false;

/** Okunan metnin kaçıncı harfinde olunduğu (alt yazı kelimeyi buna göre parlatır). */
let harf = 0;
const harfDinle = new Set<() => void>();
let tahmin: ReturnType<typeof setInterval> | undefined;
function harfKoy(n: number): void {
  harf = n;
  harfDinle.forEach((f) => f());
}
export const useKonusmaHarfi = (): number =>
  useSyncExternalStore(
    (f) => {
      harfDinle.add(f);
      return () => harfDinle.delete(f);
    },
    () => harf,
    () => 0,
  );
/** Türkçe cihaz sesinin yaklaşık hızı; motor kelime olayı göndermezse alt yazı bununla ilerler. */
const HARF_SN = 14;

/** Robot şu an konuşuyor mu (mikrofon açılmadan önce susturulmalı: robot kendi sesini duymasın; MP-5d). */
export const konusuyor = (): boolean => sesleniyor;

export function sustur(): void {
  seri++;
  sesleniyor = false;
  clearInterval(tahmin);
  harfKoy(0);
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
  void (async () => {
    let ses: string | undefined;
    try {
      ses = enIyiSes(await Speech.getAvailableVoicesAsync());
    } catch {
      /* varsayılan ses */
    }
    if (benim !== seri) return;
    const bitti = () => {
      if (benim === seri) {
        sesleniyor = false;
        clearInterval(tahmin);
      }
      bitince?.();
    };
    sesleniyor = true;
    const bas = Date.now();
    clearInterval(tahmin);
    tahmin = setInterval(() => harfKoy(((Date.now() - bas) / 1000) * HARF_SN), 120);
    Speech.speak(metin, {
      language: 'tr-TR',
      ...(ses ? { voice: ses } : {}),
      // Doğal tını: perde ve hız motorun kendi ayarında (yükseltmek sesi metalleştiriyordu).
      rate: 1,
      pitch: 1,
      onBoundary: (e: { charIndex?: number }) => {
        if (benim !== seri || typeof e?.charIndex !== 'number') return;
        clearInterval(tahmin);
        harfKoy(e.charIndex);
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
    const p = createAudioPlayer({ uri }, { updateInterval: 120 });
    oynatici = p;
    sesleniyor = true;
    p.addListener('playbackStatusUpdate', (s) => {
      if (benim === seri && s.duration) harfKoy(((s.currentTime ?? 0) / s.duration) * boy);
      if (!s.didJustFinish) return;
      try {
        p.remove();
      } catch {
        /* kaldırıldı */
      }
      if (oynatici === p) oynatici = null;
      if (benim === seri) sesleniyor = false;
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
 * önceden hazırsa ya da kısa sürede gelirse o, yoksa cihazın en iyi Türkçe sesi.
 */
export async function konus(m: string, api: SesApi, bitince?: () => void): Promise<void> {
  const metin = okunacakMetin(m);
  if (!metin) return bitince?.();
  sustur();
  const benim = seri;
  sesiOnHazirla(metin, api);
  const uri = await Promise.race([
    sesOnbellek.get(metin)!,
    new Promise<null>((r) => setTimeout(() => r(null), SES_BEKLE_MS)),
  ]);
  if (benim !== seri) return;
  if (uri && nuviaSesiOynat(uri, metin.length, bitince)) return;
  cihazSesiyle(metin, bitince);
}
