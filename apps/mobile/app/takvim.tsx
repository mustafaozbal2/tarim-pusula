import { hedefRef } from '../src/tanitim/hedef';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, colors, fontFamily, Yayli } from '@tarim/ui';
import type { CalendarEventDto } from '../src/api/client';
import { eventSource, groupEvents, rangeText } from '../src/calendar/model';
import { exportableEvents, type PhoneCalendarResult } from '../src/calendar/export';
import { MonthView } from '../src/calendar/MonthView';
import { addEventsToPhoneCalendar, shareIcs } from '../src/calendar/phone';
import { loadCalendar, onbellekTakvim, type CalendarResult } from '../src/calendar/load';
import { FlowHeader, FlowScreen, Notice } from '../src/components/FlowParts';
import { BosDurum } from '../src/components/BosDurum';
import { TarlaSecici } from '../src/components/TarlaSecici';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { AcilirGovde, Ok } from '../src/design/Hareket';
import { withDeadline } from '../src/load/deadline';
import { tr } from '../src/i18n/tr';
import { kv } from '../src/offline/kvStore';
import { api } from '../src/session';
import { notEkle, notlariOku, notSil, type Not } from '../src/notlar/notlar';

const t = tr.calendar;

/** Tek iş kartı: ne ve ne zaman; "Neden?" altında gerekçe. */
function EventCard({ e }: { e: CalendarEventDto }) {
  const [open, setOpen] = useState(false);
  return (
    <Card testID="takvim-is" style={styles.card}>
      <Text style={styles.when}>{rangeText(e)}</Text>
      <Text style={styles.is}>{e.title}</Text>
      <Text style={styles.small}>{e.detail}</Text>
      <View style={styles.altSatir}>
        <Text style={styles.kunye} testID="takvim-kaynak">
          {t.source}: {eventSource(e)}
        </Text>
        <Yayli
          accessibilityRole="button"
          accessibilityLabel={t.why}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((v) => !v)}
          style={styles.neden}
        >
          <Text style={styles.nedenYazi}>{t.why}</Text>
          <Ok acik={open} renk={colors.forest} />
        </Yayli>
      </View>
      <AcilirGovde acik={open}>
        <Text style={styles.small}>{e.why}</Text>
      </AcilirGovde>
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
        <Button label="Arazi ekle" onPress={() => router.push('/tarla-ekle')} />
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
    <FlowScreen>
      {header}
      <TarlaSecici
        ref={hedefRef('takvim.sonraki')}
        tarlalar={res.fields}
        secili={field.id}
        sec={(id) => void load(id)}
      />
      <Text style={styles.tarla} ref={hedefRef('takvim.tarla')} testID="takvim-tarla">
        {field.name}
      </Text>
      {res.offline ? <Notice tone="warn">{t.offline}</Notice> : null}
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
      <View ref={hedefRef('takvim.ay')} collapsable={false}>
        <MonthView
          events={approved}
          today={data.today}
          notlar={notlar}
          notEkle={(tarih, metin) => void notEkle(kv, tarih, metin).then(setNotlar)}
          notSil={(id) => void notSil(kv, id).then(setNotlar)}
        />
      </View>
      {data.cropId === null ? (
        <Text style={styles.small} testID="takvim-urun-yok">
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
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  emptyCard: { gap: 10 },
  tarla: {
    fontFamily: fontFamily.extrabold,
    fontSize: 22,
    letterSpacing: -0.4,
    color: colors.ink,
  },
  small: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  kunye: { flex: 1, fontFamily: fontFamily.medium, fontSize: 12, color: colors.textMuted },
  when: { fontFamily: fontFamily.bold, fontSize: 14, color: colors.forest },
  is: {
    fontFamily: fontFamily.extrabold,
    fontSize: 19,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  groupTitle: {
    fontFamily: fontFamily.extrabold,
    fontSize: 20,
    letterSpacing: -0.4,
    color: colors.ink,
  },
  group: { gap: 10 },
  exportRow: { gap: 10 },
  card: { gap: 4 },
  altSatir: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  neden: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8 },
  nedenYazi: { fontFamily: fontFamily.bold, fontSize: 14, color: colors.forest },
});
