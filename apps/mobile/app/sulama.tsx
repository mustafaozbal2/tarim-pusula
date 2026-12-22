import { hedefRef } from '../src/tanitim/hedef';
import type { CommandDto, DeviceStatusDto } from '@tarim/schemas';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { Button, Card, colors, fontFamily, fontSize, spacing, Yayli } from '@tarim/ui';
import { ApiError, NetworkError, type DeviceDto } from '../src/api/client';
import { FlowHeader, FlowScreen, Notice } from '../src/components/FlowParts';
import { Icon } from '../src/components/Icon';
import { Acilir } from '../src/design/Hareket';
import { Su } from '../src/design/Su';
import { tr } from '../src/i18n/tr';
import {
  DEFAULT_DURATION,
  DURATIONS,
  buildTimeline,
  failText,
  newIdempotencyKey,
  phaseOf,
  remainingMinutes,
  whenText,
  type StepState,
} from '../src/irrigation/model';
import { waterNeedText } from '../src/today/model';
import { api } from '../src/session';

const t = tr.irrigation;
const POLL_MS = 2500;
const SAHNE = 440;
const HALKA = 216;
const KALIN = 12;
const R = (HALKA - KALIN) / 2;
const CEVRE = 2 * Math.PI * R;
/** Vananın en çok açık kalabileceği süre (sunucu ve cihaz da sınırlar). */
const AZAMI_DK = 30;

function errorMessage(e: unknown): string {
  if (e instanceof NetworkError) return t.netError;
  if (e instanceof ApiError) {
    if (e.status === 403) return t.noAccess;
    if (e.status === 409) return t.busy;
  }
  return t.error;
}

const stepColor: Record<StepState, string> = {
  done: colors.forest,
  active: colors.water,
  pending: colors.border,
  failed: colors.brick,
};

export default function IrrigationScreen() {
  const { deviceId } = useLocalSearchParams<{ deviceId?: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [device, setDevice] = useState<DeviceDto | null | undefined>(undefined);
  const [status, setStatus] = useState<DeviceStatusDto | null>(null);
  const [command, setCommand] = useState<CommandDto | null>(null);
  const [now, setNow] = useState(Date.now());
  const [asking, setAsking] = useState(false);
  const [minutes, setMinutes] = useState<number>(DEFAULT_DURATION);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Pusula önerisi: tarlanın bugünkü su ihtiyacı (hesap varsa). Yoksa "henüz yok" yazılır.
  const [waterText, setWaterText] = useState<string | null>(null);
  const deviceRef = useRef<DeviceDto | null>(null);

  const refresh = useCallback(async () => {
    const d = deviceRef.current;
    if (!d) return;
    try {
      const s = await api.deviceStatus(d.id);
      setStatus(s);
      setCommand(s.lastCommand);
      setNow(Date.now());
    } catch {
      // Ağ yoksa son bilinen durum kalır; yenisi gelene kadar yanlış "kapalı" gösterilmez.
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void (async () => {
        try {
          const all = await api.devices();
          const d = all.find((x) => x.id === deviceId) ?? all[0] ?? null;
          if (!alive) return;
          deviceRef.current = d;
          setDevice(d);
          await refresh();
          if (d) {
            try {
              const td = await api.today(d.fieldId);
              if (alive) setWaterText(waterNeedText(td.waterNeed));
            } catch {
              // Su hesabı alınamazsa "henüz yok" metni kalır.
            }
          }
        } catch {
          if (alive) setDevice(null);
        }
      })();
      return () => {
        alive = false;
      };
    }, [deviceId, refresh]),
  );

  useEffect(() => {
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const phase = phaseOf(status, now);
  const steps = buildTimeline(command, status, now);
  const showSteps =
    steps.length > 0 && (phase === 'waiting' || phase === 'running' || phase === 'failed');

  const send = async (action: 'open' | 'close') => {
    if (!device || busy) return;
    setBusy(true);
    setError(null);
    setAsking(false);
    try {
      const c = await api.sendCommand(device.id, {
        action,
        ...(action === 'open' ? { minutes } : {}),
        idempotencyKey: newIdempotencyKey(),
      });
      setCommand(c);
      await refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (device === null) {
    return (
      <FlowScreen>
        <FlowHeader title={t.pageTitle} />
        <Card style={styles.empty} ref={hedefRef('sulama.yok')} testID="sulama-cihaz-yok">
          <View style={styles.emptyIcon}>
            <Icon name="drop" size={34} color={colors.water} />
          </View>
          <Text style={styles.big}>{t.noDevice}</Text>
          <Text style={styles.muted}>{t.noDeviceHint}</Text>
          <Button
            label={t.addDevice}
            testID="sulama-cihaz-ekle"
            onPress={() => router.push('/cihaz-ekle')}
          />
        </Card>
      </FlowScreen>
    );
  }

  const running = phase === 'running';
  const stoppable = running || phase === 'waiting';
  const title = running ? t.running : phase === 'unknown' ? t.unknown : t.closed;
  const kalan = running ? remainingMinutes(status!, now) : 0;
  const sub = running
    ? t.remaining.replace('{{min}}', String(kalan))
    : phase === 'unknown'
      ? t.unknownHint
      : status?.lastRun
        ? t.lastRun
            .replace('{{when}}', whenText(status.lastRun.at, now))
            .replace('{{min}}', String(status.lastRun.minutes))
        : t.noRun;
  const sahneBoyu = SAHNE + insets.top;

  return (
    <>
      <FlowScreen
        kahraman={{
          yukseklik: sahneBoyu,
          zemin: (
            <View style={[styles.zemin, { height: sahneBoyu }]}>
              <Su
                w={Math.min(width, 430)}
                h={sahneBoyu}
                oran={running ? 0.66 : phase === 'waiting' ? 0.4 : 0.2}
                hizli={running}
              />
            </View>
          ),
          on: (
            <View ref={hedefRef('sulama.durum')} style={styles.sahne} testID="vana-durum">
              <View style={styles.cihaz}>
                <View
                  style={[
                    styles.cihazNokta,
                    { backgroundColor: status?.online ? '#5FD394' : '#F2C14E' },
                  ]}
                />
                <Text style={styles.cihazYazi} numberOfLines={1}>
                  {device?.name ?? ''} · {status?.online ? t.online : t.offline}
                </Text>
              </View>
              <View style={styles.halka}>
                <Svg width={HALKA} height={HALKA} style={StyleSheet.absoluteFill}>
                  <Circle
                    cx={HALKA / 2}
                    cy={HALKA / 2}
                    r={R}
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth={KALIN}
                    fill="rgba(6,38,48,0.35)"
                  />
                  {running ? (
                    <Circle
                      cx={HALKA / 2}
                      cy={HALKA / 2}
                      r={R}
                      stroke="#FFFFFF"
                      strokeWidth={KALIN}
                      strokeLinecap="round"
                      strokeDasharray={`${CEVRE * Math.min(1, kalan / AZAMI_DK)} ${CEVRE}`}
                      transform={`rotate(-90 ${HALKA / 2} ${HALKA / 2})`}
                      fill="none"
                    />
                  ) : null}
                </Svg>
                {running ? (
                  <Text style={styles.dakika}>
                    {kalan}
                    <Text style={styles.dk}> dk</Text>
                  </Text>
                ) : (
                  <Icon name="drop" size={54} color="#FFFFFF" />
                )}
                <Text style={styles.heroTitle}>{title}</Text>
              </View>
              <Text style={styles.heroSub}>{sub}</Text>
            </View>
          ),
        }}
        footer={
          stoppable ? (
            <Button
              label={t.stop}
              variant="danger"
              style={styles.anaDugme}
              onPress={() => void send('close')}
            />
          ) : (
            <Button
              ref={hedefRef('sulama.baslat')}
              label={t.start}
              variant="water"
              style={styles.anaDugme}
              onPress={() => {
                setError(null);
                setAsking(true);
              }}
            />
          )
        }
      >
        <FlowHeader title={t.pageTitle} />
        {phase === 'failed' ? <Notice tone="warn">{failText(command)}</Notice> : null}
        {error ? <Notice tone="warn">{error}</Notice> : null}

        {showSteps ? (
          <Card style={{ gap: 14 }}>
            {steps.map((s) => (
              <View key={s.key} style={styles.stepRow} testID={`adim-${s.key}`}>
                <View style={[styles.dot, { backgroundColor: stepColor[s.state] }]}>
                  {s.state === 'done' ? <Icon name="check" size={14} color="#FFFFFF" /> : null}
                </View>
                <Text style={styles.step}>
                  {s.label}
                  {s.state === 'active' ? ' …' : ''}
                </Text>
              </View>
            ))}
          </Card>
        ) : (
          <Card style={styles.ihtiyac}>
            <Text style={styles.ihtiyacAd}>Bugünkü su ihtiyacı</Text>
            <Text
              style={waterText ? styles.ihtiyacDeger : styles.muted}
              ref={hedefRef('sulama.oneri')}
              testID="sulama-oneri"
            >
              {waterText ?? 'Bu ürün için hesap hazır değil'}
            </Text>
          </Card>
        )}

        <View ref={hedefRef('sulama.kayit')}>
          <Acilir baslik="Güvenlik ve kayıt">
            <Text style={styles.muted}>{t.audit}</Text>
          </Acilir>
        </View>
      </FlowScreen>

      <Modal
        visible={asking}
        transparent
        animationType="slide"
        onRequestClose={() => setAsking(false)}
      >
        <View style={styles.scrim}>
          <View style={styles.sheet}>
            <View style={styles.tutamac} />
            <Text style={styles.big}>{t.askTitle}</Text>
            <View style={styles.durations}>
              {DURATIONS.map((m) => (
                <Yayli
                  key={m}
                  olcek={0.94}
                  accessibilityRole="button"
                  accessibilityState={{ selected: minutes === m }}
                  accessibilityLabel={t.minutes.replace('{{min}}', String(m))}
                  onPress={() => setMinutes(m)}
                  style={[styles.duration, minutes === m && styles.durationOn]}
                  testID={`sure-${m}`}
                >
                  <Text style={[styles.durationText, minutes === m && { color: '#FFFFFF' }]}>
                    {m}
                  </Text>
                  <Text style={[styles.durationAlt, minutes === m && { color: '#DCEBF3' }]}>
                    dk
                  </Text>
                </Yayli>
              ))}
            </View>
            <Text style={styles.muted}>{t.askBody.replace('{{name}}', device?.name ?? '')}</Text>
            <View style={styles.sheetButtons}>
              <Button
                label={t.cancel}
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => setAsking(false)}
              />
              <Button
                label={t.confirm}
                variant="water"
                style={{ flex: 1 }}
                onPress={() => void send('open')}
              />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  big: {
    fontFamily: fontFamily.extrabold,
    fontSize: 22,
    letterSpacing: -0.4,
    color: colors.ink,
  },
  empty: { gap: 14, alignItems: 'stretch' },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 21,
    backgroundColor: colors.waterSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  muted: { fontFamily: fontFamily.semibold, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  zemin: { backgroundColor: '#0D3E4C' },
  sahne: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 50, gap: 14 },
  cihaz: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
    maxWidth: '88%',
    backgroundColor: 'rgba(4,30,38,0.45)',
  },
  cihazNokta: { width: 9, height: 9, borderRadius: 5 },
  cihazYazi: { flexShrink: 1, fontFamily: fontFamily.bold, fontSize: 14, color: '#FFFFFF' },
  halka: { width: HALKA, height: HALKA, alignItems: 'center', justifyContent: 'center', gap: 4 },
  dakika: {
    fontFamily: fontFamily.extrabold,
    fontSize: 64,
    lineHeight: 72,
    letterSpacing: -3,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  dk: { fontSize: 22, letterSpacing: 0 },
  heroTitle: { fontFamily: fontFamily.extrabold, fontSize: 21, color: '#FFFFFF' },
  heroSub: {
    fontFamily: fontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
    textAlign: 'center',
    textShadowColor: 'rgba(5,25,30,0.5)',
    textShadowRadius: 8,
  },
  anaDugme: { minHeight: 58, borderRadius: 20 },
  ihtiyac: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, minHeight: 64 },
  ihtiyacAd: { flex: 1, fontFamily: fontFamily.bold, fontSize: fontSize.row, color: colors.ink },
  ihtiyacDeger: { fontFamily: fontFamily.extrabold, fontSize: 18, color: colors.water },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  dot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  step: { fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.ink, flex: 1 },
  scrim: { flex: 1, backgroundColor: 'rgba(6,30,36,0.55)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 22,
    paddingBottom: 30,
    gap: 16,
  },
  tutamac: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#CFDEDC',
  },
  durations: { flexDirection: 'row', gap: 10 },
  duration: {
    flex: 1,
    minHeight: 96,
    borderRadius: 22,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationOn: { backgroundColor: colors.water },
  durationText: { fontFamily: fontFamily.extrabold, fontSize: 32, color: colors.ink },
  durationAlt: { fontFamily: fontFamily.bold, fontSize: 14, color: colors.textMuted },
  sheetButtons: { flexDirection: 'row', gap: 10 },
});
