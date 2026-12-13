/**
 * Hissedilen sıcaklık (°C), Steadman (1994) gölge formülü; Avustralya Meteoroloji Bürosu ve Open-Meteo
 * aynı formülü kullanır: AT = Ta + 0,33·e − 0,70·ws − 4,00. e: su buharı basıncı (hPa) =
 * RH/100 · 6,105 · exp(17,27·Ta / (237,7 + Ta)); ws: 10 m rüzgâr (m/s).
 */
export function hissedilenSicaklik(
  tC: number,
  rhPct: number | null,
  windMs: number | null,
): number | null {
  if (rhPct === null || windMs === null) return null;
  const e = (rhPct / 100) * 6.105 * Math.exp((17.27 * tC) / (237.7 + tC));
  return Math.round((tC + 0.33 * e - 0.7 * windMs - 4) * 10) / 10;
}
