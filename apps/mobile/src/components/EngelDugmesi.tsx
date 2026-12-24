import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, colors, fontFamily, fontSize } from '@tarim/ui';
import { api } from '../session';

/** Küçük "Bu kişiyi engelle" bağlantısı: önce sorar, engelleyince liste yenilenir. */
export function EngelDugmesi({
  hedefTur,
  hedefId,
  ad,
  onEngellendi,
}: {
  hedefTur: 'hizmet' | 'kiralik';
  hedefId: string;
  ad: string;
  onEngellendi: () => void;
}) {
  const [acik, setAcik] = useState(false);
  const [bekliyor, setBekliyor] = useState(false);
  const [hata, setHata] = useState(false);
  const engelle = async () => {
    setBekliyor(true);
    setHata(false);
    try {
      await api.engelle({ hedefTur, hedefId });
      onEngellendi();
    } catch {
      setHata(true);
      setBekliyor(false);
    }
  };
  return (
    <View style={{ gap: 6 }}>
      <Pressable
        accessibilityRole="button"
        onPress={() => setAcik(!acik)}
        hitSlop={6}
        testID="engel-ac"
      >
        <Text style={s.bag}>{acik ? 'Vazgeç' : 'Bu kişiyi engelle'}</Text>
      </Pressable>
      {acik ? (
        <>
          <Text style={s.yazi}>
            {ad} ile birbirinizin ilanını ve kartını görmezsiniz. Kendisine haber verilmez. Ayarlar
            sayfasından geri alabilirsin.
          </Text>
          <Button
            label={bekliyor ? 'Engelleniyor...' : 'Engelle'}
            variant="secondary"
            disabled={bekliyor}
            onPress={() => void engelle()}
            testID="engel-onay"
          />
        </>
      ) : null}
      {hata ? <Text style={s.yazi}>Engellenemedi. Yeniden dene.</Text> : null}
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
  yazi: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.textMuted },
});
