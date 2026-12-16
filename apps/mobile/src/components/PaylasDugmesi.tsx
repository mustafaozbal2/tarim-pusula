import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { Button, colors, fontFamily, fontSize } from '@tarim/ui';
import type { PaylasGirdiDto } from '../api/client';
import { api } from '../session';
import { paylasMenusu } from '../paylas/paylas';

/**
 * Paylaş düğmesi (G44): sunucudan kısa bağlantılı kart alır, telefonun paylaşım menüsünü açar
 * (WhatsApp, Instagram, SMS...). WhatsApp'ta bağlantı önizlemesi Tarım Pusula adı ve görseliyle çıkar.
 */
export function PaylasDugmesi({
  girdi,
  etiket = 'Paylaş',
  testID,
  koyu,
}: {
  girdi: PaylasGirdiDto;
  etiket?: string;
  testID?: string;
  /** Koyu kart üstünde: altın çerçeveli, beyaz yazılı düğme. */
  koyu?: boolean;
}) {
  const [mesgul, setMesgul] = useState(false);
  const [not, setNot] = useState<string | null>(null);
  const paylas = async () => {
    setMesgul(true);
    setNot(null);
    try {
      const p = await api.paylas(girdi);
      const r = await paylasMenusu(p.mesaj, p.baslik);
      if (r === 'kopyalandi') setNot('Bağlantı kopyalandı; istediğin yere yapıştır.');
    } catch {
      setNot('Paylaşılamadı. İnternet gelince yeniden dene.');
    } finally {
      setMesgul(false);
    }
  };
  return (
    <>
      {koyu ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => void paylas()}
          testID={testID ?? 'paylas'}
          style={({ pressed }) => ({
            borderWidth: 1.5,
            borderColor: '#E0A21A',
            borderRadius: 16,
            paddingVertical: 12,
            alignItems: 'center',
            marginTop: 8,
            transform: [{ scale: pressed ? 1.03 : 1 }],
          })}
        >
          <Text style={{ fontFamily: fontFamily.extrabold, fontSize: 15, color: '#FFFFFF' }}>
            {mesgul ? 'Hazırlanıyor...' : etiket}
          </Text>
        </Pressable>
      ) : (
        <Button
          label={mesgul ? 'Hazırlanıyor...' : etiket}
          variant="secondary"
          onPress={() => void paylas()}
          testID={testID ?? 'paylas'}
        />
      )}
      {not ? (
        <Text
          style={{
            fontFamily: fontFamily.medium,
            fontSize: fontSize.small,
            color: koyu ? '#DDF1EE' : colors.forest,
          }}
        >
          {not}
        </Text>
      ) : null}
    </>
  );
}
