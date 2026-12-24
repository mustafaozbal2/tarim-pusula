import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Button, Card, colors, fontFamily, fontSize } from '@tarim/ui';
import type { EngelDto } from '../src/api/client';
import { FlowHeader, FlowScreen } from '../src/components/FlowParts';
import { YuklemeHatasi } from '../src/components/Yukleme';
import { api } from '../src/session';

/** Ayarlar > Engellediğim kişiler: engel buradan kaldırılır. */
export default function Engellenenler() {
  const [veri, setVeri] = useState<EngelDto[] | null | 'hata'>(null);
  const [hata, setHata] = useState(false);
  const yukle = useCallback(
    () =>
      api
        .engeller()
        .then(setVeri)
        .catch(() => setVeri('hata')),
    [],
  );
  useFocusEffect(
    useCallback(() => {
      void yukle();
    }, [yukle]),
  );
  const kaldir = async (userId: string) => {
    setHata(false);
    try {
      await api.engelKaldir(userId);
      await yukle();
    } catch {
      setHata(true);
    }
  };
  return (
    <FlowScreen>
      <FlowHeader title="Engellediğim kişiler" />
      {veri === 'hata' ? <YuklemeHatasi onRetry={() => void yukle()} /> : null}
      {hata ? <Text style={s.yazi}>Engel kaldırılamadı. Yeniden dene.</Text> : null}
      {Array.isArray(veri) && veri.length === 0 ? (
        <Text style={s.yazi}>Kimseyi engellemedin.</Text>
      ) : null}
      {Array.isArray(veri)
        ? veri.map((k) => (
            <Card key={k.userId} style={{ gap: 8 }} testID="engel-kart">
              <Text style={s.ad}>{k.ad}</Text>
              <Text style={s.yazi}>{new Date(k.createdAt).toLocaleDateString('tr-TR')}</Text>
              <Button
                label="Engeli kaldır"
                variant="secondary"
                onPress={() => void kaldir(k.userId)}
                testID="engel-kaldir"
              />
            </Card>
          ))
        : null}
    </FlowScreen>
  );
}

const s = StyleSheet.create({
  ad: { fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.ink },
  yazi: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.textMuted },
});
