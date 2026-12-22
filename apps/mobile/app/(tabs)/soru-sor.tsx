import { hedefRef } from '../../src/tanitim/hedef';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image as RNImage, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Button, Card, Chip, colors, elevation, fontFamily, radius, Yayli } from '@tarim/ui';
import { Bolum, IkonKart, KartIzgara, Liste, ListeSatiri } from '../../src/components/Gorsel';
import { Icon } from '../../src/components/Icon';
import { Iskelet } from '../../src/components/Yukleme';
import { Acilir } from '../../src/design/Hareket';
import type { FieldDto, PusulaCardDto } from '../../src/api/client';
import { useSettings } from '../../src/settings';
import { konus, sustur } from '../../src/asistan/konus';
import { BilgiKarti } from '../../src/components/BilgiKarti';
import { Screen } from '../../src/components/Screen';
import { tr } from '../../src/i18n/tr';
import { kv } from '../../src/offline/kvStore';
import { cardTone, errorKey, sourceLine, speechText } from '../../src/pusula/model';
import { captionQuestion } from '../../src/pusula/model';
import { listen } from '../../src/pusula/voice';
import { voiceMessage } from '../../src/pusula/voiceTypes';
import { api } from '../../src/session';
import { FIELDS_CACHE, SELECTED } from '../../src/today/load';

const t = tr.ask;

type Image = { mime: 'image/jpeg' | 'image/png' | 'image/webp'; base64: string };
type State =
  | { s: 'idle' }
  | { s: 'photo'; image: Image }
  | { s: 'busy'; label: string }
  | { s: 'done'; card: PusulaCardDto }
  | { s: 'fail'; msg: string };

export default function AskScreen() {
  const router = useRouter();
  const [state, setState] = useState<State>({ s: 'idle' });
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [fieldId, setFieldId] = useState<string | undefined>();
  /** G23.13: soru hangi arazi için? Birden çok arazide çiftçi seçer; "Genel soru" araziye bağlanmaz. */
  const [fields, setFields] = useState<FieldDto[]>([]);
  const settings = useSettings();
  const guide = useRef(settings.voiceGuide);
  guide.current = settings.voiceGuide;

  useEffect(() => {
    void kv.get(SELECTED).then((id) => {
      if (id) setFieldId(id);
    });
    void kv.get(FIELDS_CACHE).then((raw) => {
      if (raw) setFields((JSON.parse(raw) as { fields: FieldDto[] }).fields);
    });
    void api.fields().then(setFields, () => undefined);
    return () => sustur();
  }, []);

  const ask = useCallback(
    async (question: string, image?: Image) => {
      const q = question.trim();
      if (!q) return;
      setNote(null);
      setState({ s: 'busy', label: image ? t.photoSent : t.thinking });
      try {
        const r = await api.pusulaAsk({
          question: q,
          ...(fieldId ? { fieldId } : {}),
          ...(image ? { image } : {}),
        });
        setState({ s: 'done', card: r.card });
        // Ses rehberi açıksa cevap kendiliğinden sesli okunur (Ayarlar).
        if (guide.current) {
          setSpeaking(true);
          void konus(speechText(r.card), api, () => setSpeaking(false));
        }
      } catch (e) {
        setState({ s: 'fail', msg: t[errorKey(e)] });
      }
    },
    [fieldId],
  );

  const voice = async () => {
    setNote(t.voiceListening);
    const outcome = await listen();
    setNote(voiceMessage(outcome, t.voiceIssues));
    if (outcome.kind === 'text') void ask(outcome.text);
  };

  const photo = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return setNote(t.photoDenied);
    const r = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.4,
    });
    const a = r.canceled ? undefined : r.assets[0];
    if (!a?.base64) return;
    const mime =
      a.mimeType === 'image/png' || a.mimeType === 'image/webp' ? a.mimeType : 'image/jpeg';
    // Fotoğrafın altına açıklama yazılır; sonra gönderilir.
    setNote(null);
    setState({ s: 'photo', image: { mime, base64: a.base64 } });
  };

  const speak = (card: PusulaCardDto) => {
    if (speaking) {
      sustur();
      return setSpeaking(false);
    }
    setSpeaking(true);
    void konus(speechText(card), api, () => setSpeaking(false));
  };

  const reset = () => {
    sustur();
    setSpeaking(false);
    setState({ s: 'idle' });
    setText('');
  };

  if (state.s === 'busy') {
    return (
      <Screen title={t.title}>
        <Text style={styles.subtitle} testID="soru-bekle">
          {state.label}
        </Text>
        <Iskelet />
      </Screen>
    );
  }

  if (state.s === 'photo') {
    const img = state.image;
    return (
      <Screen title={t.photoTitle}>
        <RNImage
          source={{ uri: `data:${img.mime};base64,${img.base64}` }}
          style={styles.preview}
          resizeMode="cover"
          accessibilityLabel={t.photoPreview}
          testID="foto-onizleme"
        />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t.captionPlaceholder}
          accessibilityLabel={t.captionPlaceholder}
          multiline
          maxLength={500}
          style={styles.input}
          testID="foto-aciklama"
        />
        <Button
          label={t.sendPhoto}
          testID="foto-gonder"
          onPress={() => void ask(captionQuestion(text), img)}
        />
        <Button label={t.cancelPhoto} variant="secondary" onPress={reset} />
      </Screen>
    );
  }

  if (state.s === 'done') {
    const c = state.card;
    const tone = cardTone(c);
    return (
      <Screen title={c.title}>
        <Card style={[styles.card, tone === 'stop' && styles.stop, tone === 'warn' && styles.warn]}>
          <View testID="pusula-karti">
            {c.steps.map((s, i) => (
              <Text key={i} style={styles.step}>
                {i + 1}. {s}
              </Text>
            ))}
            {c.steps.length === 0 ? <Text style={styles.step}>{c.why}</Text> : null}
            {c.kind === 'handoff' ? <Text style={styles.muted}>{t.expertAsked}</Text> : null}
          </View>
          {c.sources.map((s, i) => (
            <View key={i} style={styles.sourceRow}>
              <Text style={styles.source}>
                {t.source}: {sourceLine(s)}
              </Text>
            </View>
          ))}
        </Card>
        {c.steps.length > 0 ? (
          <Acilir baslik={t.why}>
            <Text style={styles.muted}>{c.why}</Text>
          </Acilir>
        ) : null}
        <Button
          label={speaking ? t.stopSpeak : t.speak}
          variant="secondary"
          onPress={() => speak(c)}
        />
        {c.kind === 'handoff' ? (
          <Button
            label={t.myQuestions}
            variant="secondary"
            ref={hedefRef('soru.sorularim')}
            testID="sorularim-ac"
            onPress={() => router.push('/sorularim')}
          />
        ) : null}
        <Button label={t.again} onPress={reset} />
      </Screen>
    );
  }

  const dinliyor = note === t.voiceListening;
  return (
    <Screen title={t.title}>
      {fields.length > 0 ? (
        <View ref={hedefRef('soru.arazi')} testID="soru-arazi">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.serit}
            contentContainerStyle={styles.seritIc}
          >
            {fields.map((f) => (
              <Chip
                key={f.id}
                label={f.name}
                selected={f.id === fieldId}
                onPress={() => setFieldId(f.id)}
              />
            ))}
            <Chip
              label={t.general}
              selected={fieldId === undefined}
              onPress={() => setFieldId(undefined)}
            />
          </ScrollView>
        </View>
      ) : null}

      <Mikrofon dinliyor={dinliyor} bas={() => void voice()} />
      {state.s === 'fail' ? <Text style={styles.error}>{state.msg}</Text> : null}
      {note && !dinliyor ? <Text style={styles.not}>{note}</Text> : null}

      {typing ? (
        <Card style={styles.card}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t.placeholder}
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={t.placeholder}
            multiline
            autoFocus
            maxLength={500}
            style={styles.input}
            ref={hedefRef('soru.yaz')}
            testID="soru-girdi"
          />
          <Button label={t.send} onPress={() => void ask(text)} />
        </Card>
      ) : (
        <KartIzgara>
          <IkonKart
            ref={hedefRef('soru.foto')}
            icon="camera"
            title={t.photo}
            hint={t.photoHint}
            onPress={() => void photo()}
          />
          <IkonKart
            ref={hedefRef('soru.yazarak')}
            icon="book"
            title={t.type}
            onPress={() => setTyping(true)}
          />
        </KartIzgara>
      )}

      <Bolum ref={hedefRef('soru.sik')} title={t.frequent}>
        <Liste ikonsuz>
          {t.questions.map((q) => (
            <ListeSatiri key={q} title={q} onPress={() => void ask(q)} />
          ))}
        </Liste>
      </Bolum>
      <Liste>
        <ListeSatiri
          ref={hedefRef('soru.sorularim')}
          icon="people"
          title={t.myQuestions}
          onPress={() => router.push('/sorularim')}
        />
      </Liste>
      <BilgiKarti
        title={t.howTitle}
        lines={[...t.how]}
        ref={hedefRef('soru.nasil')}
        testID="pusula-nasil"
      />
    </Screen>
  );
}

/** Ana eylem: dokun ve konuş. Dinlerken halka nabız gibi atar. */
function Mikrofon({ dinliyor, bas }: { dinliyor: boolean; bas: () => void }) {
  const n = useSharedValue(0);
  useEffect(() => {
    n.value = dinliyor ? withRepeat(withTiming(1, { duration: 1100 }), -1) : withTiming(0);
  }, [dinliyor, n]);
  const halka = useAnimatedStyle(() => ({
    opacity: dinliyor ? 0.5 * (1 - n.value) : 0,
    transform: [{ scale: 1 + n.value * 0.75 }],
  }));
  return (
    <Yayli
      ref={hedefRef('soru.ses')}
      accessibilityRole="button"
      accessibilityLabel={t.voice}
      onPress={bas}
      style={styles.mikKap}
    >
      <LinearGradient
        colors={['#2C8C8A', '#164F55']}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.mikAlan}>
        <Animated.View style={[styles.mikHalka, halka]} />
        <View style={styles.mik}>
          <Icon name="mic" size={42} color={colors.forest} />
        </View>
      </View>
      <Text style={styles.mikYazi}>{dinliyor ? t.voiceListening : 'Dokun ve konuş'}</Text>
    </Yayli>
  );
}

const styles = StyleSheet.create({
  serit: { marginHorizontal: -16 },
  seritIc: { paddingHorizontal: 16, paddingVertical: 4, gap: 8 },
  mikKap: {
    height: 212,
    borderRadius: 28,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    ...elevation.raised,
  },
  mikAlan: { width: 104, height: 104, alignItems: 'center', justifyContent: 'center' },
  mikHalka: { ...StyleSheet.absoluteFill, borderRadius: 52, backgroundColor: '#FFFFFF' },
  mik: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mikYazi: { fontFamily: fontFamily.extrabold, fontSize: 21, color: '#FFFFFF' },
  subtitle: { fontFamily: fontFamily.extrabold, fontSize: 20, color: colors.ink },
  preview: { width: '100%', height: 260, borderRadius: radius.card, backgroundColor: colors.card },
  card: { gap: 12 },
  stop: { backgroundColor: colors.brickSoft },
  warn: { backgroundColor: colors.amberSoft },
  step: {
    fontFamily: fontFamily.semibold,
    fontSize: 17,
    lineHeight: 25,
    color: colors.ink,
    marginBottom: 8,
  },
  muted: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  not: {
    fontFamily: fontFamily.semibold,
    fontSize: 15,
    lineHeight: 21,
    color: colors.ink,
    textAlign: 'center',
  },
  error: { fontFamily: fontFamily.bold, fontSize: 15, color: colors.brick },
  sourceRow: { gap: 6 },
  source: { fontFamily: fontFamily.medium, fontSize: 13, color: colors.textMuted },
  input: {
    minHeight: 110,
    borderRadius: radius.pill,
    padding: 16,
    fontFamily: fontFamily.semibold,
    fontSize: 17,
    lineHeight: 24,
    color: colors.ink,
    backgroundColor: colors.card,
    textAlignVertical: 'top',
  },
});
