import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Linking: {}, Platform: { OS: 'android' }, Share: {} }));
const { telefonGoster, whatsappAdresi } = await import('./iletisim');

describe('iletişim yardımcıları', () => {
  it('telefon okunur biçimde', () => {
    expect(telefonGoster('+905321234567')).toBe('0532 123 45 67');
  });
  it('WhatsApp adresi numara ve hazır mesajla', () => {
    expect(whatsappAdresi('+905321234567', 'Merhaba, ilan no 100001')).toBe(
      'https://wa.me/905321234567?text=Merhaba%2C%20ilan%20no%20100001',
    );
  });
});
