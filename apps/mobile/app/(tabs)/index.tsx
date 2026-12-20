import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { elevation, fontFamily, homeColors } from '@tarim/ui';
import type { InboxItemDto } from '../../src/api/client';
import { SunucuKarti } from '../../src/components/SunucuKarti';
import { Iskelet, YuklemeHatasi } from '../../src/components/Yukleme';
import { loadHome, loadHomeCache, type HomeData } from '../../src/home/load';
import { havaSahnesi } from '../../src/design/havaSahne';
import { DonKarti } from '../../src/home/DonKarti';
import { SensorPaneli } from '../../src/home/SensorPaneli';
import { YanMenu } from '../../src/menu/YanMenu';
import { notlariOku, type Not } from '../../src/notlar/notlar';
import { CardStrip, FieldBlock, GovdeHavasi, TabsCard, TopBand } from '../../src/home/HomeParts';
import {
  buildHomeRows,
  homeCards,
  localIso,
  placeLine,
  rowsForTab,
  type HomeCard,
  type HomeTab,
} from '../../src/home/model';
import { tr } from '../../src/i18n/tr';
import { withDeadline } from '../../src/load/deadline';
import { kv } from '../../src/offline/kvStore';
import { loadSeen, notificationItems, unreadCount } from '../../src/notifications/state';
import { registerForPush } from '../../src/push';
import { api } from '../../src/session';
import { hedefRef } from '../../src/tanitim/hedef';
import { useTanitimKaydirici } from '../../src/tanitim/useKaydirici';

const t = tr.today;

/**
 * Ana sayfa (docs/ANASAYFA_SPEC.md, hedef: docs/referans/anasayfa_hedef.png): turkuaz bant + 7 ikon,
 * kayan kart şeridi, arazi adı, 5 sekmeli liste. Arazi yokken hiçbir içerik gösterilmez (G22.3); arazi
 * varken içerik o arazinin ÜRÜNÜNE göre gelir (demo'da örnek veriyle 5'er kayda tamamlanır, G22.4).
 */
export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<HomeData | null>(null);
  const [state, setState] = useState<'loading' | 'empty' | 'ready' | 'error'>('loading');
  const [tab, setTab] = useState<HomeTab>('hepsi');
  const [picking, setPicking] = useState(false);
  const [menu, setMenu] = useState(false);
  const [notlar, setNotlar] = useState<Not[]>([]);
  const [seen, setSeen] = useState<string[]>([]);
  const [inbox, setInbox] = useState<InboxItemDto[]>([]);

  const kaydirici = useTanitimKaydirici();
  const tekrar = useRef(false);
  const load = useCallback(async (pick?: string) => {
    setState((s) => (s === 'error' ? 'loading' : s));
    // TP-T1: önbellek varsa iskelet yerine hemen göster, arkada tazele.
    let onbellekte = false;
    if (!pick) {
      const c = await loadHomeCache(kv);
      if (c) {
        onbellekte = true;
        setData((d) => d ?? c);
        setState((s) => (s === 'loading' ? 'ready' : s));
      }
    }
    try {
      // En geç 10 sn: ağ yavaşsa iskelette asılı kalmaz (G22.7).
      const r = await withDeadline(loadHome(api, kv, pick));
      setData(r);
      setState(r ? 'ready' : 'empty');
      setSeen(await loadSeen(kv));
      void api.inbox().then(setInbox, () => undefined);
      if (r) void registerForPush(api);
    } catch {
      // Önbellekten gösterilen veri varsa hata ekranı çıkmaz; veri eski kalır.
      if (!onbellekte) setState('error');
      // Sunucu uyanıyor olabilir (ücretsiz plan): bir kez daha dene, eski veri o ana kadar görünür.
      else if (!tekrar.current) {
        tekrar.current = true;
        setTimeout(() => void load(pick), 15_000);
      }
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
      void notlariOku(kv).then(setNotlar);
    }, [load]),
  );
  // TP-T5: ana sayfada tek Geri uygulamayı kapatmaz; 2 sn içinde ikinci Geri çıkar.
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      let son = 0;
      const s = BackHandler.addEventListener('hardwareBackPress', () => {
        const simdi = Date.now();
        if (simdi - son < 2000) return false;
        son = simdi;
        ToastAndroid.show('Çıkmak için bir kez daha geri tuşuna bas', ToastAndroid.SHORT);
        return true;
      });
      return () => s.remove();
    }, []),
  );

  const rows = useMemo(
    () =>
      data
        ? buildHomeRows({
            calendar: data.calendar,
            today: data.base.today,
            supports: data.supports,
            announcements: data.announcements,
            sample: data.sample,
            todayIso: localIso(),
            seciliAd: data.base.field.name,
            digerleri: data.digerleri,
            notlar,
          })
        : [],
    [data, notlar],
  );
  const unread = useMemo(
    () =>
      data ? unreadCount(notificationItems(data.base.today, data.announcements, inbox), seen) : 0,
    [data, seen, inbox],
  );
  const cards = useMemo(() => (data ? homeCards(data.announcements, data.sample) : []), [data]);

  const openCard = (c: HomeCard) =>
    c.announcementId
      ? router.push({
          pathname: '/haber',
          params: { id: c.announcementId, fieldId: data?.base.field.id },
        })
      : router.push({
          pathname: '/haber',
          params: { ornek: data?.sample?.urunId ?? '', i: String(c.sampleIndex ?? 0) },
        });

  const field = data?.base.field;
  // Bu gece don: önce seçili arazi; seçilide yoksa don olan ilk diğer arazi. Diğerleri adıyla yazılır.
  const gece = useMemo(() => {
    if (!data) return null;
    const hepsi = [
      { ad: data.base.field.name, cropId: data.base.field.cropId, today: data.base.today },
      ...data.digerleri.map((d) => ({
        ad: d.ad,
        cropId: data.fields.find((f) => f.name === d.ad)?.cropId ?? null,
        today: d.today,
      })),
    ].filter((x) => x.today?.gece?.var);
    const ilk = hepsi[0];
    if (!ilk?.today?.gece) return null;
    const w = ilk.today.weather;
    return {
      g: ilk.today.gece,
      arazi: ilk.ad,
      cropId: ilk.cropId ?? null,
      kaynak: `${w.source.split(' (')[0]} tahmini, ${w.fetchedAt.slice(11, 16)} · ${ilk.ad}`,
      digerAdlar: hepsi.slice(1).map((x) => x.ad),
      yer: (() => {
        const f = data.fields.find((x) => x.name === ilk.ad);
        return f?.village ?? f?.district ?? f?.province ?? null;
      })(),
    };
  }, [data]);
  const sahne = havaSahnesi(data?.base.today.weather.current?.weatherCode, new Date().getHours());
  return (
    <View style={styles.root}>
      <View style={styles.root}>
        <TopBand unread={unread} sahne={sahne} onMenu={() => setMenu(true)} />
        {state === 'loading' ? (
          <View style={styles.pad}>
            <Iskelet rows={3} />
          </View>
        ) : null}
        {state === 'error' ? (
          <ScrollView contentContainerStyle={[styles.pad, styles.gap]}>
            <YuklemeHatasi onRetry={() => void load()} />
            <SunucuKarti onRetry={() => void load()} />
          </ScrollView>
        ) : null}
        {state === 'empty' ? (
          <>
            <CardStrip items={[]} onOpen={() => undefined} />
            <FieldBlock />
            <TabsCard
              tab={tab}
              onTab={setTab}
              rows={[]}
              empty={{ onAdd: () => router.push('/tarla-ekle') }}
            />
          </>
        ) : null}
        {state === 'ready' && data && field ? (
          <>
            <CardStrip items={cards} onOpen={openCard} />
            <FieldBlock
              name={field.name}
              place={placeLine(field)}
              canSwitch
              onPress={() => setPicking((v) => !v)}
            />
            {picking ? (
              <ScrollView style={styles.picker} testID="arazi-secici">
                {data.fields.map((f) => (
                  <Pressable
                    key={f.id}
                    accessibilityRole="button"
                    accessibilityLabel={f.name}
                    testID="arazi-secenek"
                    onPress={() => {
                      setPicking(false);
                      void load(f.id === field.id ? undefined : f.id);
                    }}
                    style={styles.pickRow}
                  >
                    <Text style={[styles.pickText, f.id === field.id && styles.pickOn]}>
                      {f.name}
                    </Text>
                    <Text style={styles.pickPlace}>{placeLine(f)}</Text>
                  </Pressable>
                ))}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tr.home.addField}
                  testID="arazi-secici-ekle"
                  onPress={() => {
                    setPicking(false);
                    router.push('/tarla-ekle');
                  }}
                  style={[styles.pickRow, styles.pickAdd]}
                >
                  <Text style={styles.pickAddText}>+ {tr.home.addField}</Text>
                </Pressable>
              </ScrollView>
            ) : null}
            <TabsCard
              tab={tab}
              onTab={setTab}
              rows={rowsForTab(rows, tab)}
              kaydirici={kaydirici}
              sensor={<SensorPaneli fieldId={field.id} />}
              ust={
                <>
                  {data.base.offline ? <Text style={styles.note}>{t.offline}</Text> : null}
                  {gece ? (
                    <View ref={hedefRef('ana.don')} collapsable={false}>
                      <DonKarti
                        g={gece.g}
                        arazi={gece.arazi}
                        cropId={gece.cropId}
                        kaynak={gece.kaynak}
                        digerAdlar={gece.digerAdlar}
                        yer={gece.yer}
                      />
                    </View>
                  ) : null}
                </>
              }
            />
          </>
        ) : null}
      </View>
      {/* MP-4: hava, bandın altında tüm sayfada hafifçe görünür (dokunuşu engellemez). */}
      <GovdeHavasi sahne={sahne} />
      <YanMenu
        acik={menu}
        kapat={() => setMenu(false)}
        araziler={(data?.fields ?? []).filter((f) => f.lat !== null)}
        seciliId={data?.base.field.id ?? null}
        araziSec={(id) => void load(id)}
      />
      {/* Kaydırınca içerik saat/pil satırının altına girmesin. */}
      <View pointerEvents="none" style={[styles.statusCover, { height: insets.top }]} />
      {/* G26: yeşil robot asistan (ilk açılışta "Ne yapmak istersin?"). */}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: homeColors.page },
  statusCover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: homeColors.band,
  },
  pad: { padding: 12 },
  gap: { gap: 12 },
  picker: {
    maxHeight: 220,
    flexGrow: 0,
    marginHorizontal: 24,
    marginTop: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D3E6E3',
    overflow: 'hidden',
    ...elevation.raised,
  },
  pickRow: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  pickText: { fontFamily: fontFamily.semibold, fontSize: 15, color: homeColors.text },
  pickOn: { fontFamily: fontFamily.extrabold, color: homeColors.name },
  pickPlace: { fontFamily: fontFamily.medium, fontSize: 12, color: '#4A5F5E' },
  pickAdd: { borderTopWidth: 1, borderTopColor: '#D3E6E3' },
  pickAddText: { fontFamily: fontFamily.extrabold, fontSize: 15, color: homeColors.tabSelected },
  note: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: '#4F6258',
    textAlign: 'center',
    paddingBottom: 8,
  },
});
