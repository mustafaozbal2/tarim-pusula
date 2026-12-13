import { describe, expect, it } from 'vitest';
import type { MaliyetDefteriDto } from '../api/client';
import { halCumlesi, raporHtml, tl, tutarOku, verimKilo } from './view';

const defter: MaliyetDefteriDto = {
  sezon: '2026',
  sezonlar: ['2026'],
  tarla: {
    id: 't',
    name: 'Zeytinlik <A>',
    area: 40,
    cropId: 'zeytin',
    cropName: 'Zeytin',
    province: 'Manisa',
  },
  verimKg: null,
  kayitlar: [
    {
      id: '1',
      fieldId: 't',
      sezon: '2026',
      tur: 'gider',
      kategori: 'gubre',
      tutar: 6000,
      miktar: null,
      birim: null,
      aciklama: '<script>',
      tarih: '2026-11-01',
    },
  ],
  ozet: {
    toplamGider: 10000,
    toplamGelir: 9000,
    net: -1000,
    kategoriler: [{ kod: 'gubre', ad: 'Gübre', tur: 'gider', tutar: 6000, pay: 60 }],
    dekarBasiGider: 250,
    satilanKg: 1000,
    kiloMaliyeti: 10,
    verimKaynagi: 'satis',
    ortalamaSatisFiyati: 9,
  },
  hal: {
    fiyat: 12,
    tarih: '2026-11-29',
    yer: 'Manisa Hali',
    kaynak: 'Manisa Hali',
    kaynakUrl: 'https://hal.test',
    karsilastirma: { durum: 'kar', farkKg: 2, marjYuzde: 16.7 },
  },
};

describe('maliyet görünümü', () => {
  it('TL biçimi', () => {
    expect(tl(12500)).toBe('12.500 TL');
    expect(tl(6.67)).toBe('6,67 TL');
  });

  it('tutar okuma', () => {
    expect(tutarOku('4.200')).toBe(4200);
    expect(tutarOku('4200 TL')).toBe(4200);
    expect(tutarOku('4.200,50')).toBe(4200.5);
    expect(tutarOku('12,5')).toBe(12.5);
    expect(tutarOku('0')).toBeNull();
    expect(tutarOku('abc')).toBeNull();
  });

  it('hal cümlesi', () => {
    expect(halCumlesi(defter)).toContain('kâr ediyorsunuz');
    expect(halCumlesi({ ...defter, hal: null })).toBeNull();
  });

  it('rapor: özet ve kayıtlar; kullanıcı metni kaçışlanır', () => {
    const h = raporHtml(defter, (k) => (k === 'gubre' ? 'Gübre' : k), '2026-11-29');
    expect(h).toContain('Maliyet Defteri · 2026 sezonu');
    expect(h).toContain('10.000 TL');
    expect(h).toContain('Zarar');
    expect(h).toContain('Zeytinlik &lt;A&gt;');
    expect(h).not.toContain('<script>');
  });
});

describe('verim birimi (çiftçi ton ya da dönüm başına kilo yazar)', () => {
  it('toplam kiloya çevirir', () => {
    expect(verimKilo(4, 'ton', 12)).toBe(4000);
    expect(verimKilo(0.5, 'ton', null)).toBe(500);
    expect(verimKilo(350, 'donum', 12)).toBe(4200);
    // Alan bilinmiyorsa dönüm başına hesap yapılamaz: ton sayılır.
    expect(verimKilo(3, 'donum', null)).toBe(3000);
    expect(verimKilo(null, 'ton', 5)).toBeNull();
    expect(verimKilo(0, 'ton', 5)).toBeNull();
  });
});
