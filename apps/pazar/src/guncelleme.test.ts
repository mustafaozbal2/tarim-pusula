import { describe, expect, it } from 'vitest';
import { apkDurumu, surumKarsilastir } from './guncelleme';

const ADRES = 'https://tarimpusula.onrender.com/pusula-pazar.apk';

describe('sürüm karşılaştırma', () => {
  it('sayısal karşılaştırır', () => {
    expect(surumKarsilastir('0.1.1', '0.1.10')).toBe(-1);
    expect(surumKarsilastir('0.2.0', '0.1.9')).toBe(1);
    expect(surumKarsilastir('0.1', '0.1.0')).toBe(0);
  });
});

describe('APK durumu', () => {
  it('yeni sürüm varsa güncelleme önerir', () => {
    expect(apkDurumu('0.1.1', { son: '0.1.2', adres: ADRES })).toEqual({
      tur: 'var',
      son: '0.1.2',
      adres: ADRES,
      zorunlu: false,
    });
  });
  it('enAz altındaysa zorunlu', () => {
    expect(apkDurumu('0.1.1', { son: '0.2.0', enAz: '0.2.0', adres: ADRES })).toMatchObject({
      zorunlu: true,
    });
  });
  it('güncel, bozuk dosya ya da güvensiz adres: engel yok', () => {
    expect(apkDurumu('0.1.2', { son: '0.1.2', adres: ADRES })).toEqual({ tur: 'guncel' });
    expect(apkDurumu('0.1.1', null)).toEqual({ tur: 'guncel' });
    expect(apkDurumu('0.1.1', { son: 3 })).toEqual({ tur: 'guncel' });
    expect(apkDurumu('0.1.1', { son: '0.2.0', adres: 'http://x/y.apk' })).toEqual({
      tur: 'guncel',
    });
    expect(apkDurumu('0.1.1', { son: '0.2.0', adres: 'https://x/y.exe' })).toEqual({
      tur: 'guncel',
    });
  });
});
