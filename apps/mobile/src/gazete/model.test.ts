import { describe, expect, it } from 'vitest';
import type { AnnouncementDto, HaftalikOzetDto } from '../api/client';
import { gazeteSayfalari, gazeteTarihi, kisalt, sayiNo } from './model';

const d = (id: string, title: string, over: Partial<AnnouncementDto> = {}): AnnouncementDto => ({
  id,
  sourceOrg: 'Manisa İl Tarım ve Orman Müdürlüğü',
  title,
  body: 'Metin '.repeat(80),
  sourceUrl: null,
  publishedAt: '2026-12-18T09:00:00Z',
  needsBadge: false,
  why: '',
  ...over,
});
const ozet: HaftalikOzetDto = {
  hafta: '2026-W51',
  bugun: '2026-12-19',
  destekler: [
    {
      id: 's',
      baslik: 'Zeytin fidanı desteği',
      sonGun: '2026-12-30',
      kaynak: 'TKDK',
      kaynakTarihi: '',
      kaynakUrl: null,
      tarlalar: [],
    },
  ],
  tarihler: [],
  uyarilar: [{ tur: 'don', tarih: '2026-12-16', tarla: 'Ağılköy Bahçesi' }],
  fiyatlar: [
    {
      cropId: 'zeytin',
      urun: 'Zeytin',
      yer: 'Akhisar',
      son: 95,
      sonTarih: '',
      onceki: 90,
      oncekiTarih: '',
      degisimPct: 5.6,
      kaynak: 'Akhisar Ticaret Borsası',
      kaynakUrl: '',
    },
  ],
  not: null,
};

describe('Pusula Gazete', () => {
  it('tarih, sayı numarası, kısaltma', () => {
    expect(gazeteTarihi('2026-12-19')).toBe('19 Aralık 2026 Cumartesi');
    expect(sayiNo('2026-01-01')).toBe(1);
    expect(sayiNo('2026-12-19')).toBe(353);
    expect(kisalt('bir iki üç dört', 9)).toBe('bir iki...');
    expect(kisalt('kısa', 10)).toBe('kısa');
  });

  it('ön sayfa kişiye özel: ilçe ve ürün öne çıkar; arkada ilçe, il, Türkiye, piyasa', () => {
    const k = { ilceler: ['Akhisar'], urunler: ['Zeytin'] };
    const s = gazeteSayfalari(
      [
        d('1', 'Akhisar’da kooperatif toplantısı'),
        d('2', 'Zeytin hasat dönemi uyarısı', { publishedAt: '2026-12-10T09:00:00Z' }),
        d('3', 'İlde gübre dağıtımı', { body: 'Dağıtım noktaları' }),
        d('4', 'TÜİK üretici fiyat endeksi', { nationwide: true, body: 'Genel' }),
        d('5', 'TKDK kredi desteği', { nationwide: true, body: 'Genel' }),
        d('6', 'Sulama birliği duyurusu', { body: 'Genel' }),
        d('7', 'Akhisar’da sulama kanalı', { body: 'Akhisar' }),
        d('8', 'Bölge fidan şenliği', { body: 'Genel' }),
        d('9', 'İlde eğitim programı', { body: 'Genel' }),
        d('10', 'Ulusal buğday raporu', { nationwide: true, body: 'Genel' }),
      ],
      ozet,
      k,
    );
    expect(s[0]!.bolum).toBe('Ön Sayfa · Size Özel');
    const onIds = [s[0]!.manset, ...s[0]!.haberler].map((h) => h!.id);
    expect(onIds.slice(0, 3).sort()).toEqual(['1', '2', '7']);
    expect([s[0]!.manset, ...s[0]!.haberler].find((h) => h!.id === '1')!.neden).toBe(
      'Akhisar için',
    );
    expect([s[0]!.manset, ...s[0]!.haberler].find((h) => h!.id === '2')!.neden).toBe('Zeytin için');
    expect(s[0]!.kutu?.satirlar[0]).toBe('16 Aralık · Don · Ağılköy Bahçesi');
    const adlar = s.map((p) => p.bolum);
    expect(adlar.indexOf('İliniz')).toBeGreaterThan(0);
    expect(adlar.indexOf('İliniz')).toBeLessThan(adlar.indexOf('Türkiye'));
    expect(adlar[adlar.length - 1]).toBe('Piyasa');
    const il = s.find((p) => p.bolum === 'İliniz')!;
    expect(il.kutu?.satirlar).toContain('30 Aralık · Zeytin fidanı desteği');
    const idler = s
      .flatMap((p) => [p.manset, ...p.haberler])
      .filter(Boolean)
      .map((h) => h!.id);
    expect(new Set(idler).size).toBe(idler.length);
    expect(idler.length).toBe(10);
  });

  it('kişi bilgisi yoksa da çalışır; hiç veri yoksa tek boş ön sayfa', () => {
    const s = gazeteSayfalari([d('9', 'Ülke haberi', { nationwide: true })], null);
    expect(s[0]!.manset?.baslik).toBe('Ülke haberi');
    expect(gazeteSayfalari([], null)).toEqual([
      { bolum: 'Ön Sayfa · Size Özel', manset: null, haberler: [], kutu: null },
    ]);
  });
});
