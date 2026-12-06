import { describe, expect, it } from 'vitest';
import { nemdenSulama } from './nemSulama';

// Tın toprak örneği: θFC 0,30, θWP 0,15, Zr 1,0 m → TAW = 150 mm; p 0,5 → RAW = 75 mm (FAO-56 denk. 82-83).
const temel = { thetaFc: 0.3, thetaWp: 0.15, rootDepthM: 1, p: 0.5, olcumYasSaat: 1 };

describe('nemdenSulama (FAO-56 denk. 82-84)', () => {
  it('Dr ≥ RAW: sulama önerilir, net su = Dr, 1 mm = 1 m³/da', () => {
    const r = nemdenSulama({ ...temel, theta: 0.2, alanDekar: 2 });
    expect(r).toMatchObject({ durum: 'sulayin', tawMm: 150, rawMm: 75, drMm: 100, netMm: 100 });
    expect(r).toMatchObject({ hacimM3: 200, acil: false });
  });
  it('Dr < RAW: gerek yok, stres eşiğine kalan su', () => {
    expect(nemdenSulama({ ...temel, theta: 0.27 })).toMatchObject({
      durum: 'gerek-yok',
      drMm: 30,
      kalanMm: 45,
      netMm: 0,
      hacimM3: null,
    });
  });
  it('tam eşikte (Dr = RAW) stres başlar: sulayın', () => {
    expect(nemdenSulama({ ...temel, theta: 0.225 }).durum).toBe('sulayin');
  });
  it('solma noktası ve altı acil; tarla kapasitesinin üstü Dr = 0', () => {
    expect(nemdenSulama({ ...temel, theta: 0.14 })).toMatchObject({ durum: 'sulayin', acil: true });
    expect(nemdenSulama({ ...temel, theta: 0.35 })).toMatchObject({ drMm: 0, kalanMm: 75 });
  });
  it('eski ya da geçersiz ölçümle öneri yok', () => {
    expect(nemdenSulama({ ...temel, theta: 0.2, olcumYasSaat: 7 }).durum).toBe('veri-eski');
    expect(nemdenSulama({ ...temel, theta: Number.NaN }).durum).toBe('gecersiz');
    expect(nemdenSulama({ ...temel, theta: 0.2, thetaWp: 0.3 }).durum).toBe('gecersiz');
    expect(nemdenSulama({ ...temel, theta: 1.5 }).durum).toBe('gecersiz');
  });
});
