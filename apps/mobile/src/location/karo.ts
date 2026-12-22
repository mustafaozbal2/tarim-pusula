/** Web Mercator karo hesabı: bir noktayı ortalayan küçük uydu resmi için gereken karolar ve yerleri. */
export interface KaroYeri {
  x: number;
  y: number;
  sol: number;
  ust: number;
}

const KARO = 256;

export function karolar(lat: number, lon: number, z: number, w: number, h: number): KaroYeri[] {
  const n = 2 ** z;
  const px = ((lon + 180) / 360) * n * KARO;
  const rad = (lat * Math.PI) / 180;
  const py = ((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * n * KARO;
  const x0 = px - w / 2;
  const y0 = py - h / 2;
  const cikti: KaroYeri[] = [];
  for (let y = Math.floor(y0 / KARO); y * KARO < y0 + h; y++)
    for (let x = Math.floor(x0 / KARO); x * KARO < x0 + w; x++)
      if (y >= 0 && y < n)
        cikti.push({ x: ((x % n) + n) % n, y, sol: x * KARO - x0, ust: y * KARO - y0 });
  return cikti;
}
