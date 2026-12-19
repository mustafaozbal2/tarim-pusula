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

describe('Canlı Gazete', () => {
  it('tarih, sayı numarası, kısaltma', () => {
    expect(gazeteTarihi('2026-12-19')).toBe('19 Aralık 2026 Cumartesi');
    expect(sayiNo('2026-01-01')).toBe(1);
    expect(sayiNo('2026-12-19')).toBe(353);
    expect(kisalt('bir iki üç dört', 9)).toBe('bir iki...');
    expect(kisalt('kısa', 10)).toBe('kısa');
  });

  it('manşet ilçeden; her haber bir kez basılır; destek, Türkiye ve piyasa sayfaları', () => {
    const s = gazeteSayfalari(
      [
        d('1', 'Akhisar’da zeytin hasadı başladı'),
        d('2', 'Hibe başvuruları açıldı', { category: 'yonlendirme' }),
        d('3', 'Gübre dağıtımı'),
        d('4', 'TÜİK üretici fiyat endeksi', { nationwide: true }),
        d('5', 'TKDK kredi desteği', { nationwide: true }),
        d('6', 'Kooperatif toplantısı'),
        d('7', 'Sulama birliği duyurusu'),
      ],
      ozet,
    );
    expect(s.map((p) => p.bolum)).toEqual([
      'Ön Sayfa',
      'Destek ve Hibe',
      'Bölgeden',
      'Türkiye',
      'Piyasa',
    ]);
    expect(s[0]!.manset?.baslik).toBe('Akhisar’da zeytin hasadı başladı');
    expect(s[0]!.kutu?.satirlar[0]).toBe('16 Aralık · Don · Ağılköy Bahçesi');
    expect(s[1]!.kutu?.satirlar).toContain('30 Aralık · Zeytin fidanı desteği');
    const idler = s
      .flatMap((p) => [p.manset, ...p.haberler])
      .filter(Boolean)
      .map((h) => h!.id);
    expect(new Set(idler).size).toBe(idler.length);
    expect(s[4]!.kutu?.satirlar[0]).toContain('Zeytin (Akhisar): 95 TL/kg');
    expect(s[0]!.manset!.ozet.length).toBeLessThanOrEqual(323);
  });

  it('ilçe haberi yoksa ülke geneliyle tamamlanır; hiç veri yoksa tek boş ön sayfa', () => {
    const s = gazeteSayfalari([d('9', 'Ülke haberi', { nationwide: true })], null);
    expect(s[0]!.manset?.baslik).toBe('Ülke haberi');
    expect(gazeteSayfalari([], null)).toEqual([
      { bolum: 'Ön Sayfa', manset: null, haberler: [], kutu: null },
    ]);
  });
});
