import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Linking: {}, Platform: { OS: 'android' }, Share: {} }));
const { uyariKarti, whatsappAdresi } = await import('./paylas');

describe('paylaşım yardımcıları', () => {
  it('WhatsApp adresi numara ve hazır mesajla', () => {
    expect(whatsappAdresi('+905321234567', 'Merhaba')).toBe(
      'https://wa.me/905321234567?text=Merhaba',
    );
  });
  it('uyarı kartı yer adını başlığa ekler, uzunlukları sınırlar', () => {
    const k = uyariKarti({ baslik: 'Don uyarısı', yer: 'Akhisar', metin: 'x'.repeat(700) });
    expect(k.baslik).toBe('Don uyarısı (Akhisar)');
    expect(k.metin).toHaveLength(600);
    expect(k.kaynak).toBeNull();
  });
});
