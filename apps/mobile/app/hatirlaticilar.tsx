import { hedefRef } from '../src/tanitim/hedef';
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, colors, fontFamily } from '@tarim/ui';
import type { ReminderPrefs } from '@tarim/agro-core';
import { FlowHeader, FlowScreen, Notice } from '../src/components/FlowParts';
import { Anahtar } from '../src/components/Anahtar';
import { Sayac } from '../src/components/Sayac';
import { AcilirGovde } from '../src/design/Hareket';
import { tr } from '../src/i18n/tr';
import { kv } from '../src/offline/kvStore';
import {
  checkReminders,
  loadReminderPrefs,
  reasonText,
  saveReminderPrefs,
  type CheckResult,
} from '../src/reminders/run';
import { notifyNow } from '../src/reminders/notify';
import { api } from '../src/session';

const t = tr.reminders;
const saat = (h: number) => `${String(h).padStart(2, '0')}:00`;
/** Elle ayara geçince ilk eşik (yüzde). */
const ILK_ESIK = 20;

export default function RemindersScreen() {
  const [prefs, setPrefs] = useState<ReminderPrefs | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void loadReminderPrefs(kv).then(setPrefs);
    }, []),
  );

  if (!prefs) return null;
  /** Her değişiklik hemen saklanır; ayrı "Kaydet" yoktur. */
  const set = (p: Partial<ReminderPrefs>) => {
    const yeni = { ...prefs, ...p };
    setPrefs(yeni);
    void saveReminderPrefs(kv, yeni);
  };
  const esik = prefs.moistureThreshold === null ? null : Math.round(prefs.moistureThreshold * 100);
  const esikKoy = (n: number | null) =>
    set({ moistureThreshold: n === null || n < 1 ? null : Math.min(99, n) / 100 });
  const sessiz = (k: 'startHour' | 'endHour', d: number) =>
    set({ quiet: { ...prefs.quiet, [k]: (prefs.quiet[k] + d + 24) % 24 } });

  const check = async () => {
    setBusy(true);
    try {
      setResult(await checkReminders(api, kv, new Date(), notifyNow));
    } finally {
      setBusy(false);
    }
  };

  const noDevice = result?.data ? !result.data.hasSensor : false;
  const decisions = result?.data ? [result.data.moisture, result.data.daily] : [];

  return (
    <FlowScreen>
      <FlowHeader title={t.title} />

      <Card>
        <View style={styles.row}>
          <Text style={styles.name}>{t.moistureTitle}</Text>
          <Anahtar
            ad={t.moistureOn}
            acik={prefs.moistureEnabled}
            degistir={(v) => set({ moistureEnabled: v })}
          />
        </View>
        {noDevice ? <Text style={styles.muted}>{t.noDevice}</Text> : null}
        <AcilirGovde acik={prefs.moistureEnabled}>
          <View ref={hedefRef('hat.esik')}>
            <Sayac
              ad="Sınır"
              testID="hat-esik"
              deger={esik === null ? 'Otomatik' : `%${esik}`}
              azalt={() => esikKoy(esik === null ? null : esik - 1)}
              artir={() => esikKoy(esik === null ? ILK_ESIK : esik + 1)}
            />
          </View>
        </AcilirGovde>
      </Card>

      <Card>
        <View style={styles.row}>
          <Text style={styles.name}>{t.dailyTitle}</Text>
          <Anahtar
            ad={t.dailyOn}
            acik={prefs.dailyEnabled}
            degistir={(v) => set({ dailyEnabled: v })}
          />
        </View>
        <AcilirGovde acik={prefs.dailyEnabled}>
          <View ref={hedefRef('hat.saat')}>
            <Sayac
              ad="Saat"
              testID="hat-saat"
              deger={saat(prefs.dailyHour)}
              azalt={() => set({ dailyHour: (prefs.dailyHour + 23) % 24 })}
              artir={() => set({ dailyHour: (prefs.dailyHour + 1) % 24 })}
            />
          </View>
        </AcilirGovde>
      </Card>

      <Card ref={hedefRef('hat.sessiz')}>
        <Text style={styles.name}>{t.quietTitle}</Text>
        <Sayac
          ad={t.quietFrom}
          deger={saat(prefs.quiet.startHour)}
          azalt={() => sessiz('startHour', -1)}
          artir={() => sessiz('startHour', 1)}
        />
        <Sayac
          ad={t.quietTo}
          deger={saat(prefs.quiet.endHour)}
          azalt={() => sessiz('endHour', -1)}
          artir={() => sessiz('endHour', 1)}
        />
      </Card>

      <Button
        label={busy ? t.checking : t.check}
        variant="secondary"
        ref={hedefRef('hat.kontrol')}
        testID="hat-kontrol"
        onPress={() => void check()}
      />
      {result?.error ? <Notice tone="warn">{t.offline}</Notice> : null}
      {result && !result.fieldId ? <Notice tone="warn">{t.noField}</Notice> : null}
      {result?.sent.map((s) => (
        <Card key={s.type} style={styles.card}>
          <Text style={styles.name}>{s.title}</Text>
          <Text style={styles.muted}>{s.body}</Text>
        </Card>
      ))}
      {result?.data && result.sent.length === 0 ? <Text style={styles.muted}>{t.none}</Text> : null}
      {decisions.map((d, i) =>
        d.kind === 'none' ? (
          <Text key={i} style={styles.muted}>
            {reasonText(d.reason)}
          </Text>
        ) : null,
      )}
      {result?.held.map((h) => (
        <Text key={h.type} style={styles.muted}>
          {reasonText(h.reason)}
        </Text>
      ))}
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  name: { flex: 1, fontFamily: fontFamily.extrabold, fontSize: 17, color: colors.ink },
  muted: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 20, color: colors.textMuted },
});
