import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, colors, fontFamily, fontSize } from '@tarim/ui';
import type { IotOzetDto } from '../api/client';
import { CihazOlcumleri } from '../iot/CihazOlcumleri';
import { oneriYazi } from '../iot/model';
import { api } from '../session';

/** Ana sayfanın "Sensör Verileri" sekmesi: seçili arazinin cihazları, son veriler ve cihaz ekleme. */
export function SensorPaneli({ fieldId }: { fieldId: string }) {
  const router = useRouter();
  const [d, setD] = useState<IotOzetDto | null | 'hata'>(null);
  useFocusEffect(
    useCallback(() => {
      setD(null);
      api.iotOzet(fieldId).then(setD, () => setD('hata'));
    }, [fieldId]),
  );
  const oneri = d && d !== 'hata' && d.cihazlar.length ? oneriYazi(d.oneri) : null;
  return (
    <View style={styles.kap} testID="ana-sensor">
      {d === null ? <Text style={styles.not}>Sensör verileri yükleniyor...</Text> : null}
      {d === 'hata' ? (
        <Text style={styles.not}>Sensör verileri alınamadı. İnternet bağlantını kontrol et.</Text>
      ) : null}
      {d && d !== 'hata' && d.cihazlar.length === 0 ? (
        <Text style={styles.not}>
          Bu araziye bağlı cihaz yok. Nem sensörü, hava istasyonu, drone ya da kendi yaptığın cihazı
          ekleyebilirsin.
        </Text>
      ) : null}
      {oneri ? (
        <Card style={styles.kart}>
          <Text style={styles.ad}>{oneri.baslik}</Text>
          <Text style={styles.not}>{oneri.govde}</Text>
        </Card>
      ) : null}
      {d && d !== 'hata'
        ? d.cihazlar.map((c) => (
            <Card key={c.id} style={styles.kart}>
              <CihazOlcumleri c={c} />
            </Card>
          ))
        : null}
      <Button
        label="Cihaz ekle"
        testID="ana-cihaz-ekle"
        onPress={() => router.push({ pathname: '/cihaz-ekle', params: { fieldId } })}
      />
      <Button
        label="Sulama önerisi ve cihaz anahtarı"
        variant="secondary"
        onPress={() => router.push('/iot-sulama')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  kap: { gap: 10 },
  kart: { gap: 4 },
  ad: { fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.forest },
  not: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.forest },
});
