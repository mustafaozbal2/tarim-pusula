import { hedefRef } from '../../src/tanitim/hedef';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState, type ComponentRef, type Ref } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import {
  Button,
  Card,
  colors,
  Durum,
  elevation,
  fontFamily,
  fontSize,
  Rozet,
  SekmeAnahtari,
  Yayli,
} from '@tarim/ui';
import { Icon, type IconName } from '../../src/components/Icon';
import { UYDU_ATIF, UyduKare } from '../../src/components/UyduKare';
import { SELECTED } from '../../src/today/load';
import type { DeviceDto, FieldDto } from '../../src/api/client';
import FieldMap from '../../src/components/FieldMap';
import { BilgiKarti, OzetKarolari } from '../../src/components/BilgiKarti';
import { Notice } from '../../src/components/FlowParts';
import { PendingProposals } from '../../src/components/Proposals';
import { Screen } from '../../src/components/Screen';
import { Iskelet, YuklemeHatasi } from '../../src/components/Yukleme';
import { withDeadline } from '../../src/load/deadline';
import { resetDraft } from '../../src/flow/store';
import { tr } from '../../src/i18n/tr';
import { kv } from '../../src/offline/kvStore';
import type { QueueItem } from '../../src/offline/queue';
import { api, queue } from '../../src/session';

const t = tr.fields;
const tf = tr.fieldsScreen;
type View2 = 'liste' | 'harita';
const CACHE_KEY = 'cache.fields.v1';

interface Cache {
  at: string;
  fields: FieldDto[];
}

export default function FieldsScreen() {
  const router = useRouter();
  const { bilgi } = useLocalSearchParams<{ bilgi?: string }>();
  const [cache, setCache] = useState<Cache | null>(null);
  const [offline, setOffline] = useState(false);
  /** İlk yükleme bitti mi (veri, önbellek ya da hata). Bitmeden boş durum gösterilmez. */
  const [settled, setSettled] = useState(false);
  const [waiting, setWaiting] = useState<QueueItem[]>([]);
  const [devices, setDevices] = useState<DeviceDto[]>([]);
  const [view, setView] = useState<View2>('liste');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cropNames, setCropNames] = useState<Record<string, string>>({});
  useEffect(() => {
    api.crops().then(
      (list) => setCropNames(Object.fromEntries(list.map((c) => [c.id, c.nameTr]))),
      () => undefined,
    );
  }, []);

  const load = useCallback(async () => {
    setWaiting(await queue.pending());
    const raw = await kv.get(CACHE_KEY);
    if (raw) setCache(JSON.parse(raw) as Cache);
    try {
      // En geç 10 sn: ağ yavaşsa son liste ve "son güncelleme" saati görünür.
      const fields = await withDeadline(
        (async () => {
          await queue.flush();
          setWaiting(await queue.pending());
          return api.fields();
        })(),
      );
      const fresh = { at: new Date().toISOString(), fields };
      await kv.set(CACHE_KEY, JSON.stringify(fresh));
      setCache(fresh);
      setOffline(false);
      setDevices(await api.devices().catch(() => []));
    } catch {
      setOffline(true); // son kaydedilen liste kalır, "son güncelleme" saati görünür
    } finally {
      setSettled(true);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Arka planda gönderim bitince liste kendiliğinden yenilenir.
  useEffect(() => queue.subscribe(() => void load()), [load]);

  // Seçim uygulamanın her yerinde geçerlidir: ana sayfa, hava ve takvim bu tarlayı gösterir.
  useEffect(() => {
    void kv.get(SELECTED).then((id) => id && setSelectedId(id));
  }, []);
  const sec = (id: string) => {
    setSelectedId(id);
    void kv.set(SELECTED, id);
  };

  const empty = (cache?.fields.length ?? 0) === 0 && waiting.length === 0;
  const fieldsShown = (cache?.fields ?? []).filter((f) =>
    `${f.name} ${f.village ?? ''} ${f.district ?? ''} ${f.province ?? ''}`
      .toLocaleLowerCase('tr-TR')
      .includes(query.trim().toLocaleLowerCase('tr-TR')),
  );
  // Büyüklüğü girilmiş tarla yoksa "0" değil "-" (bilinmiyor; 0 dekar yanıltıcı).
  const withArea = (cache?.fields ?? []).filter((f) => (f.areaDecare ?? 0) > 0);
  const totalArea =
    withArea.length === 0
      ? '-'
      : withArea
          .reduce((sum, f) => sum + (f.areaDecare ?? 0), 0)
          .toLocaleString('tr-TR', { maximumFractionDigits: 1 });
  const selected = cache?.fields.find((f) => f.id === selectedId) ?? cache?.fields[0] ?? null;
  const center =
    selected && selected.lat !== null && selected.lon !== null
      ? { lat: selected.lat, lon: selected.lon }
      : { lat: 38.5, lon: 35.5 };
  const hasPoint = selected !== null && selected.lat !== null;

  return (
    <Screen title={t.title}>
      {bilgi ? <Notice>{bilgi}</Notice> : null}
      <PendingProposals onChanged={() => void load()} />
      <OzetKarolari
        ref={hedefRef('tarla.ozet')}
        items={[
          { label: tf.statFields, value: String(cache?.fields.length ?? 0) },
          { label: tf.statArea, value: totalArea },
          { label: tf.statDevices, value: String(devices.length) },
        ]}
      />
      <SekmeAnahtari<View2>
        ref={hedefRef('tarla.gorunum')}
        testID="tarla-gorunum"
        value={view}
        onChange={setView}
        options={[
          { key: 'liste', label: tf.list },
          { key: 'harita', label: tf.map },
        ]}
      />
      {view === 'harita' ? (
        <Card style={styles.mapCard} testID="tarla-harita">
          {hasPoint ? (
            <View style={styles.map}>
              <FieldMap center={center} zoom={11} marker={center} onPick={() => undefined} />
            </View>
          ) : (
            <Durum kind="bos" text={tf.mapHint} />
          )}
        </Card>
      ) : null}
      {(cache?.fields.length ?? 0) > 3 || query ? (
        <TextInput
          ref={hedefRef('tarla.ara')}
          accessibilityLabel={tf.search}
          placeholder={tf.search}
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          style={styles.search}
        />
      ) : null}
      {waiting.map((w) => (
        <Card key={w.id} style={styles.card}>
          <Text style={styles.bekleyen}>
            {w.kind === 'field-update'
              ? (w.patch.name ?? cache?.fields.find((f) => f.id === w.fieldId)?.name ?? '')
              : w.payload.name}
          </Text>
          <Rozet label={t.waiting} />
        </Card>
      ))}
      {fieldsShown.map((f) => {
        const secili = selected?.id === f.id;
        const vanalar = devices.filter((d) => d.fieldId === f.id);
        const git = (yol: '/ndvi' | '/takvim' | '/arazi-duzenle') =>
          router.push({ pathname: yol, params: { fieldId: f.id } });
        return (
          <View
            key={f.id}
            ref={f.id === fieldsShown[0]?.id ? hedefRef('tarla.kart') : undefined}
            style={styles.kart}
          >
            <Yayli
              olcek={0.98}
              accessibilityRole="button"
              accessibilityState={{ selected: secili }}
              accessibilityLabel={`${tf.selected}: ${f.name}`}
              onPress={() => sec(f.id)}
              style={styles.resim}
            >
              <UyduKare lat={f.lat} lon={f.lon} h={156}>
                {secili ? (
                  <Animated.View entering={ZoomIn.springify()} style={styles.tik}>
                    <Icon name="check" size={16} color="#FFFFFF" />
                  </Animated.View>
                ) : null}
                <View style={styles.yazi}>
                  <Text style={styles.name} testID="tarla-karti" numberOfLines={1}>
                    {f.name}
                  </Text>
                  <Text style={styles.detail} numberOfLines={1}>
                    {[
                      cropNames[f.cropId ?? ''] ??
                        tr.commonCrops.find((c) => c.id === f.cropId)?.name ??
                        tr.ndvi.notSet,
                      f.areaDecare
                        ? `${f.areaDecare.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} ${t.area}`
                        : null,
                      f.village ?? f.district ?? f.province,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
              </UyduKare>
            </Yayli>
            <View style={styles.actions}>
              <Eylem icon="leaf" ad="Yeşillik" onPress={() => git('/ndvi')} />
              <Eylem
                icon="calendar"
                ad="Takvim"
                okunan="Tarla takvimi"
                onPress={() => git('/takvim')}
              />
              {vanalar.map((d) => (
                <Eylem
                  key={d.id}
                  icon="drop"
                  ad="Sula"
                  okunan={`${tr.irrigation.openValve}: ${d.name}`}
                  onPress={() => router.push({ pathname: '/sulama', params: { deviceId: d.id } })}
                />
              ))}
              <Eylem
                icon="settings"
                ad="Düzenle"
                ref={hedefRef('tarla.guncelle')}
                testID="tarla-guncelle"
                onPress={() => git('/arazi-duzenle')}
              />
            </View>
          </View>
        );
      })}
      {!empty && fieldsShown.length === 0 && query ? <Durum kind="bos" text={tf.noMatch} /> : null}
      {!settled && !cache ? <Iskelet rows={2} /> : null}
      {empty && settled && !(offline && !cache) ? (
        <Durum kind="bos" text={`${t.empty} ${t.emptyHint}`} />
      ) : null}
      {offline && !cache ? <YuklemeHatasi onRetry={() => void load()} /> : null}
      {offline ? <Notice tone="warn">{t.offlineNote}</Notice> : null}
      <Button
        ref={hedefRef('tarla.ekle')}
        label={t.add}
        onPress={() => {
          resetDraft();
          router.push('/tarla-ekle');
        }}
      />
      {fieldsShown.length > 0 ? <Text style={styles.atif}>{UYDU_ATIF}</Text> : null}
      <BilgiKarti
        title={tf.howTitle}
        lines={[...tf.how]}
        ref={hedefRef('tarla.nasil')}
        testID="arazi-nasil"
      />
    </Screen>
  );
}

/** Kartın altındaki küçük eylem: ikon + tek kelime. */
function Eylem({
  icon,
  ad,
  okunan,
  onPress,
  testID,
  ref,
}: {
  icon: IconName;
  ad: string;
  okunan?: string;
  onPress: () => void;
  testID?: string;
  ref?: Ref<ComponentRef<typeof View>>;
}) {
  return (
    <Yayli
      ref={ref}
      olcek={0.9}
      accessibilityRole="button"
      accessibilityLabel={okunan ?? ad}
      testID={testID}
      onPress={onPress}
      style={styles.eylem}
    >
      <Icon name={icon} size={21} color={colors.forest} />
      <Text style={styles.eylemAd}>{ad}</Text>
    </Yayli>
  );
}

const styles = StyleSheet.create({
  card: { gap: 8 },
  kart: { backgroundColor: colors.surface, borderRadius: 26, padding: 6, ...elevation.card },
  resim: { borderRadius: 20, overflow: 'hidden' },
  tik: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#17A35E',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  yazi: { flex: 1, justifyContent: 'flex-end', padding: 14, gap: 1 },
  name: {
    fontFamily: fontFamily.extrabold,
    fontSize: 21,
    letterSpacing: -0.4,
    color: '#FFFFFF',
  },
  bekleyen: { fontFamily: fontFamily.extrabold, fontSize: fontSize.row, color: colors.ink },
  detail: { fontFamily: fontFamily.semibold, fontSize: 14, color: 'rgba(255,255,255,0.92)' },
  actions: { flexDirection: 'row', paddingTop: 4 },
  eylem: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 3 },
  eylemAd: { fontFamily: fontFamily.bold, fontSize: 12, color: colors.ink },
  mapCard: { padding: 6 },
  map: { height: 340, borderRadius: 18, overflow: 'hidden' },
  atif: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.textMuted },
  search: {
    minHeight: 48,
    borderRadius: 16,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.body,
    color: colors.ink,
  },
});
