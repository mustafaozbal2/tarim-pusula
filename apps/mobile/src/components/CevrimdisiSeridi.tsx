import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fontFamily } from '@tarim/ui';
import { useCevrimdisi } from '../offline/baglanti';
import { api } from '../session';

/** Çevrimdışıyken yeniden bağlanmayı bu aralıkla dener. */
const DENE_MS = 15_000;
/** Tek yavaş istekte yanıp sönmesin: kesinti bu kadar sürerse görünür. */
const GECIKME_MS = 3_000;

/**
 * Alt çubuğun hemen üstünde: internet yokken "Çevrimdışı moddasınız" notu. Telefondaki kayıtlı bilgiler görünür;
 * bağlantı gelince şerit kendiliğinden kalkar (arka planda yeniden bağlanma denenir).
 */
export function CevrimdisiSeridi() {
  const cevrimdisi = useCevrimdisi();
  const insets = useSafeAreaInsets();
  const [goster, setGoster] = useState(false);
  useEffect(() => {
    if (!cevrimdisi) return setGoster(false);
    const t = setTimeout(() => setGoster(true), GECIKME_MS);
    return () => clearTimeout(t);
  }, [cevrimdisi]);
  useEffect(() => {
    if (!cevrimdisi) return;
    const t = setInterval(() => void api.health().catch(() => undefined), DENE_MS);
    return () => clearInterval(t);
  }, [cevrimdisi]);
  if (!cevrimdisi || !goster) return null;
  return (
    <View
      accessibilityRole="alert"
      testID="cevrimdisi-seridi"
      style={{
        position: 'absolute',
        // Alt çubuğun üstünde: başlıktaki geri ve yardım düğmelerini kapatmaz.
        bottom: insets.bottom + 98,
        alignSelf: 'center',
        borderRadius: 20,
        backgroundColor: 'rgba(45,37,28,0.94)',
        paddingVertical: 9,
        paddingHorizontal: 16,
        zIndex: 50,
      }}
    >
      <Text
        style={{ color: '#FFFFFF', fontFamily: fontFamily.bold, fontSize: 13, textAlign: 'center' }}
      >
        Çevrimdışı moddasınız. Kayıtlı bilgiler görünüyor.
      </Text>
    </View>
  );
}
