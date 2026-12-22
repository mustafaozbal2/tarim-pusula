import { hedefRef } from '../src/tanitim/hedef';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, colors, elevation, fontFamily, fontSize, homeColors, radius } from '@tarim/ui';
import type { MyQuestionDto } from '../src/api/client';
import { Screen } from '../src/components/Screen';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { tr } from '../src/i18n/tr';
import { withDeadline } from '../src/load/deadline';
import { api } from '../src/session';
import { shortDate } from '../src/staff/useYukle';

const t = tr.myQuestions;

/** Çiftçinin uzmana soruları: bekleyen / cevaplanan; cevap ve dayanağı burada okunur (G24). */
export default function Sorularim() {
  const router = useRouter();
  const [items, setItems] = useState<MyQuestionDto[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setItems(await withDeadline(api.myQuestions()));
      void api.inboxRead().catch(() => undefined);
    } catch {
      setFailed(true);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen title={t.title}>
      {items === null && !failed ? <Iskelet /> : null}
      {failed ? <YuklemeHatasi onRetry={() => void load()} /> : null}
      {items?.length === 0 ? <Text style={styles.bos}>{t.empty}</Text> : null}
      <View style={{ gap: 10 }} ref={hedefRef('sorularim.liste')} testID="sorularim-listesi">
        {items?.map((q) => {
          const done = q.status === 'cevaplandi';
          return (
            <View key={q.id} style={styles.card} testID={`sorum-${q.id}`}>
              <View style={[styles.tag, done && styles.tagDone]}>
                <Text style={[styles.tagText, done && { color: '#FFFFFF' }]}>
                  {done ? t.answered : q.assigned ? t.assigned : t.waiting}
                </Text>
              </View>
              <Text style={styles.question}>{q.question}</Text>
              <Text style={styles.date}>{shortDate(q.createdAt)}</Text>
              {done && q.answer ? (
                <View style={styles.answer}>
                  <Text style={styles.answerTitle}>{t.answer}</Text>
                  <Text style={styles.answerText}>{q.answer}</Text>
                  {q.answerSource ? (
                    <Text style={styles.date}>
                      {t.source}: {q.answerSource}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              {!done && q.aiAnswer ? (
                <View style={styles.answer} testID="nuvia-gecici-cevap">
                  <Text style={styles.answerTitle}>{t.aiAnswer}</Text>
                  <Text style={styles.answerText}>{q.aiAnswer}</Text>
                  {q.aiSource ? (
                    <Text style={styles.date}>
                      {t.source}: {q.aiSource}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
      <Button label={t.ask} onPress={() => router.push('/soru-sor')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  bos: {
    paddingVertical: 28,
    textAlign: 'center',
    fontFamily: fontFamily.extrabold,
    fontSize: 19,
    color: colors.ink,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 14,
    gap: 6,
    ...elevation.card,
  },
  tag: {
    alignSelf: 'flex-start',
    backgroundColor: colors.amberSoft,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagDone: { backgroundColor: homeColors.tabSelected },
  tagText: { fontFamily: fontFamily.bold, fontSize: 12, color: colors.amberText },
  question: { fontFamily: fontFamily.bold, fontSize: fontSize.body, color: homeColors.text },
  date: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.textMuted },
  answer: { backgroundColor: colors.pistachio, borderRadius: 12, padding: 10, gap: 4 },
  answerTitle: { fontFamily: fontFamily.extrabold, fontSize: 13, color: colors.ink },
  answerText: { fontFamily: fontFamily.semibold, fontSize: fontSize.body, color: homeColors.text },
});
