import { describe, expect, it } from 'vitest';
import {
  MALIYET_KATEGORILERI,
  halKarsilastir,
  maliyetOzeti,
  sestenMaliyet,
  tlSayisi,
  yaziyiSayiyaCevir,
} from './maliyet';

describe('maliyetOzeti', () => {
  const kayitlar = [
    { tur: 'gider' as const, kategori: 'gubre', tutar: 4200 },
    { tur: 'gider' as const, kategori: 'tohum-fide', tutar: 3000 },
    { tur: 'gider' as const, kategori: 'iscilik', tutar: 2800 },
    {
      tur: 'gelir' as const,
      kategori: 'urun-satisi',
      tutar: 12000,
      miktar: 1500,
      birim: 'kg' as const,
    },
    { tur: 'gelir' as const, kategori: 'destek', tutar: 500 },
  ];

  it('toplam, net, dekar başı ve kategori payları', () => {
    const o = maliyetOzeti(kayitlar, 4);
    expect(o.toplamGider).toBe(10000);
    expect(o.toplamGelir).toBe(12500);
    expect(o.net).toBe(2500);
    expect(o.dekarBasiGider).toBe(2500);
    expect(o.kategoriler[0]).toMatchObject({ kod: 'gubre', tutar: 4200, pay: 42 });
    // Gelir kategorileri giderlerden sonra gelir
    expect(o.kategoriler.at(-1)!.tur).toBe('gelir');
  });

  it('kilo maliyeti satıştan; satış yoksa tahminden; ikisi de yoksa null', () => {
    const o = maliyetOzeti(kayitlar, 4, 9999);
    // 10000 TL / 1500 kg = 6,67 TL/kg (gerçek satış tahmini geçer)
    expect(o.kiloMaliyeti).toBe(6.67);
    expect(o.verimKaynagi).toBe('satis');
    expect(o.ortalamaSatisFiyati).toBe(8);
    const yalnizGider = kayitlar.filter((k) => k.tur === 'gider');
    expect(maliyetOzeti(yalnizGider, 4, 2000).kiloMaliyeti).toBe(5);
    expect(maliyetOzeti(yalnizGider, 4, 2000).verimKaynagi).toBe('tahmin');
    expect(maliyetOzeti(yalnizGider).kiloMaliyeti).toBeNull();
  });

  it('ton kiloya çevrilir; sıfır ve eksi tutar sayılmaz; alan yoksa dekar başı null', () => {
    const o = maliyetOzeti([
      { tur: 'gider', kategori: 'gubre', tutar: 1000 },
      { tur: 'gider', kategori: 'gubre', tutar: 0 },
      { tur: 'gider', kategori: 'gubre', tutar: -5 },
      { tur: 'gelir', kategori: 'urun-satisi', tutar: 4000, miktar: 2, birim: 'ton' },
    ]);
    expect(o.toplamGider).toBe(1000);
    expect(o.satilanKg).toBe(2000);
    expect(o.kiloMaliyeti).toBe(0.5);
    expect(o.dekarBasiGider).toBeNull();
  });
});

describe('halKarsilastir', () => {
  it('kâr, zarar ve ±%3 başa baş bandı', () => {
    expect(halKarsilastir(6, 10)).toEqual({ durum: 'kar', farkKg: 4, marjYuzde: 40 });
    expect(halKarsilastir(12, 10)).toMatchObject({ durum: 'zarar', farkKg: -2 });
    expect(halKarsilastir(9.8, 10)!.durum).toBe('basabas');
    expect(halKarsilastir(0, 10)).toBeNull();
  });
});

describe('sayı okuma', () => {
  it('yazıyla söylenen sayılar', () => {
    expect(yaziyiSayiyaCevir('dört bin iki yüz lira'.split(' '))).toEqual({
      sayi: 4200,
      uzunluk: 4,
    });
    expect(yaziyiSayiyaCevir('bin beş yüz'.split(' '))!.sayi).toBe(1500);
    expect(yaziyiSayiyaCevir('yüz elli'.split(' '))!.sayi).toBe(150);
    expect(yaziyiSayiyaCevir(['gübre'])).toBeNull();
  });
  it('rakamla yazılan tutarlar (Türkçe ayraç)', () => {
    expect(tlSayisi('4.200')).toBe(4200);
    expect(tlSayisi('4200')).toBe(4200);
    expect(tlSayisi('4.200,50')).toBe(4200.5);
    expect(tlSayisi('12,5')).toBe(12.5);
    expect(tlSayisi('abc')).toBeNull();
  });
});

describe('sestenMaliyet', () => {
  it('gübre gideri, dekar ve çuval sayısı tutar sanılmaz', () => {
    const k = sestenMaliyet('Bugün 2 dekara 3 çuval gübre attım 4.200 lira');
    expect(k).toMatchObject({
      tur: 'gider',
      kategori: 'gubre',
      tutar: 4200,
      gunFarki: 0,
      tam: true,
    });
  });

  it('yazıyla tutar ve "dün"', () => {
    const k = sestenMaliyet('dün mazot aldım dört bin iki yüz elli lira');
    expect(k).toMatchObject({ kategori: 'yakit', tutar: 4250, gunFarki: -1, tam: true });
  });

  it('satış: kilo ve tutar ayrılır', () => {
    const k = sestenMaliyet('500 kilo domates sattım 6 bin lira');
    expect(k).toMatchObject({
      tur: 'gelir',
      kategori: 'urun-satisi',
      tutar: 6000,
      miktar: 500,
      birim: 'kg',
    });
    const t = sestenMaliyet('2 ton buğday sattık 26.000 TL');
    expect(t).toMatchObject({ miktar: 2, birim: 'ton', tutar: 26000 });
  });

  it('para birimi söylenmezse en büyük birimsiz sayı tutardır', () => {
    expect(sestenMaliyet('işçilere 3 işçi 2400 verdim')).toMatchObject({
      kategori: 'iscilik',
      tutar: 2400,
    });
  });

  it('anlaşılmayan cümle "tam" değildir', () => {
    expect(sestenMaliyet('bugün tarladaydım').tam).toBe(false);
    expect(sestenMaliyet('ilaç aldım').tutar).toBeNull();
  });

  it('"hale götürdüm" satış sayılmaz, "kiraz" kira sayılmaz', () => {
    expect(sestenMaliyet('domatesi hale götürdüm nakliye 800 lira').kategori).toBe('nakliye');
    expect(sestenMaliyet('kiraz fidanı aldım 3000 lira').kategori).toBe('tohum-fide');
    expect(sestenMaliyet('tarla kirası verdim 15 bin lira')).toMatchObject({
      kategori: 'arazi-kira',
      tutar: 15000,
    });
  });

  it('her kategori tekil kodlu', () => {
    const k = MALIYET_KATEGORILERI.map((x) => x.kod);
    expect(new Set(k).size).toBe(k.length);
  });
});
