import { describe, expect, it } from 'vitest';
import { aramaCoz, fiyatDegisimi, oneriPuani, sureBaslangic, urunKelimeleri } from './kurallar';

describe('G44 pazar kuralları', () => {
  it('arama: rakam ilan numarası, diğeri kelime', () => {
    expect(aramaCoz('100023')).toEqual({ ilanNo: 100023, kelime: null });
    expect(aramaCoz('#100023')).toEqual({ ilanNo: 100023, kelime: null });
    expect(aramaCoz(' pulluk ')).toEqual({ ilanNo: null, kelime: 'pulluk' });
    expect(aramaCoz('75 beygir')).toEqual({ ilanNo: null, kelime: '75 beygir' });
    expect(aramaCoz('')).toEqual({ ilanNo: null, kelime: null });
  });
  it('süre süzgeci: 48 saat, 1 hafta, 1 ay', () => {
    const t = new Date('2026-12-15T12:00:00Z');
    expect(sureBaslangic('48s', t)?.toISOString()).toBe('2026-12-13T12:00:00.000Z');
    expect(sureBaslangic('1h', t)?.toISOString()).toBe('2026-12-08T12:00:00.000Z');
    expect(sureBaslangic('1a', t)?.toISOString()).toBe('2026-11-15T12:00:00.000Z');
    expect(sureBaslangic(undefined, t)).toBeNull();
  });
  it('fiyat değişimi yönü ve yüzdesi', () => {
    expect(fiyatDegisimi(1000, 900)).toEqual({ yon: 'dustu', yuzde: 10 });
    expect(fiyatDegisimi(1000, 1250)).toEqual({ yon: 'artti', yuzde: 25 });
    expect(fiyatDegisimi(1000, 1000)).toBeNull();
  });
  it('öneri: ürünle ilgili ilan önce, sonra ilçe, sonra il', () => {
    const ben = {
      urunler: [{ id: 'zeytin', ad: 'Zeytin' }],
      il: 'Manisa',
      ilceler: new Set(['akhisar']),
    };
    expect(urunKelimeleri('zeytin', 'Zeytin')).toContain('silkeleme');
    expect(
      oneriPuani(
        { baslik: 'Zeytin silkeleme makinesi', aciklama: '', province: 'İzmir', district: null },
        ben,
      ),
    ).toEqual({ puan: 3, neden: 'Zeytin araziniz için' });
    expect(
      oneriPuani({ baslik: 'Römork', aciklama: '', province: 'Manisa', district: 'Akhisar' }, ben),
    ).toEqual({ puan: 2, neden: 'İlçenizde' });
    expect(
      oneriPuani({ baslik: 'Römork', aciklama: '', province: 'Manisa', district: 'Soma' }, ben),
    ).toEqual({ puan: 1, neden: 'İlinizde' });
    expect(
      oneriPuani({ baslik: 'Römork', aciklama: '', province: 'Adana', district: null }, ben).puan,
    ).toBe(0);
  });
});
