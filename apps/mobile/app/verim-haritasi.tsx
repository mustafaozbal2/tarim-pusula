import { hedefRef } from '../src/tanitim/hedef';
import { useRouter } from 'expo-router';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Card, colors, fontFamily, fontSize, homeColors, radius } from '@tarim/ui';
import { IMAGE_FILES } from '../src/assets';
import { Bolum, IkonKart, KartIzgara } from '../src/components/Gorsel';
import { Icon } from '../src/components/Icon';
import { Screen } from '../src/components/Screen';
import { tr } from '../src/i18n/tr';
import { perDecare, WHEAT_YIELD } from '../src/yield/regions';

const t = tr.yieldMap;

/**
 * Verim Haritası (G23.11): kaynaklı verim
 * karşılaştırması (TÜİK 2022) ve AFAE örnek bahçe sonucu. Çiftçiye öneri değil bilgi verir; il bazında
 * verim rakamı uydurulmaz (TÜİK il verisi bağlanınca gelir). Drone/ölçüm verisi gelince harita da eklenir.
 */
export default function YieldMapScreen() {
  const router = useRouter();
  const max = Math.max(...WHEAT_YIELD.rows.map((r) => r.kgPerHa));

  return (
    <Screen title={t.title}>
      <Bolum title={t.wheatTitle}>
        <Card style={styles.chart} ref={hedefRef('verim.bugday')} testID="verim-bugday">
          {WHEAT_YIELD.rows.map((r) => (
            <View key={r.label} style={styles.barRow}>
              <Text style={styles.barLabel}>{r.label}</Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.bar,
                    { width: `${(r.kgPerHa / max) * 100}%` },
                    r.label === 'Türkiye' && styles.barTr,
                  ]}
                />
              </View>
              <Text style={styles.barValue}>
                {Math.round(perDecare(r.kgPerHa)).toLocaleString('tr-TR')} kg/da
              </Text>
            </View>
          ))}
          <Text style={styles.muted}>{t.wheatNote}</Text>
          <Text style={styles.source}>
            {tr.common.source}: {WHEAT_YIELD.source}
          </Text>
        </Card>
      </Bolum>

      <Bolum title={t.afaeTitle}>
        <Card style={styles.afae}>
          <Image
            source={IMAGE_FILES['genis_fistik.jpg'] as number}
            style={styles.afaeImage}
            resizeMode="cover"
          />
          <View style={styles.afaeRow}>
            <Icon name="arrowUp" size={26} color={homeColors.tabSelected} />
            <Text style={styles.afaeBig}>{t.afaeBig}</Text>
          </View>
          <Text style={styles.body}>{t.afaeText}</Text>
          <Text style={styles.source}>
            {tr.common.source}: {t.afaeSource}
          </Text>
        </Card>
      </Bolum>

      <Bolum title={t.more}>
        <KartIzgara>
          <IkonKart
            image="ikon_verim_haritasi.png"
            title={tr.ndvi.open}
            hint={t.ndviHint}
            onPress={() => router.push('/ndvi')}
          />
          <IkonKart
            image="ikon_cihaz.png"
            title={t.addDevice}
            hint={t.deviceHint}
            onPress={() => router.push('/cihaz-ekle')}
          />
        </KartIzgara>
        <Text style={styles.muted} testID="verim-bekleniyor">
          {t.waiting}
        </Text>
      </Bolum>
    </Screen>
  );
}

const styles = StyleSheet.create({
  muted: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.textMuted },
  body: { fontFamily: fontFamily.semibold, fontSize: fontSize.body, color: colors.forest },
  source: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.textMuted },
  chart: { gap: 10 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 92, fontFamily: fontFamily.bold, fontSize: 13, color: colors.forest },
  barTrack: { flex: 1, height: 14, borderRadius: 7, backgroundColor: colors.card },
  bar: { height: 14, borderRadius: 7, backgroundColor: homeColors.band },
  barTr: { backgroundColor: '#E0702F' },
  barValue: { width: 70, fontFamily: fontFamily.bold, fontSize: 12, color: colors.forest },
  afae: { gap: 8, overflow: 'hidden' },
  afaeImage: { width: '100%', height: 150, borderRadius: radius.row },
  afaeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  afaeBig: { flex: 1, fontFamily: fontFamily.extrabold, fontSize: 18, color: colors.ink },
});
