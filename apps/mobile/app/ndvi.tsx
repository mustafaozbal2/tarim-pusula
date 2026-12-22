import { hedefRef } from '../src/tanitim/hedef';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Badge, Button, Card, colors, fontFamily } from '@tarim/ui';
import { BilgiKarti } from '../src/components/BilgiKarti';
import { TarlaSecici } from '../src/components/TarlaSecici';
import { UYDU_ATIF, UyduKare } from '../src/components/UyduKare';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { FlowHeader, FlowScreen, Notice } from '../src/components/FlowParts';
import { tr } from '../src/i18n/tr';
import { loadNdvi, type NdviResult } from '../src/ndvi/load';
import {
  bars,
  latestPoint,
  skippedText,
  sourceLine,
  trendText,
  type Series,
} from '../src/ndvi/model';
import { kv } from '../src/offline/kvStore';
import { api } from '../src/session';
import { ndviLevel } from '../src/ndvi/level';

const t = tr.ndvi;

const CHART_HEIGHT = 150;
/** Ölçüm yokken uydu görüntüsü sayfanın asıl içeriğidir: daha büyük durur. */
const SAHNE = { olcumlu: 330, olcumsuz: 440 };

/** Sade çubuk grafik: yükseklik doğrudan değerdir (0-1); her çubuğun altında sayı yazar. */
function Chart({ s }: { s: Series }) {
  const list = bars(s);
  return (
    <View accessibilityLabel={t.chartLabel} ref={hedefRef('ndvi.grafik')} testID="ndvi-grafik">
      <View style={styles.chart}>
        {list.map((b, i) => (
          <View
            key={i}
            testID="ndvi-cubuk"
            accessibilityLabel={`${b.label}: ${b.value}`}
            style={[
              styles.bar,
              {
                height: Math.max(4, b.height * CHART_HEIGHT),
                backgroundColor: ndviLevel(b.height).color,
              },
              i === list.length - 1 && styles.barSon,
            ]}
          />
        ))}
      </View>
      <View style={styles.axis}>
        <Text style={styles.small}>{list[0]?.label}</Text>
        <Text style={styles.small}>{list[list.length - 1]?.label}</Text>
      </View>
    </View>
  );
}

export default function NdviScreen() {
  const { fieldId } = useLocalSearchParams<{ fieldId?: string }>();
  const [res, setRes] = useState<NdviResult | null | undefined>(undefined);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const load = useCallback(
    async (pick?: string) => {
      try {
        setRes(await loadNdvi(api, kv, pick ?? fieldId));
        setState('ready');
      } catch {
        setState('error');
      }
    },
    [fieldId],
  );
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const header = <FlowHeader title={t.title} />;
  if (state !== 'ready' || res === undefined) {
    return (
      <FlowScreen>
        {header}
        {state === 'error' ? <YuklemeHatasi onRetry={() => void load()} /> : <Iskelet />}
      </FlowScreen>
    );
  }
  if (res === null) {
    return (
      <FlowScreen>
        {header}
        <Button label="Arazi ekle" onPress={() => router.push('/tarla-ekle')} />
      </FlowScreen>
    );
  }

  const { data, field } = res;
  const s = data.kind === 'series' ? data : null;
  const src = s ? sourceLine(s) : null;
  const trend = s ? trendText(s) : null;
  const latest = s ? latestPoint(s) : null;
  const lastMean = s?.points[s.points.length - 1]?.mean;
  const level = typeof lastMean === 'number' ? ndviLevel(lastMean) : null;
  const goster = s && src && trend;
  const sahneBoyu = insets.top + (goster ? SAHNE.olcumlu : SAHNE.olcumsuz);
  return (
    <FlowScreen
      kahraman={{
        yukseklik: sahneBoyu,
        zemin: <UyduKare lat={field.lat} lon={field.lon} h={sahneBoyu} />,
        on: (
          <View style={styles.sahne}>
            <Text
              style={styles.tarla}
              numberOfLines={1}
              ref={hedefRef('ndvi.tarla')}
              testID="ndvi-tarla"
            >
              {field.name}
            </Text>
            {goster && level ? (
              <View style={styles.duzey} ref={hedefRef('ndvi.duzey')} testID="ndvi-duzey">
                <View style={[styles.duzeyNokta, { backgroundColor: level.color }]} />
                <Text style={styles.duzeyYazi}>{level.text}</Text>
              </View>
            ) : null}
          </View>
        ),
      }}
    >
      {header}
      <TarlaSecici tarlalar={res.fields} secili={field.id} sec={(id) => void load(id)} />
      {res.offline ? <Notice tone="warn">{t.offline}</Notice> : null}
      {s?.stale ? <Notice tone="warn">{t.stale}</Notice> : null}

      {data.kind === 'none' ? (
        <Card style={styles.card}>
          <Text style={styles.baslik} testID="ndvi-yok">
            {data.reason === 'sinir-yok' ? t.noBoundary : t.noData}
          </Text>
          {data.reason === 'sinir-yok' ? (
            <Text style={styles.small}>{t.noBoundaryHint}</Text>
          ) : null}
        </Card>
      ) : null}

      {goster ? (
        <>
          <Card style={styles.card}>
            {trend.title ? (
              <Text style={[styles.baslik, styles.dusus]} testID="ndvi-dusus">
                {trend.title}
              </Text>
            ) : null}
            <Text style={trend.title ? styles.small : styles.baslik}>{trend.body}</Text>
            <Chart s={s} />
            {latest ? (
              <Text style={styles.small} ref={hedefRef('ndvi.son')} testID="ndvi-son">
                {t.latest}: {latest.date} · {latest.value}
              </Text>
            ) : null}
            {/* Düşüş kuralı onaylı değil: yalnız bilgi etiketi, uyarı/komut üretmez. */}
            <Badge label={t.infoOnly} />
          </Card>
          {s.sample ? (
            <Notice tone="warn">
              <Text testID="ndvi-ornek">{t.sampleBadge}</Text>
            </Notice>
          ) : null}
        </>
      ) : null}
      <BilgiKarti
        title={t.howTitle}
        lines={[
          ...t.how,
          ...(s && skippedText(s) ? [skippedText(s)!] : []),
          ...(src ? [`${t.source}: ${src}`] : []),
          t.whyBody,
          UYDU_ATIF,
        ]}
        ref={hedefRef('ndvi.nasil')}
        testID="ndvi-nasil"
      />
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  sahne: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 20, paddingBottom: 46, gap: 8 },
  tarla: {
    fontFamily: fontFamily.extrabold,
    fontSize: 27,
    letterSpacing: -0.6,
    color: '#FFFFFF',
  },
  duzey: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  duzeyNokta: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
  },
  duzeyYazi: { fontFamily: fontFamily.bold, fontSize: 18, color: '#FFFFFF' },
  small: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  baslik: {
    fontFamily: fontFamily.extrabold,
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  dusus: { color: colors.amberText },
  card: { gap: 12 },
  chart: { height: CHART_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 5 },
  bar: { flex: 1, borderRadius: 6, opacity: 0.6 },
  barSon: { opacity: 1 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
});
