import { describe, expect, it } from 'vitest';
import { cropIdFor, parseTobbBorsa } from './parse';
import { tobbKaynaklari } from './collector';

const satir = (c: string[]) => `<tr>${c.map((x) => `<td>${x}</td>`).join('')}</tr>`;
const html = `<table><tr><th>Ürün Adı</th><th>Birim</th></tr>${[
  [
    'ANTEP FISTIĞI BOZ İÇ',
    'KG',
    '03.12.2026 16:50',
    '1.840,000',
    '1.840,000',
    '1.840,000',
    '13.850',
    '2',
    '25.484.000,00',
  ],
  [
    'ANTEP FISTIĞI KABUKLU',
    'KG',
    '03.12.2026 16:50',
    '650,000',
    '700,000',
    '675,000',
    '3.056',
    '3',
    '1,00',
  ],
  [
    'BUĞDAY EKMEKLİK KIRMIZI YARI SERT (1.DERECE)',
    'KG',
    '04.12.2026 11:25',
    '16,211',
    '17,000',
    '16,5',
    '1',
    '1',
    '1',
  ],
  [
    'BUĞDAY EKMEKLİK BEYAZ YARI SERT (3.DERECE)',
    'KG',
    '03.12.2026 16:25',
    '16.000,000',
    '16.000,000',
    '16.000,000',
    '1',
    '1',
    '1',
  ],
  ['ARPA YEMLİK', 'KG', '12.02.2026 13:45', '13,230', '13,350', '13,277', '1', '1', '1'],
  ['ZEYTİN YAĞLIK', 'KG', '02.12.2026 17:05', '18,370', '51,020', '37,5', '1', '1', '1'],
  ['ZEYTİN YAĞI HAM', 'KG', '02.12.2026 17:05', '80,000', '130,000', '118,2', '1', '1', '1'],
  [
    'BUĞDAY UNU TİP 2',
    'KG',
    '01.12.2026 13:26',
    '1.118,960',
    '1.302,900',
    '1.263,560',
    '1',
    '1',
    '1',
  ],
]
  .map(satir)
  .join('')}</table>`;

describe('TOBB borsa ayrıştırıcı', () => {
  const r = parseTobbBorsa(html, new Date('2026-12-06T12:00:00Z'));
  it('Antep fıstığı, buğday, zeytin kaynak tarihiyle çıkar', () => {
    expect(r.find((x) => x.productName === 'ANTEP FISTIĞI KABUKLU')).toMatchObject({
      cropId: 'antep-fistigi',
      priceMin: 650,
      priceMax: 700,
      priceDate: '2026-12-03',
    });
    expect(r.find((x) => x.productName.startsWith('BUĞDAY EKMEKLİK KIRMIZI'))).toMatchObject({
      cropId: 'bugday',
      priceMin: 16.211,
      priceMax: 17,
      priceDate: '2026-12-04',
    });
    expect(r.find((x) => x.productName === 'ZEYTİN YAĞLIK')?.cropId).toBe('zeytin');
  });
  it('eski satır, tahılda birim hatası, zeytinyağı ve un atlanır/eşlenmez', () => {
    expect(r.some((x) => x.productName === 'ARPA YEMLİK')).toBe(false); // 45 günden eski
    expect(r.some((x) => x.productName.includes('BEYAZ YARI SERT'))).toBe(false); // 16000 TL/kg
    expect(cropIdFor('ZEYTİN YAĞI HAM')).toBeNull();
    expect(cropIdFor('BUĞDAY UNU TİP 2')).toBeNull();
  });
  it('kaynaklar borsa başına, MARKET_TOBB=0 ile kapanır', () => {
    expect(tobbKaynaklari({}).length).toBe(13);
    expect(tobbKaynaklari({ MARKET_TOBB: '0' })).toEqual([]);
  });
});
