import { useEffect } from 'react';
import { Platform, Text, View } from 'react-native';
import { useCevrimdisi } from '../offline/baglanti';
import { api } from '../session';

/** Çevrimdışıyken yeniden bağlanmayı bu aralıkla dener. */
const DENE_MS = 15_000;

/**
 * Ekranın üstünde: internet yokken "Çevrimdışı moddasınız" notu. Telefondaki kayıtlı bilgiler görünür;
 * bağlantı gelince şerit kendiliğinden kalkar (arka planda yeniden bağlanma denenir).
 */
export function CevrimdisiSeridi() {
  const cevrimdisi = useCevrimdisi();
  useEffect(() => {
    if (!cevrimdisi) return;
    const t = setInterval(() => void api.health().catch(() => undefined), DENE_MS);
    return () => clearInterval(t);
  }, [cevrimdisi]);
  if (!cevrimdisi) return null;
  return (
    <View
      accessibilityRole="alert"
      testID="cevrimdisi-seridi"
      style={{
        position: 'absolute',
        top: Platform.OS === 'web' ? 0 : 28,
        left: 0,
        right: 0,
        backgroundColor: '#3B3127',
        paddingVertical: 6,
        paddingHorizontal: 12,
        zIndex: 50,
      }}
    >
      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700', textAlign: 'center' }}>
        Çevrimdışı moddasınız. Şimdilik telefonda kayıtlı bilgiler görünüyor.
      </Text>
    </View>
  );
}
