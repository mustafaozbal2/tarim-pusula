import { loadCalendar } from '../calendar/load';
import { loadGazeteVerisi } from '../gazete/load';
import { loadHome } from '../home/load';
import type { KV } from './kv';

/** İki hazırlık arasında en az bu kadar süre geçer. */
export const ONBELLEK_ARALIK_MS = 30 * 60_000;

type Kaynak = Parameters<typeof loadHome>[0] &
  Parameters<typeof loadCalendar>[0] &
  Parameters<typeof loadGazeteVerisi>[0];

/**
 * İnternet varken uygulamanın temel verilerini (ana sayfa: hava, takvim, destekler, haberler; takvim;
 * gazete ve haftalık özet) telefona indirir. Her yükleyici kendi önbelleğini yazar; internet gidince
 * aynı ekranlar son kayıtla açılır. Hata fırlatmaz (arka plan işi); başarı bildirilir.
 */
export async function onbellekleHepsi(api: Kaynak, kv: KV): Promise<boolean> {
  try {
    await loadHome(api, kv);
    await loadCalendar(api, kv);
    await loadGazeteVerisi(api, kv);
    await kv.set('cache.onbellek.son', new Date().toISOString());
    return true;
  } catch {
    return false;
  }
}

/** Son hazırlığın üzerinden yeterli süre geçti mi (ya da hiç yapılmadı mı). */
export async function onbellekZamaniGeldi(kv: KV, simdi = new Date()): Promise<boolean> {
  const son = await kv.get('cache.onbellek.son');
  return !son || simdi.getTime() - new Date(son).getTime() >= ONBELLEK_ARALIK_MS;
}
