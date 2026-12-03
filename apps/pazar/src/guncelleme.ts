/**
 * Uygulama içi güncelleme kuralları (saf, birim testli). İki yol:
 *  1) EAS Update (OTA): yalnız JS değişince telefon arka planda indirir; "Güncelle" yeniden açar.
 *  2) Yeni APK: yerel kod değişince sitedeki pazar-surum.json yeni sürümü bildirir; "Güncelle" APK'yı
 *     uygulama içinde indirip Android kurucusunu açar (Android'in onay ekranını uygulama atlayamaz).
 */

/** "0.1.0" biçimli sürümleri karşılaştırır: a<b → -1, a=b → 0, a>b → 1. Bozuk parça 0 sayılır. */
export function surumKarsilastir(a: string, b: string): -1 | 0 | 1 {
  const n = (v: string) => v.split('.').map((x) => Number.parseInt(x, 10) || 0);
  const [x, y] = [n(a), n(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

/** Sitedeki pazar-surum.json. `enAz` altındaki sürüm güncellemeden kullanılamaz (isteğe bağlı). */
export interface SurumDosyasi {
  son: string;
  adres: string;
  enAz?: string;
}

export type ApkDurum =
  { tur: 'guncel' } | { tur: 'var'; son: string; adres: string; zorunlu: boolean };

/** Dosya bozuk, adres https/.apk değil ya da okunamadıysa 'guncel': uygulama asla engellenmez. */
export function apkDurumu(yuklu: string, d: unknown): ApkDurum {
  const s = d as Partial<SurumDosyasi> | null;
  if (!s || typeof s.son !== 'string' || typeof s.adres !== 'string') return { tur: 'guncel' };
  if (!/^https:\/\/[^\s]+\.apk(\?[^\s]*)?$/i.test(s.adres)) return { tur: 'guncel' };
  if (surumKarsilastir(yuklu, s.son) >= 0) return { tur: 'guncel' };
  const zorunlu = typeof s.enAz === 'string' && surumKarsilastir(yuklu, s.enAz) < 0;
  return { tur: 'var', son: s.son, adres: s.adres, zorunlu };
}
