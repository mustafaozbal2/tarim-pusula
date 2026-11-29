import { describe, expect, it } from 'vitest';
import { containsDose } from './pusula';
import {
  RADAR_ESIK,
  RADAR_KATALOGU,
  radarBildirimi,
  radarDegerlendir,
  radarGuven,
  urunGrubu,
  urunSorunlari,
  type RadarSayim,
} from './radar';

const say = (p: Partial<RadarSayim>): RadarSayim => ({
  il: 'Manisa',
  ilce: 'Akhisar',
  kod: 'zeytin-halkali-leke',
  kayit: 5,
  ciftci: 3,
  oncekiKayit: 0,
  sonTarih: '2026-11-29',
  ...p,
});

describe('radar kataloğu', () => {
  it('kodlar tekil, her kayıtta belirti ve önlem var, doz yok (kural 2)', () => {
    const kodlar = RADAR_KATALOGU.map((s) => s.kod);
    expect(new Set(kodlar).size).toBe(kodlar.length);
    for (const s of RADAR_KATALOGU) {
      expect(s.belirtiler.length).toBeGreaterThan(0);
      expect(s.onlemler.length).toBeGreaterThan(0);
      for (const t of [...s.belirtiler, ...s.onlemler]) expect(containsDose(t)).toBe(false);
    }
  });

  it('ürün grubu ve ürüne göre süzme', () => {
    expect(urunGrubu('elma-kiraz-armut-ortulu-olduren-don')).toBe('elma-kiraz-armut');
    expect(urunGrubu('bugday-yazlik')).toBe('bugday');
    expect(urunGrubu('zeytin')).toBe('zeytin');
    expect(urunGrubu(null)).toBeNull();
    const z = urunSorunlari('zeytin').map((s) => s.kod);
    expect(z).toContain('zeytin-halkali-leke');
    expect(z).not.toContain('sari-pas');
    // Bilinmeyen ürün: tüm katalog
    expect(urunSorunlari('bilinmeyen').length).toBe(RADAR_KATALOGU.length);
  });
});

describe('radarDegerlendir', () => {
  it('eşik altı uyarı üretmez: az kayıt, az çiftçi', () => {
    expect(radarDegerlendir([say({ kayit: 4 })])).toEqual([]);
    // Tek çiftçinin 8 fotoğrafı salgın değildir
    expect(radarDegerlendir([say({ kayit: 8, ciftci: 2 })])).toEqual([]);
  });

  it('eşikte "dikkat", yüksekte "yuksek"; artış önceki pencereye göre', () => {
    const [d] = radarDegerlendir([say({ oncekiKayit: 1 })]);
    expect(d!.seviye).toBe('dikkat');
    expect(d!.artiyor).toBe(true);
    const [y] = radarDegerlendir([
      say({ kayit: RADAR_ESIK.yuksekKayit, ciftci: RADAR_ESIK.yuksekCiftci, oncekiKayit: 20 }),
    ]);
    expect(y!.seviye).toBe('yuksek');
    expect(y!.artiyor).toBe(false);
  });

  it('katalogda olmayan kod ve ilçesiz sayım atılır; sıralama ciddiyete göre', () => {
    const r = radarDegerlendir([
      say({ kod: 'uydurma' }),
      say({ ilce: null }),
      say({ kod: 'zeytin-sinegi', kayit: 6, ciftci: 4 }),
      say({ kod: 'sari-pas', kayit: 12, ciftci: 6 }),
    ]);
    expect(r.map((u) => u.kod)).toEqual(['sari-pas', 'zeytin-sinegi']);
  });
});

describe('radarGuven', () => {
  it('sayı ve yazı biçimleri', () => {
    expect(radarGuven(0.72)).toBe(72);
    expect(radarGuven(85)).toBe(85);
    expect(radarGuven(250)).toBeNull();
    expect(radarGuven('yuksek')).toBe(85);
    expect(radarGuven('Yüksek')).toBe(85);
    expect(radarGuven('orta')).toBe(60);
    expect(radarGuven('düşük')).toBe(30);
    expect(radarGuven('70')).toBe(70);
    expect(radarGuven(undefined)).toBeNull();
  });
});

describe('radarBildirimi', () => {
  it('yer, çiftçi sayısı ve belirti içerir; doz içermez', () => {
    const [u] = radarDegerlendir([say({ ciftci: 4, kayit: 6 })]);
    const b = radarBildirimi(u!);
    expect(b.baslik).toContain('Zeytin halkalı leke');
    expect(b.govde).toContain('Akhisar (Manisa)');
    expect(b.govde).toContain('4 çiftçi');
    expect(containsDose(b.govde)).toBe(false);
  });
});
