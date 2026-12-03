import { describe, expect, it } from 'vitest';
import { gun, kg, puanYazi, sayi, telefon } from './bicim';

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
  it('puan yazısı', () => {
    expect(puanYazi({ ortalama: null, sayi: 0 })).toBe('Henüz puan yok');
    expect(puanYazi({ ortalama: 4.5, sayi: 2 })).toBe('4,5 / 5 (2)');
  });
});
