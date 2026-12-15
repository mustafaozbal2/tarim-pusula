import { Linking, Platform, Share } from 'react-native';

/** WhatsApp sohbet bağlantısı (wa.me): numara + ile ve boşluksuz, mesaj hazır yazılı. */
export function whatsappAdresi(telefon: string, mesaj: string): string {
  return `https://wa.me/${telefon.replace(/\D/g, '')}?text=${encodeURIComponent(mesaj)}`;
}

/** Web'de bağlantı tıklanır (sayfa gezinmesi takılı kalmasın); telefonda sistem açar. */
export function adresAc(adres: string) {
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
 * yoksa panoya kopyalanır.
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

/**
 * Uyarı kartının başlığı ve metni (don, fırtına, sıcak): yer + ne zaman + değer + ne yapmalı. Kaynak ayrı
 * satırda kalır. Paylaşılan metin uygulamada gösterilenle aynıdır (uydurma yok).
 */
export function uyariKarti(u: {
  baslik: string;
  yer: string | null;
  metin: string;
  kaynak?: string | null;
}): { tur: 'uyari'; baslik: string; metin: string; kaynak: string | null } {
  const baslik = u.yer ? `${u.baslik} (${u.yer})` : u.baslik;
  return {
    tur: 'uyari',
    baslik: baslik.slice(0, 120),
    metin: u.metin.slice(0, 600),
    kaynak: u.kaynak?.slice(0, 200) ?? null,
  };
}
