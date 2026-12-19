/**
 * Hastalık-hava kuralları (takvime düşen, KAYNAKLI hatırlatıcılar). Yalnız literatürde eşiği yayımlanmış kurallar
 * girer (CLAUDE.md değişmez kural 1); kaynağı olmayan genel varsayım burada yer almaz. İlaç adı ya da doz yoktur
 * (kural 2): çiftçi BKÜ'ye ve ilçe tarım müdürlüğüne yönlendirilir.
 *
 * Kural: Geç yanıklık (Phytophthora infestans; domates ve patates) için "Beaumont dönemi":
 *   en az 48 saat boyunca sıcaklık >= 10 °C ve bağıl nem >= %75
 *   Kaynak: Beaumont, A. (1947). The dependence on the weather of the dates of outbreak of potato blight
 *   epidemics. Transactions of the British Mycological Society 31: 45-53.
 * Kural: "Smith dönemi" (daha sıkı ölçüt): art arda iki gün, her gün en düşük sıcaklık >= 10 °C ve en az 11 saat
 *   bağıl nem >= %90.
 *   Kaynak: Smith, L.P. (1956). Potato blight forecasting by 90 per cent humidity criteria. Plant Pathology 5: 83-87.
 */

export interface HavaSaati {
  /** Yerel saat, "YYYY-MM-DDTHH:00". */
  time: string;
  tempC: number | null;
  rhPct?: number | null;
}

export interface HastalikHavaUyarisi {
  kod: string;
  /** Takvimde gösterilecek gün (YYYY-MM-DD): koşulun tamamlandığı gün. */
  tarih: string;
  baslik: string;
  aciklama: string;
  kaynak: string;
  /** Hangi ölçüt: bilgi amaçlı. */
  olcut: 'beaumont' | 'smith';
}

export const GEC_YANIKLIK_URUNLERI = ['domates', 'patates'] as const;
export const BEAUMONT_KAYNAK =
  'Beaumont (1947), Trans. Br. Mycol. Soc. 31: 45-53; Smith (1956), Plant Pathology 5: 83-87';
const BKU_NOTU =
  'Gerekiyorsa ruhsatlı ilaç ve doz için Bitki Koruma Ürünleri (BKÜ) veri tabanına ve ilçe tarım müdürlüğüne danışın.';

const ARDISIK_SAAT = 48;

/** Ardışık saat serisinde sıcaklık >= 10 °C ve nem >= %75 olan en az 48 saatlik pencerenin bittiği gün; yoksa null. */
export function beaumontDonemi(saatlik: HavaSaati[]): string | null {
  let seri = 0;
  for (const s of [...saatlik].sort((a, b) => a.time.localeCompare(b.time))) {
    const uygun = s.tempC !== null && s.tempC >= 10 && s.rhPct != null && s.rhPct >= 75;
    seri = uygun ? seri + 1 : 0;
    if (seri >= ARDISIK_SAAT) return s.time.slice(0, 10);
  }
  return null;
}

/** Art arda iki gün: gün içi en düşük sıcaklık >= 10 °C ve en az 11 saat nem >= %90; ikinci günün tarihi, yoksa null. */
export function smithDonemi(saatlik: HavaSaati[]): string | null {
  const gunler = new Map<string, HavaSaati[]>();
  for (const s of saatlik) {
    const g = s.time.slice(0, 10);
    gunler.set(g, [...(gunler.get(g) ?? []), s]);
  }
  const tarihler = [...gunler.keys()].sort();
  const tamGun = (g: string) => (gunler.get(g) ?? []).length >= 24;
  const uygun = (g: string): boolean => {
    const x = gunler.get(g) ?? [];
    if (!tamGun(g) || x.some((s) => s.tempC === null)) return false;
    const min = Math.min(...x.map((s) => s.tempC as number));
    const nemli = x.filter((s) => s.rhPct != null && s.rhPct >= 90).length;
    return min >= 10 && nemli >= 11;
  };
  for (let i = 1; i < tarihler.length; i++) {
    const onceki = tarihler[i - 1]!;
    const g = tarihler[i]!;
    const ardisik = Date.parse(`${g}T00:00:00Z`) - Date.parse(`${onceki}T00:00:00Z`) === 86_400_000;
    if (ardisik && uygun(onceki) && uygun(g)) return g;
  }
  return null;
}

/** Ürün geç yanıklığa konakçı mı (domates, patates; örtüaltı kimlikleri dahil: "domates-...")? */
export function gecYaniklikUrunuMu(cropId: string | null | undefined): boolean {
  if (!cropId) return false;
  return GEC_YANIKLIK_URUNLERI.some((u) => cropId === u || cropId.startsWith(`${u}-`));
}

/** Tarlanın saatlik tahmininden hastalık-hava uyarıları. Ürün konakçı değilse ya da nem verisi yoksa boş. */
export function hastalikHavaUyarilari(
  cropId: string | null | undefined,
  saatlik: HavaSaati[],
): HastalikHavaUyarisi[] {
  if (!gecYaniklikUrunuMu(cropId) || saatlik.length === 0) return [];
  const out: HastalikHavaUyarisi[] = [];
  const smith = smithDonemi(saatlik);
  if (smith)
    out.push({
      kod: 'gec-yaniklik-smith',
      tarih: smith,
      olcut: 'smith',
      baslik: 'Geç yanıklık (mildiyö) için çok elverişli hava',
      aciklama: `Art arda iki gün sıcaklık 10 °C altına inmiyor ve günde en az 11 saat nem %90 üstünde (Smith ölçütü). Yapraklarda yağlı kahverengi leke arayın, yaprakları ıslatan sulamadan kaçının. ${BKU_NOTU}`,
      kaynak: BEAUMONT_KAYNAK,
    });
  const beaumont = beaumontDonemi(saatlik);
  if (beaumont && beaumont !== smith)
    out.push({
      kod: 'gec-yaniklik-beaumont',
      tarih: beaumont,
      olcut: 'beaumont',
      baslik: 'Geç yanıklık (mildiyö) için elverişli hava',
      aciklama: `48 saat boyunca sıcaklık 10 °C üstünde ve nem %75 üstünde (Beaumont ölçütü). Tarlayı yakından izleyin; hastalıklı yaprak görürseniz ilçe tarım müdürlüğüne danışın. ${BKU_NOTU}`,
      kaynak: BEAUMONT_KAYNAK,
    });
  return out;
}
