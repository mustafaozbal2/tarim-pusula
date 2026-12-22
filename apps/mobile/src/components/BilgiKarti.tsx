import type { ComponentRef, Ref } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, colors, fontFamily, fontSize } from '@tarim/ui';
import { Acilir, Sayi } from '../design/Hareket';

type GorunumRef = Ref<ComponentRef<typeof View>>;

/** "Nasıl okunur?" bilgisi: kapalı tek satır; merak eden dokununca açılır. */
export function BilgiKarti({
  title,
  lines,
  testID,
  ref,
}: {
  title: string;
  lines: string[];
  testID?: string;
  ref?: GorunumRef;
}) {
  return (
    <View ref={ref}>
      <Acilir baslik={title} testID={testID}>
        {lines.map((l) => (
          <View key={l} style={styles.row}>
            <View style={styles.dot} />
            <Text style={styles.text}>{l}</Text>
          </View>
        ))}
      </Acilir>
    </View>
  );
}

/** Üç sayılı özet karolar (ör. tarla sayısı · toplam alan · cihaz). */
export function OzetKarolari({
  items,
  ref,
}: {
  items: { label: string; value: string }[];
  ref?: GorunumRef;
}) {
  return (
    <Card ref={ref} style={styles.tiles}>
      {items.map((i, k) => (
        <View key={i.label} style={[styles.tile, k > 0 && styles.ayrac]}>
          <Deger v={i.value} />
          <Text style={styles.tileLabel}>{i.label}</Text>
        </View>
      ))}
    </Card>
  );
}

/** Düz tam sayı sayarak gelir; birimli ya da "-" değer olduğu gibi yazılır. */
function Deger({ v }: { v: string }) {
  const m = /^(\d+)(\D*)$/.exec(v);
  return m ? (
    <Sayi deger={Number(m[1])} bicim={(n) => `${Math.round(n)}${m[2]}`} style={styles.tileValue} />
  ) : (
    <Text style={styles.tileValue}>{v}</Text>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.listGreen, marginTop: 8 },
  text: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: colors.textMuted,
    lineHeight: 21,
  },
  tiles: { flexDirection: 'row', paddingHorizontal: 0 },
  tile: { flex: 1, paddingHorizontal: 10, alignItems: 'center', gap: 2 },
  ayrac: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: '#C9DAD8' },
  tileValue: {
    fontFamily: fontFamily.extrabold,
    fontSize: 24,
    letterSpacing: -0.6,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  tileLabel: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
