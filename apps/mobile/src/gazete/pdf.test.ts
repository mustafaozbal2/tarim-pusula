import { describe, expect, it } from 'vitest';
import { gazeteHtml, gazeteMetni } from './pdf';
import type { GazeteSayfasi } from './model';

const s: GazeteSayfasi[] = [
  {
    bolum: 'Ön Sayfa · Size Özel',
    renk: 'yesil',
    bloklar: [
      {
        etiket: null,
        manset: {
          id: '1',
          baslik: 'Don <uyarısı> & sulama',
          ozet: 'ozet',
          kaynak: 'Manisa İl Müdürlüğü',
          tarih: '2026-12-18',
          foto: { uri: 'https://x.gov.tr/a.jpg', ad: 'genis_tarla' as never },
          neden: 'Akhisar için',
        },
        haberler: [],
      },
    ],
    kutular: [{ baslik: 'Son başvuru günleri', satirlar: ['30 Aralık · Destek'], kaynak: 'TKDK' }],
  },
];
const kunye = { tarih: '19 Aralık 2026 Cumartesi', sayi: 353, baski: 'Akhisar' };

describe('gazete paylaşımı', () => {
  it('HTML: bölüm bandı, kaçışlı başlık, fotoğraf ve kutu içerir', () => {
    const h = gazeteHtml(s, kunye);
    expect(h).toContain('ÖN SAYFA · SİZE ÖZEL');
    expect(h).toContain('Don &lt;uyarısı&gt; &amp; sulama');
    expect(h).toContain('https://x.gov.tr/a.jpg');
    expect(h).toContain('Son başvuru günleri');
    expect(h).toContain('Sayı 353');
  });
  it('metin: manşetler ve site adresi', () => {
    const m = gazeteMetni(s, kunye, 'https://tarimpusula.onrender.com');
    expect(m).toContain('• Don <uyarısı> & sulama');
    expect(m).toContain('https://tarimpusula.onrender.com');
  });
});
