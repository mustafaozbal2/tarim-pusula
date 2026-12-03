import { describe, expect, it } from 'vitest';
import { hataMetni, yenidenDenenir } from './yeniden';

describe('yeniden deneme', () => {
  it('ağ hatası ve ağ geçidi hataları her yöntemde yeniden denenir', () => {
    for (const s of [0, 502, 503, 504]) {
      expect(yenidenDenenir(s, 'GET')).toBe(true);
      expect(yenidenDenenir(s, 'POST')).toBe(true);
    }
  });
  it('500 yalnız GET; 4xx hiç', () => {
    expect(yenidenDenenir(500, 'GET')).toBe(true);
    expect(yenidenDenenir(500, 'POST')).toBe(false);
    for (const s of [400, 401, 403, 404, 429]) expect(yenidenDenenir(s, 'GET')).toBe(false);
  });
});

describe('hata metni', () => {
  it('İngilizce sunucu metni çiftçiye gösterilmez', () => {
    expect(hataMetni(500, 'Internal server error')).toBe(
      'Sunucu şu an yanıt vermiyor. Birkaç saniye sonra tekrar deneyin.',
    );
    expect(hataMetni(502, null)).toContain('Sunucu');
    expect(hataMetni(0, null)).toContain('İnternet');
    expect(hataMetni(400, 'Bad Request')).toBe(
      'İşlem yapılamadı. Bilgileri kontrol edip tekrar deneyin.',
    );
  });
  it('Türkçe sunucu mesajı aynen geçer', () => {
    expect(hataMetni(401, 'Telefon numarası ya da şifre yanlış')).toBe(
      'Telefon numarası ya da şifre yanlış',
    );
    expect(hataMetni(429, 'Çok fazla yanlış deneme. 15 dakika sonra tekrar deneyin.')).toContain(
      '15 dakika',
    );
  });
});
