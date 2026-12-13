import type { DailyDto } from '../api/client';

export interface CurrentDto {
  time?: string;
  tempC: number;
  weatherCode: number;
  apparentC?: number | null;
  rhPct?: number | null;
  windMs?: number | null;
  precipMm?: number | null;
}

const fmt = (v: number, digits = 0) =>
  v.toLocaleString('tr-TR', { maximumFractionDigits: digits, minimumFractionDigits: 0 });

/** "Şu an" satırları: sıcaklık, hissedilen, nem, rüzgâr, yağış. Sağlayıcı vermeyen değer "-" olur. */
export function currentRows(c: CurrentDto | null | undefined): { label: string; value: string }[] {
  const or = (v: number | null | undefined, f: (n: number) => string) =>
    v === null || v === undefined ? '-' : f(v);
  return [
    { label: 'Sıcaklık', value: or(c?.tempC, (n) => `${fmt(n)}°`) },
    { label: 'Hissedilen', value: or(c?.apparentC, (n) => `${fmt(n)}°`) },
    { label: 'Nem', value: or(c?.rhPct, (n) => `%${fmt(n)}`) },
    // m/s -> km/sa (x3,6): çiftçi km/sa ile okur.
    { label: 'Rüzgâr', value: or(c?.windMs, (n) => `${fmt(n * 3.6)} km/sa`) },
    { label: 'Yağış', value: or(c?.precipMm, (n) => `${fmt(n, 1)} mm`) },
  ];
}

const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

/** 7 günlük tahmin satırları: gün adı (Bugün/Yarın), en düşük/en yüksek, yağış. */
export function forecastRows(
  days: DailyDto[],
  todayIso: string,
): { key: string; day: string; minMax: string; rain: string }[] {
  const t0 = Date.UTC(...isoParts(todayIso));
  return days.slice(0, 7).map((d) => {
    const t = Date.UTC(...isoParts(d.date));
    const rel = Math.round((t - t0) / 86_400_000);
    const day = rel === 0 ? 'Bugün' : rel === 1 ? 'Yarın' : DAYS[new Date(t).getUTCDay()]!;
    return {
      key: d.date,
      day,
      minMax: `${fmt(d.tMinC)}° / ${fmt(d.tMaxC)}°`,
      rain: d.precipMm === null ? '-' : `${fmt(d.precipMm, 1)} mm`,
    };
  });
}

function isoParts(iso: string): [number, number, number] {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number) as [number, number, number];
  return [y, m - 1, d];
}

/** Seçilen günün ayrıntı satırları (sağlayıcı vermeyen değer gösterilmez). */
export function gunAyrinti(d: DailyDto): { label: string; value: string }[] {
  const satir: { label: string; value: string }[] = [
    { label: 'En düşük', value: `${fmt(d.tMinC)}°` },
    { label: 'En yüksek', value: `${fmt(d.tMaxC)}°` },
  ];
  if (d.precipMm != null) satir.push({ label: 'Yağış', value: `${fmt(d.precipMm, 1)} mm` });
  if (d.snowCm) satir.push({ label: 'Kar', value: `${fmt(d.snowCm, 1)} cm` });
  if (d.rhMeanPct != null) satir.push({ label: 'Ortalama nem', value: `%${fmt(d.rhMeanPct)}` });
  if (d.windMeanMs != null)
    satir.push({ label: 'Ortalama rüzgâr', value: `${fmt(d.windMeanMs * 3.6)} km/sa` });
  if (d.gustMaxMs != null)
    satir.push({ label: 'En sert rüzgâr', value: `${fmt(d.gustMaxMs * 3.6)} km/sa` });
  if (d.et0OpenMeteoMm != null)
    satir.push({ label: 'Toprağın kaybettiği su', value: `${fmt(d.et0OpenMeteoMm, 1)} mm` });
  return satir;
}

/** Günün kısa yorumu (çiftçi dili): don, yağış, rüzgâr ya da sıcak; yoksa "İşe uygun gün". */
export function gunYorumu(d: DailyDto): string {
  if (d.tMinC <= 0) return 'Gece don olabilir; fideyi ve çiçeği koru.';
  if ((d.snowCm ?? 0) > 0) return 'Kar bekleniyor; tarlaya girme.';
  if ((d.precipMm ?? 0) >= 5) return 'Yağışlı gün; ilaçlama ve gübrelemeyi ertele.';
  if ((d.gustMaxMs ?? 0) * 3.6 >= 40 || (d.windMeanMs ?? 0) * 3.6 >= 20)
    return 'Rüzgârlı gün; ilaçlama yapma.';
  if (d.tMaxC >= 35) return 'Çok sıcak; sulamayı akşama bırak.';
  return 'İşe uygun gün.';
}

/** Ölçüm saati "08:45" (yerel saat, sunucunun verdiği ISO zamandan). */
export function olcumSaati(iso: string | undefined): string | null {
  if (!iso) return null;
  const t = Date.parse(iso.length === 16 ? `${iso}:00` : iso);
  if (!Number.isFinite(t)) return null;
  // Open-Meteo yerel saat ("2026-12-13T08:45") verir; MET UTC ("...Z"). İkisinde de telefon saatiyle yazılır.
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
