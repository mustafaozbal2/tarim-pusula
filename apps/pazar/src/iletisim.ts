import { Linking, Platform, Share } from 'react-native';

/** "+905321234567" → "0532 123 45 67" (ekranda okunur biçim). */
export function telefonGoster(t: string): string {
  const d = t.replace(/^\+90/, '');
  return `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8, 10)}`;
}

/** WhatsApp sohbet bağlantısı (wa.me): numara + ile ve boşluksuz, mesaj hazır yazılı. */
export function whatsappAdresi(telefon: string, mesaj: string): string {
  return `https://wa.me/${telefon.replace(/\D/g, '')}?text=${encodeURIComponent(mesaj)}`;
}

/** Web'de bağlantı tıklanır (sayfa gezinmesi takılı kalmasın); telefonda sistem açar. */
export function ac(adres: string) {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const a = document.createElement('a');
    a.href = adres;
    a.target = adres.startsWith('http') ? '_blank' : '_self';
    a.rel = 'noopener';
    a.click();
    return;
  }
  void Linking.openURL(adres);
}

/**
 * Telefonun paylaşım menüsü (WhatsApp, Instagram, SMS, e-posta...). Web'de tarayıcının paylaşımı, o da
 * yoksa panoya kopyalanır. Dönüş: 'paylasildi' | 'kopyalandi' | 'iptal'.
 */
export async function paylasMenusu(
  mesaj: string,
  baslik: string,
): Promise<'paylasildi' | 'kopyalandi' | 'iptal'> {
  if (Platform.OS === 'web') {
    const n = globalThis.navigator as Navigator | undefined;
    if (n?.share) {
      try {
        await n.share({ title: baslik, text: mesaj });
        return 'paylasildi';
      } catch {
        return 'iptal';
      }
    }
    await n?.clipboard?.writeText(mesaj);
    return 'kopyalandi';
  }
  const r = await Share.share({ message: mesaj, title: baslik }, { dialogTitle: baslik });
  return r.action === Share.dismissedAction ? 'iptal' : 'paylasildi';
}
