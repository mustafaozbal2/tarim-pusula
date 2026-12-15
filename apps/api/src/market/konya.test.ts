import { describe, expect, it } from 'vitest';
import { defaultMarketSources } from './collector';
import { parseKonyaHal } from './parse';

// Konya hal sayfasının yapısı (12.2026'da bakıldı); rakamlar örnek.
const sayfa = `<div class="block-title is-small">10.12.2026 Tarihli Meyve-Sebze Hali Fiyat Listesi</div>
<table><thead><tr><th colspan="4">SEBZE FİYATLARI</th></tr></thead><tbody>
<tr style="background-color: #cdedec;"><td><strong>Ürün</strong></td><td><strong>Birim</strong></td><td><strong>En Düşük</strong></td><td><strong>En Yüksek</strong></td></tr>
<tr><td>DOMATES (KÖY)</td><td>Kg</td><td>30</td><td>80</td></tr>
<tr><td>DERE OTU (MUHTELİF)</td><td>Bağ</td><td>12 <i class="fa fa-arrow-up"></i></td><td>25 <i class="fa fa-arrow-up"></i></td></tr>
<tr><td>BİBER (SİVRİ)</td><td>Kg</td><td>45,5 <i class="fa fa-arrow-down"></i></td><td>90</td></tr>
</tbody></table>`;

describe('Konya Büyükşehir hal fiyatları', () => {
  it('tarihli listeden kg fiyatlarını okur; başlık ve kg dışı birim atlanır', () => {
    const r = parseKonyaHal(sayfa);
    expect(r.map((x) => [x.productName, x.priceMin, x.priceMax, x.priceDate])).toEqual([
      ['DOMATES (KÖY)', 30, 80, '2026-12-10'],
      ['BİBER (SİVRİ)', 45.5, 90, '2026-12-10'],
    ]);
    expect(r[0]!.cropId).toBe('domates');
  });

  it('tarihsiz sayfadan kayıt çıkmaz (yanlış güne yazılmaz)', () => {
    expect(parseKonyaHal(sayfa.replace('10.12.2026 Tarihli', ''))).toEqual([]);
  });

  it('kaynak varsayılan açık, MARKET_KONYA=0 ile kapanır', () => {
    expect(defaultMarketSources({}).some((s) => s.id === 'konya-hal')).toBe(true);
    expect(defaultMarketSources({ MARKET_KONYA: '0' }).some((s) => s.id === 'konya-hal')).toBe(
      false,
    );
  });
});

describe('kaynak kimlikleri veritabanı kuralına uyar', () => {
  it('her kaynak ve yer kimliği küçük harf, rakam ve tire (market_sources_id_check)', () => {
    for (const s of defaultMarketSources({})) {
      expect(s.id, s.id).toMatch(/^[a-z0-9-]+$/);
      expect(s.place.id, s.place.id).toMatch(/^[a-z0-9-]+$/);
    }
  });
});
