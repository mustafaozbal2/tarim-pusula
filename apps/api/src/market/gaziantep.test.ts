import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { defaultMarketSources, tobbKaynaklari } from './collector';
import { parseGaziantepHal } from './parse';

// fixtures/gaziantep_hal.html: gaziantep.bel.tr/tr/hal-rayic?date=2026-12-16 canlı yanıtının kaydı (1. sayfa).
const sayfa = readFileSync(join(__dirname, 'fixtures', 'gaziantep_hal.html'), 'utf8');

describe('Gaziantep Büyükşehir hal rayiç fiyatları', () => {
  it('kartlardan ürün, tarih, en düşük ve en yüksek kg fiyatını okur', () => {
    const r = parseGaziantepHal(sayfa);
    expect(r.length).toBeGreaterThanOrEqual(15);
    const armut = r.find((x) => x.productName === 'ARMUT')!;
    expect([armut.priceMin, armut.priceMax, armut.priceDate]).toEqual([40, 70, '2026-12-16']);
    expect(new Set(r.map((x) => x.productName)).size).toBe(r.length); // aynı kart iki kez sayılmaz
  });

  it('kayıtsız sayfadan kayıt çıkmaz', () => {
    expect(parseGaziantepHal('<div>Kayıt bulunamadı</div>')).toEqual([]);
  });

  it('kaynak varsayılan açık ve sayfalı günlük adresli; MARKET_GAZIANTEP=0 ile kapanır', () => {
    const k = defaultMarketSources({}).find((s) => s.id === 'gaziantep-hal')!;
    expect(k.url).toContain('{tarih}');
    expect(k.url).toContain('{sayfa}');
    expect(
      defaultMarketSources({ MARKET_GAZIANTEP: '0' }).some((s) => s.id === 'gaziantep-hal'),
    ).toBe(false);
  });

  it('TOBB: yeni borsalar (Ankara, Nevşehir, Kütahya) kural dışı kimlik üretmez', () => {
    const ids = tobbKaynaklari({}).map((s) => s.id);
    expect(ids).toContain('tobb-5an10');
    expect(ids).toContain('tobb-5ku10');
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  });
});
