import { describe, expect, it } from 'vitest';
import { gondermedenUyari, riskler } from './risk';

const IBAN = 'TR33 0006 1005 1978 6457 8413 26'; // yayımlanmış örnek IBAN
const KART = '4242 4242 4242 4242'; // yayımlanmış deneme kartı

describe('riskli yazılar uyarı verir', () => {
  it.each([
    ['Kapora gönderirseniz ayırırım', 'kapora'],
    ['KAPARO atmanız lazım', 'kapora'],
    ['1000 TL ön ödeme alıyorum', 'kapora'],
    ['Biraz avans yollayın kasaları hazırlayayım', 'kapora'],
    [`Buraya atın: ${IBAN}`, 'iban'],
    [IBAN.replace(/ /g, ''), 'iban'],
    ['Önce parayı gönderin, kargoya vereyim', 'on-odeme'],
    ['Parayı hemen yatırın', 'on-odeme'],
    ['Hesabıma havale yapın', 'on-odeme'],
    ['Peşin ödeme yapar mısınız', 'on-odeme'],
    ['Telefonunuza gelen kodu bana yazın', 'kod'],
    ['sms kodunu söyler misin', 'kod'],
    ['Şifrenizi gönderin kontrol edeyim', 'kod'],
    [`kart no ${KART}`, 'kart'],
    ['Güvenli ödeme için https://pusula-pazar-odeme.example/giris', 'baglanti'],
    ['www.dolandir.example den bakın', 'baglanti'],
  ])('%s', (yazi, risk) => {
    expect(riskler(yazi)).toContain(risk);
  });
});

describe('olağan alışveriş yazıları uyarı vermez', () => {
  it.each([
    'Merhaba, ilan hâlâ geçerli mi?',
    'Kapora istemiyorum, gelin görün',
    'Kaporasız, elden satış',
    'kapora yok',
    'Kapora almam, malı görünce ödersiniz',
    'Kimseye kapora göndermeyin',
    'Teslimde havale yaparım',
    'Parayı teslim alınca peşin veririm',
    'Peşin alırım, 30 olur mu?',
    'Nakit ya da havale olur',
    'Ödemeyi teslimatta yapın',
    'Ürünü gördükten sonra hesabıma havale yapın',
    'Yarın 500 kg gönderirim',
    'Fotoğraf gönderin lütfen',
    'Konum atın gelelim',
    'Önce kasaları hazırlayın',
    'Hemen gelin, hazır',
    'Kilosu 32 TL, 600 kg var',
    'Ara: 0532 123 45 67',
    'İlan no 100245, traktör 2015 model 4200 saatte',
    'Barkod 8690000000000 yazıyor',
    'Seri no 1234 5678 9012 3456', // 16 hane ama kart sağlaması tutmaz
    'Gelen kodu kimseye söylemeyin',
    'Ürün kodu 45 olan damla boru',
    'Kod 12 numaralı parça lazım',
    'TR belgeli, 2020 yapımı',
    'Avanos’tan geliyorum',
    'Katalog: https://tarimpusula.onrender.com/p/abc',
    'Hesabı kapattık, sağ olun',
    'Depo yerinde görülebilir',
  ])('%s', (yazi) => {
    expect(riskler(yazi)).toEqual([]);
  });
});

describe('göndermeden önce', () => {
  it('kart numarası ve onay kodu yazınca uyarır; olağan sayıda susar', () => {
    expect(gondermedenUyari(KART)).toContain('Kart');
    expect(gondermedenUyari('kodum 482913')).toContain('kodu');
    expect(gondermedenUyari('gelen kod: 4829')).toContain('kodu');
    for (const y of ['500 kg, 32 TL', '0532 123 45 67', 'ilan no 100245', 'ürün kodu 45'])
      expect(gondermedenUyari(y), y).toBeNull();
  });
});
