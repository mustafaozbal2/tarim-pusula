import { useState } from 'react';
import { Text } from 'react-native';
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
}: {
  girdi: PaylasGirdiDto;
  etiket?: string;
  testID?: string;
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
      <Button
        label={mesgul ? 'Hazırlanıyor...' : etiket}
        variant="secondary"
        onPress={() => void paylas()}
        testID={testID ?? 'paylas'}
      />
      {not ? (
        <Text
          style={{ fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.forest }}
        >
          {not}
        </Text>
      ) : null}
    </>
  );
}
