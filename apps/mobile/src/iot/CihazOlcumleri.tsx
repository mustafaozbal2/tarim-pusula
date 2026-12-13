import { Linking, StyleSheet, Text } from 'react-native';
import { Button, colors, fontFamily, fontSize } from '@tarim/ui';
import type { IotOzetDto } from '../api/client';
import { METRIK, olcumDegeri, olcumYasi, sonKonum } from './model';

/** Bir cihazın adı, son ölçümleri ve varsa konumu (ana sayfa ve sensör ekranı ortak kullanır). */
export function CihazOlcumleri({ c }: { c: IotOzetDto['cihazlar'][number] }) {
  const konum = sonKonum(c.son);
  const olcumler = Object.entries(c.son).filter(([m]) => m in METRIK);
  return (
    <>
      <Text style={styles.ad}>{c.name}</Text>
      {olcumler.map(([m, v]) => (
        <Text key={m} style={styles.govde}>
          {METRIK[m]}: {olcumDegeri(m, v.value)}{' '}
          <Text style={styles.kucuk}>({olcumYasi(v.at)})</Text>
        </Text>
      ))}
      {konum ? (
        <>
          <Text style={styles.govde}>
            Konum: {konum.yazi} <Text style={styles.kucuk}>({olcumYasi(konum.at)})</Text>
          </Text>
          <Button
            label="Haritada gör"
            variant="secondary"
            onPress={() => void Linking.openURL(konum.harita)}
          />
        </>
      ) : null}
      {Object.keys(c.son).length === 0 ? (
        <Text style={styles.kucuk}>Bu cihazdan henüz veri gelmedi.</Text>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  ad: { fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.forest },
  govde: { fontFamily: fontFamily.semibold, fontSize: fontSize.body, color: colors.forest },
  kucuk: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.textMuted },
});
