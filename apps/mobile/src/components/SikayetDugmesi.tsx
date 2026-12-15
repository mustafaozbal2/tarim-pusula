import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Chip, colors, fontFamily, fontSize } from '@tarim/ui';
import { api } from '../session';

const NEDENLER = [
  ['dolandiricilik', 'Dolandırıcılık şüphesi'],
  ['yaniltici', 'Yanıltıcı bilgi'],
  ['uygunsuz', 'Uygunsuz'],
  ['diger', 'Diğer'],
] as const;

/** Küçük "Şikâyet et" bağlantısı: neden seçilir, yönetici kuyruğuna gider. */
export function SikayetDugmesi({
  hedefTur,
  hedefId,
}: {
  hedefTur: 'hizmet' | 'kiralik';
  hedefId: string;
}) {
  const [acik, setAcik] = useState(false);
  const [sonuc, setSonuc] = useState<string | null>(null);
  const gonder = async (neden: (typeof NEDENLER)[number][0]) => {
    try {
      await api.sikayet({ hedefTur, hedefId, neden });
      setSonuc('Bildiriminiz alındı. İnceleyeceğiz.');
    } catch {
      setSonuc('Gönderilemedi. Yeniden deneyin.');
    }
    setAcik(false);
  };
  if (sonuc) return <Text style={s.yazi}>{sonuc}</Text>;
  return (
    <View style={{ gap: 6 }}>
      <Pressable accessibilityRole="button" onPress={() => setAcik(!acik)} hitSlop={6}>
        <Text style={s.bag}>{acik ? 'Vazgeç' : 'Şüpheli mi? Bildir'}</Text>
      </Pressable>
      {acik ? (
        <View style={s.satir}>
          {NEDENLER.map(([k, ad]) => (
            <Chip key={k} label={ad} selected={false} onPress={() => void gonder(k)} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  bag: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: colors.brick,
    textDecorationLine: 'underline',
  },
  yazi: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.forest },
  satir: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
