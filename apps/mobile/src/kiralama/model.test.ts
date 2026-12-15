import { describe, expect, it } from 'vitest';
import {
  araziden,
  bedelSatiri,
  bosKiraForm,
  kiraFormuGonder,
  ozellikSatiri,
  yerSatiri,
} from './model';

const arazi = {
  id: 'f1',
  name: 'Ova tarla',
  province: 'Manisa',
  district: 'Akhisar',
  village: 'Sindelli',
  lat: 38.9,
  lon: 27.8,
  areaDecare: 24.5,
  cropId: null,
  locationSource: null,
  clientId: null,
};

describe('arazi kiralama formu', () => {
  it('arazi seçilince dekar, yer ve adres araziden gelir', () => {
    const f = araziden(bosKiraForm(), arazi);
    expect(f).toMatchObject({ fieldId: 'f1', dekar: '24,5', adres: 'Sindelli, Akhisar, Manisa' });
    expect(f.konum).toEqual({ lat: 38.9, lon: 27.8, ad: 'Ova tarla' });
  });
  it('kirada bedel, ortakçılıkta pay zorunlu; telefon biçimi', () => {
    const f = { ...araziden(bosKiraForm(), arazi), ad: 'Hasan', telefon: '0533 222 33 44' };
    expect(kiraFormuGonder(f)).toEqual({ ok: false, hata: 'Yıllık kira bedelini TL olarak yaz.' });
    const k = kiraFormuGonder({ ...f, fiyat: '50.000' });
    expect(k.ok && k.govde).toMatchObject({
      telefon: '+905332223344',
      dekar: 24.5,
      fiyatTlYil: 50000,
      sahipPay: null,
    });
    expect(kiraFormuGonder({ ...f, tur: 'ortakcilik', pay: '100' }).ok).toBe(false);
    const o = kiraFormuGonder({ ...f, tur: 'ortakcilik', pay: '40' });
    expect(o.ok && o.govde).toMatchObject({ sahipPay: 40, fiyatTlYil: null });
    expect(kiraFormuGonder({ ...f, telefon: '123' }).ok).toBe(false);
  });
  it('kart satırları: dekar başı bedel, özellikler, uzaklık', () => {
    expect(bedelSatiri({ tur: 'kira', fiyatTlYil: 50000, sahipPay: null, dekar: 25 })).toBe(
      'Yıllık 50.000 TL · dekarı 2.000 TL',
    );
    expect(bedelSatiri({ tur: 'ortakcilik', fiyatTlYil: null, sahipPay: 40, dekar: 25 })).toBe(
      'Ortakçılık · ürünün %40 payı arazi sahibine',
    );
    expect(ozellikSatiri({ sureYil: 3, sulu: true, urun: 'Buğday' })).toBe(
      '3 yıllık · Sulu · Son ürün: Buğday',
    );
    expect(yerSatiri({ yer: 'Akhisar, Manisa', mesafeKm: 12.4 })).toBe('Akhisar, Manisa · 12,4 km');
  });
});
