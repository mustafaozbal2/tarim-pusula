import type { AnnouncementDto, Api, CropDto, FieldDto, HaftalikOzetDto } from '../api/client';
import type { KV } from '../offline/kv';
import { loadAnnouncements } from '../today/announcements';
import { SELECTED } from '../today/load';

export const GAZETE_CACHE = 'cache.gazete.v1';

export interface GazeteVerisi {
  alanlar: FieldDto[];
  duyurular: AnnouncementDto[];
  ozet: HaftalikOzetDto | null;
  urunler: CropDto[];
  fieldId: string | null;
  /** Veri sunucudan değil telefondaki önbellekten geldi. */
  onbellek: boolean;
}

type Kaynak = Pick<Api, 'fields' | 'announcements' | 'haftalikOzet' | 'crops'>;

/**
 * Gazetenin ham verisi: arazilerin duyuruları (başka bölge duyuruları dahil), haftalık özet, ürünler.
 * Sunucudan gelirse telefona yazılır; sunucuya ulaşılamazsa son kayıt kullanılır (çevrimdışı gazete).
 */
export async function loadGazeteVerisi(api: Kaynak, kv: KV): Promise<GazeteVerisi> {
  try {
    const alanlar: FieldDto[] = await api.fields();
    const secili = await kv.get(SELECTED);
    const ilk = alanlar.find((x) => x.id === secili) ?? alanlar[0] ?? null;
    const [listeler, ozet, urunler] = await Promise.all([
      Promise.all(
        alanlar.map((a) =>
          api
            .announcements(a.id, true)
            .then((r) => r.announcements)
            .catch(() => loadAnnouncements(api, kv, a.id)),
        ),
      ),
      api.haftalikOzet().catch((): HaftalikOzetDto | null => null),
      api.crops().catch((): CropDto[] => []),
    ]);
    const veri = { alanlar, duyurular: listeler.flat(), ozet, urunler, fieldId: ilk?.id ?? null };
    await kv.set(GAZETE_CACHE, JSON.stringify({ at: new Date().toISOString(), veri }));
    return { ...veri, onbellek: false };
  } catch (e) {
    const raw = await kv.get(GAZETE_CACHE);
    if (!raw) throw e;
    const { veri } = JSON.parse(raw) as { veri: Omit<GazeteVerisi, 'onbellek'> };
    return { ...veri, onbellek: true };
  }
}
