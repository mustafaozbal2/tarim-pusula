import { hedefRef } from '../src/tanitim/hedef';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, colors, fontFamily, fontSize, homeColors } from '@tarim/ui';
import { getCksProvider, type CksStatus } from '@tarim/devices';
import { FlowHeader, FlowScreen } from '../src/components/FlowParts';
import { Bolum } from '../src/components/Gorsel';
import { Acilir } from '../src/design/Hareket';
import { tr } from '../src/i18n/tr';

const t = tr.cks;

/**
 * ÇKS bağlantısı (G20.4, G23.15: çiftçiye açıklayıcı). Sahte sağlayıcı; gerçek çağrı yok. ÇKS'nin ne
 * olduğu, bağlanınca ne kazanılacağı ve şu anki durum sade dille anlatılır.
 */
export default function IntegrationsScreen() {
  const [status, setStatus] = useState<CksStatus | null>(null);

  useEffect(() => {
    const p = getCksProvider();
    void p.status().then(setStatus);
  }, []);

  return (
    <FlowScreen>
      <FlowHeader title={t.title} />

      <Card style={styles.card} ref={hedefRef('cks.durum')} testID="cks-durum">
        <Text style={styles.name}>{t.statePending}</Text>
        <Text style={styles.muted}>{t.noCall}</Text>
      </Card>
      <Bolum title={t.gainTitle}>
        <Card style={styles.adimlar}>
          {t.gains.map((g, i) => (
            <View key={g} style={styles.step}>
              <View style={styles.no}>
                <Text style={styles.noText}>{i + 1}</Text>
              </View>
              <Text style={styles.stepText}>{g}</Text>
            </View>
          ))}
        </Card>
      </Bolum>
      <Acilir baslik={t.whatTitle}>
        <Text style={styles.muted}>{t.what}</Text>
        {status ? <Text style={styles.muted}>{status.message}</Text> : null}
        <Text style={styles.muted}>{t.why}</Text>
      </Acilir>
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 8 },
  adimlar: { gap: 14 },
  name: { fontFamily: fontFamily.extrabold, fontSize: 19, lineHeight: 26, color: colors.ink },
  body: { fontFamily: fontFamily.semibold, fontSize: fontSize.body, color: colors.forest },
  muted: { fontFamily: fontFamily.semibold, fontSize: fontSize.small, color: colors.textMuted },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  no: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: homeColors.band,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noText: { fontFamily: fontFamily.extrabold, fontSize: 14, color: homeColors.text },
  stepText: {
    flex: 1,
    fontFamily: fontFamily.semibold,
    fontSize: fontSize.body,
    color: colors.forest,
  },
});
