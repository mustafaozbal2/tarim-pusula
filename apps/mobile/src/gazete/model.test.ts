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

  it('ön sayfa kişiye özel; en çok 4 sayfa; fotoğraflar tekrar etmez', () => {
    const k = { ilceler: ['Akhisar'], urunler: ['Zeytin'] };
    const liste = [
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
    ];
    const s = gazeteSayfalari(liste, ozet, k);
    expect(s.length).toBeLessThanOrEqual(4);
    expect(s.map((p) => p.bolum)).toEqual([
      'Ön Sayfa · Size Özel',
      'İlçe ve İl Haberleri',
      'Türkiye',
      'Piyasa ve Başvurular',
    ]);
    const hepsi = (p: (typeof s)[number]) =>
      p.bloklar.flatMap((b) => [b.manset, ...b.haberler]).filter(Boolean);
    const on = hepsi(s[0]!);
    expect(on.map((h) => h!.id).sort()).toEqual(expect.arrayContaining(['1', '2', '7']));
    expect(on.find((h) => h!.id === '1')!.neden).toBe('Akhisar için');
    expect(on.find((h) => h!.id === '2')!.neden).toBe('Zeytin için');
    expect(s[0]!.kutular[0]!.satirlar[0]).toBe('16 Aralık · Don · Ağılköy Bahçesi');
    expect(s[1]!.bloklar.map((b) => b.etiket)).toContain('İLİNİZ');
    expect(s[3]!.kutular.map((x) => x.baslik)).toEqual([
      'Son başvuru günleri',
      'Haftalık hal ve borsa fiyatları',
    ]);
    const idler = s.flatMap(hepsi).map((h) => h!.id);
    expect(new Set(idler).size).toBe(idler.length);
    expect(idler.length).toBe(10);
    const fotolar = s.flatMap(hepsi).flatMap((h) => (h!.foto ? [h!.foto.uri ?? h!.foto.ad] : []));
    expect(fotolar.length).toBeGreaterThan(1);
    expect(new Set(fotolar).size).toBe(fotolar.length);
  });

  it('resmî sitedeki fotoğraf varsa o kullanılır; aynı adres ikinci kez kullanılmaz', () => {
    const s = gazeteSayfalari(
      [
        d('a', 'Birinci', { imageUrl: 'https://x.gov.tr/a.jpg?v=1', nationwide: true }),
        d('b', 'İkinci', { imageUrl: 'https://x.gov.tr/a.jpg?v=2', nationwide: true }),
      ],
      null,
    );
    const hepsi = s.flatMap((p) => p.bloklar.flatMap((b) => [b.manset, ...b.haberler]));
    expect(hepsi.filter((h) => h?.foto?.uri).length).toBe(1);
  });

  it('kişi bilgisi yoksa da çalışır; hiç veri yoksa tek boş ön sayfa', () => {
    const s = gazeteSayfalari([d('9', 'Ülke haberi', { nationwide: true })], null);
    expect(s[0]!.bloklar[0]!.manset?.baslik).toBe('Ülke haberi');
    expect(gazeteSayfalari([], null)).toEqual([
      {
        bolum: 'Ön Sayfa · Size Özel',
        renk: 'yesil',
        bloklar: [{ etiket: null, manset: null, haberler: [] }],
        kutular: [],
      },
    ]);
  });

  it('ilçe ve il boşsa çevre illerle, o da yoksa Türkiye genelle genişler; bölge sayfası boş kalmaz', () => {
    const ok = { ilceler: ['Akhisar'], urunler: [] };
    const cevre = [1, 2, 3, 4, 5, 6, 7].map((n) =>
      d(`c${n}`, `Konya haberi ${n}`, { baskaBolge: true, why: 'Konya', nationwide: false }),
    );
    const ulke = [1, 2, 3, 4, 5, 6].map((n) =>
      d(`u${n}`, `Türkiye haberi ${n}`, { nationwide: true }),
    );
    const s1 = gazeteSayfalari(cevre, null, ok);
    const bolge = s1.find((p) => p.bolum === 'İlçe ve İl Haberleri')!;
    expect(bolge.bloklar.map((b) => b.etiket)).toEqual(['ÇEVRE İLLER']);
    expect(bolge.bloklar[0]!.manset!.neden).toBe('Konya');
    const s2 = gazeteSayfalari(ulke, null, ok);
    const b2 = s2.find((p) => p.bolum === 'İlçe ve İl Haberleri')!;
    expect(b2.bloklar.map((b) => b.etiket)).toEqual(['TÜRKİYE GENELİ']);
  });

  it('başka bölgenin haberi ön sayfaya yalnız yerel haber yetmezse girer', () => {
    const ok = { ilceler: ['Akhisar'], urunler: ['Buğday'] };
    const yerel = [1, 2, 3, 4].map((n) => d(`y${n}`, `Yerel haber ${n}`));
    const uzak = d('uz', 'Eskişehir buğday', {
      baskaBolge: true,
      why: 'Eskişehir',
      title: 'Eskişehir buğday verimi',
    });
    const s1 = gazeteSayfalari([uzak, ...yerel], null, ok)[0]!;
    const ids = [s1.bloklar[0]!.manset, ...s1.bloklar[0]!.haberler].map((h) => h!.id);
    expect(ids).not.toContain('uz');
    const s2 = gazeteSayfalari([uzak, yerel[0]!], null, ok)[0]!;
    expect([s2.bloklar[0]!.manset, ...s2.bloklar[0]!.haberler].map((h) => h!.id)).toContain('uz');
  });
});
