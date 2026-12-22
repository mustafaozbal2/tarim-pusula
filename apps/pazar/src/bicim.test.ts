import { describe, expect, it } from 'vitest';
import { gun, gunTr, katla, kg, puanYazi, sayi, telefon, zaman } from './bicim';

describe('biçim', () => {
  it('telefonu +905XXXXXXXXX biçimine çevirir', () => {
    expect(telefon('0532 123 45 67')).toBe('+905321234567');
    expect(telefon('+90 (532) 123-45-67')).toBe('+905321234567');
    expect(telefon('5321234567')).toBe('+905321234567');
    expect(telefon('0212 123 45 67')).toBeNull();
    expect(telefon('123')).toBeNull();
  });
  it('sayı okur: virgül ondalık, nokta binlik', () => {
    expect(sayi('18,5')).toBe(18.5);
    expect(sayi('950.000')).toBe(950000);
    expect(sayi('1.250.000,50')).toBe(1250000.5);
    expect(sayi('18.5')).toBe(18.5); // yalnız nokta tuşu olan klavye: 185 değil
    expect(sayi('18.50 TL')).toBe(18.5);
    expect(sayi('1.2.3')).toBeNull();
    expect(sayi('')).toBeNull();
    expect(sayi('-3')).toBeNull();
    expect(sayi('abc')).toBeNull();
  });
  it('miktar ve tarih', () => {
    expect(kg(100)).toBe('100 kg');
    expect(kg(2500)).toBe('2,5 ton');
    expect(gun('2026-12-03', '2026-12-03')).toBe('bugün');
    expect(gun('2026-12-04', '2026-12-03')).toBe('yarın');
    expect(gun('2026-12-25', '2026-12-03')).toBe('25 Aralık');
  });
  it('zaman: bugün saat, dün, eski gün (Türkiye saati)', () => {
    const simdi = new Date('2026-12-22T10:00:00Z');
    expect(zaman('2026-12-22T06:05:00Z', simdi)).toBe('09:05');
    expect(zaman('2026-12-21T21:30:00Z', simdi)).toBe('00:30');
    expect(zaman('2026-12-21T10:00:00Z', simdi)).toBe('dün');
    expect(gunTr('2026-12-05T10:00:00Z', simdi)).toBe('5 Aralık');
  });
  it('arama katlaması', () => {
    expect(['Iğdır', 'IĞDIR', 'igdir'].map(katla)).toEqual(['igdir', 'igdir', 'igdir']);
    expect(katla(' Şanlıurfa ')).toBe('sanliurfa');
  });
  it('puan yazısı', () => {
    expect(puanYazi({ ortalama: null, sayi: 0 })).toBe('Henüz puan yok');
    expect(puanYazi({ ortalama: 4.5, sayi: 2 })).toBe('4,5 / 5 (2)');
  });
});
