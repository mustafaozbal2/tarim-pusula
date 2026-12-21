import { hedefRef } from '../src/tanitim/hedef';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, colors, fontFamily, fontSize, spacing } from '@tarim/ui';
import type { CalendarEventDto } from '../src/api/client';
import { eventSource, groupEvents, rangeText } from '../src/calendar/model';
import { exportableEvents, type PhoneCalendarResult } from '../src/calendar/export';
import { MonthView } from '../src/calendar/MonthView';
import { addEventsToPhoneCalendar, shareIcs } from '../src/calendar/phone';
import { loadCalendar, onbellekTakvim, type CalendarResult } from '../src/calendar/load';
import { FlowHeader, FlowScreen, Notice } from '../src/components/FlowParts';
import { BosDurum } from '../src/components/BosDurum';
import { SayfaGorseli } from '../src/components/Gorsel';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { withDeadline } from '../src/load/deadline';
import { tr } from '../src/i18n/tr';
import { kv } from '../src/offline/kvStore';
import { api } from '../src/session';
import { nextFieldId } from '../src/today/load';
import { notEkle, notlariOku, notSil, type Not } from '../src/notlar/notlar';

const t = tr.calendar;

/** Tek iş kartı: ne, ne zaman, kaynak; onaysızsa rozet ve "Neden?" altında gerekçe. */
function EventCard({ e }: { e: CalendarEventDto }) {
  const [open, setOpen] = useState(false);
  return (
    <Card testID="takvim-is" style={styles.card}>
      <Text style={styles.when}>{rangeText(e)}</Text>
      <Text style={styles.body}>{e.title}</Text>
      <Text style={styles.small}>{e.detail}</Text>
      <Text style={styles.small} testID="takvim-kaynak">
        {t.source}: {eventSource(e)}
      </Text>
      <Button label={t.why} variant="secondary" onPress={() => setOpen((v) => !v)} />
      {open ? <Text style={styles.small}>{e.why}</Text> : null}
    </Card>
  );
}

export default function CalendarScreen() {
  const { fieldId } = useLocalSearchParams<{ fieldId?: string }>();
  const router = useRouter();
  const [res, setRes] = useState<CalendarResult | null | undefined>(undefined);
  const [notlar, setNotlar] = useState<Not[]>([]);
  useFocusEffect(
    useCallback(() => {
      void notlariOku(kv).then(setNotlar);
    }, []),
  );
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  const load = useCallback(
    async (pick?: string) => {
      setState((s) => (s === 'error' ? 'loading' : s));
      // Son takvim hemen görünür; güncel olan gelince yerini alır.
      const hizli = await onbellekTakvim(kv, pick ?? fieldId).catch(() => null);
      if (hizli) {
        setRes((r) => r ?? hizli);
        setState('ready');
      }
      try {
        setRes(await withDeadline(loadCalendar(api, kv, pick ?? fieldId)));
        setState('ready');
      } catch {
        if (!hizli) setState('error');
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
        <Text style={styles.body}>{t.noField}</Text>
      </FlowScreen>
    );
  }

  const { field, data } = res;
  const approved = exportableEvents(data.events);
  const groups = groupEvents(approved);
  const exportText = (r: PhoneCalendarResult) =>
    r.kind === 'added'
      ? t.exportAdded.replace('{{n}}', String(r.count))
      : r.kind === 'shared'
        ? t.exportShared
        : r.kind === 'downloaded'
          ? t.exportDownloaded
          : r.message;
  return (
    <FlowScreen
      footer={
        res.fields.length > 1 ? (
          <Button
            ref={hedefRef('takvim.sonraki')}
            label={t.nextField}
            variant="secondary"
            onPress={() => void load(nextFieldId(res.fields, field.id))}
          />
        ) : undefined
      }
    >
      {header}
      <SayfaGorseli image="kart_7.jpg" focusY={0.22} text={t.intro} />
      <Text style={styles.body} ref={hedefRef('takvim.tarla')} testID="takvim-tarla">
        {field.name}
      </Text>
      {res.offline ? <Notice tone="warn">{t.offline}</Notice> : null}
      {data.cropId === null ? (
        <Text style={styles.body} testID="takvim-urun-yok">
          {t.noCrop}
        </Text>
      ) : approved.length === 0 ? (
        <Card ref={hedefRef('takvim.bos')} testID="takvim-bos" style={styles.emptyCard}>
          <BosDurum
            baslik={t.empty}
            metin={t.emptyHint}
            adimlar={[
              'Hava ve don uyarıların Hava Durumu sayfasında, saat saat görünür.',
              'Destek ve hibe son günleri Haftalık özet sayfasında listelenir.',
              'Takvimde bir güne dokunup kendi notunu ekleyebilirsin; zamanı gelince bildirim gelir.',
            ]}
            eylemler={[
              { etiket: 'Hava durumunu aç', onPress: () => router.push('/hava') },
              { etiket: 'Haftalık özeti aç', onPress: () => router.push('/haftalik-ozet') },
            ]}
          />
        </Card>
      ) : null}
      <View ref={hedefRef('takvim.ay')} collapsable={false}>
        <MonthView
          events={approved}
          today={data.today}
          notlar={notlar}
          notEkle={(tarih, metin) => void notEkle(kv, tarih, metin).then(setNotlar)}
          notSil={(id) => void notSil(kv, id).then(setNotlar)}
        />
      </View>
      {/* Aktarılacak iş yokken telefona ekle/paylaş düğmeleri gösterilmez. */}
      {approved.length > 0 ? (
        <View style={styles.exportRow}>
          <Button
            label={t.addToPhone}
            ref={hedefRef('takvim.telefon')}
            testID="takvim-telefona-ekle"
            onPress={() =>
              void addEventsToPhoneCalendar(approved, field.name).then((r) =>
                setExportMsg(exportText(r)),
              )
            }
          />
          <Button
            label={t.shareIcs}
            variant="secondary"
            ref={hedefRef('takvim.paylas')}
            testID="takvim-ics"
            onPress={() =>
              void shareIcs(approved, field.name).then((r) => setExportMsg(exportText(r)))
            }
          />
          {exportMsg ? (
            <Text style={styles.small} testID="takvim-aktarma-mesaji">
              {exportMsg}
            </Text>
          ) : null}
        </View>
      ) : null}
      {groups.now.length > 0 ? (
        <View style={styles.group} ref={hedefRef('takvim.simdi')} testID="takvim-simdi">
          <Text accessibilityRole="header" style={styles.groupTitle}>
            {t.nowTitle}
          </Text>
          {groups.now.map((e) => (
            <EventCard key={`${e.templateId}-${e.start}`} e={e} />
          ))}
        </View>
      ) : null}
      {groups.soon.length > 0 ? (
        <View style={styles.group} ref={hedefRef('takvim.yaklasan')} testID="takvim-yaklasan">
          <Text accessibilityRole="header" style={styles.groupTitle}>
            {t.soonTitle}
          </Text>
          {groups.soon.map((e) => (
            <EventCard key={`${e.templateId}-${e.start}`} e={e} />
          ))}
        </View>
      ) : null}
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  emptyCard: { gap: spacing.sm },
  body: { fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.forest },
  small: { fontFamily: fontFamily.semibold, fontSize: fontSize.small, color: colors.textMuted },
  when: { fontFamily: fontFamily.extrabold, fontSize: 16, color: colors.forest },
  groupTitle: { fontFamily: fontFamily.extrabold, fontSize: 17, color: colors.forest },
  group: { gap: spacing.md },
  exportRow: { gap: spacing.sm },
  card: { gap: spacing.sm },
});
