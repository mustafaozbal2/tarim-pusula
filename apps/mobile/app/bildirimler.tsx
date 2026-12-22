import { hedefRef } from '../src/tanitim/hedef';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontFamily, formatDateBox, homeColors, Yayli } from '@tarim/ui';
import { Bolum, Liste } from '../src/components/Gorsel';
import { Icon } from '../src/components/Icon';
import { localIso } from '../src/home/model';
import { groupNotifications, notificationLook } from '../src/notifications/view';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { Ok } from '../src/design/Hareket';
import { withDeadline } from '../src/load/deadline';
import { Screen } from '../src/components/Screen';
import { tr } from '../src/i18n/tr';
import { kv } from '../src/offline/kvStore';
import {
  loadSeen,
  bildirimHedefi,
  markAllSeen,
  markSeen,
  notificationItems,
  type NotificationItem,
} from '../src/notifications/state';
import { api } from '../src/session';
import { loadAnnouncements } from '../src/today/announcements';
import { loadToday } from '../src/today/load';

const t = tr.notifications;

/** Bildirim listesi: okunmamışlar işaretli; liste açılınca hepsi okundu sayılır (rozet söner). */
export default function NotificationsScreen() {
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [unreadKeys, setUnreadKeys] = useState<Set<string>>(new Set());
  const [okunanAcik, setOkunanAcik] = useState(false);
  const router = useRouter();

  const load = useCallback(async () => {
    let list: NotificationItem[];
    setFailed(false);
    try {
      list = await withDeadline(
        (async () => {
          // G24: uzman cevabı gibi kişisel bildirimler sunucu kutusundan (arazi olmasa da görünür).
          const [r, inbox] = await Promise.all([loadToday(api, kv), api.inbox().catch(() => [])]);
          const anns = r ? await loadAnnouncements(api, kv, r.field.id) : [];
          return notificationItems(r?.today ?? null, anns, inbox);
        })(),
      );
    } catch {
      setItems(null);
      setFailed(true);
      return;
    }
    const seen = new Set(await loadSeen(kv));
    setUnreadKeys(new Set(list.filter((i) => !seen.has(i.key)).map((i) => i.key)));
    setItems(list);
  }, []);

  /** Dokununca okundu sayılır ve ilgili sayfa açılır (yoksa yalnız okundu olur). */
  const ac = async (n: NotificationItem) => {
    await markSeen(kv, n);
    setUnreadKeys((u) => {
      const k = new Set(u);
      k.delete(n.key);
      return k;
    });
    if (n.id.startsWith('uzman-')) void api.inboxRead().catch(() => undefined);
    const hedef = bildirimHedefi(n.id);
    // Haber bildirimi o haberi açar (kimliksiz açılınca "haber bulunamadı" çıkıyordu).
    if (n.id.startsWith('duyuru-'))
      router.push({ pathname: '/haber', params: { id: n.id.slice('duyuru-'.length) } });
    else if (hedef) router.push(hedef as never);
  };
  const hepsiniOku = async () => {
    if (!items) return;
    await markAllSeen(kv, items);
    setUnreadKeys(new Set());
    void api.inboxRead().catch(() => undefined);
  };
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const yeni = items?.filter((i) => unreadKeys.has(i.key)) ?? [];
  const okunan = items?.filter((i) => !unreadKeys.has(i.key)) ?? [];
  const satir = (n: NotificationItem, soluk: boolean) => {
    const look = notificationLook(n.id, n.tone);
    return (
      <Yayli
        accessibilityRole="button"
        key={n.key}
        olcek={0.985}
        style={[styles.satir, soluk && styles.soluk]}
        testID="liste-satiri"
        accessibilityLabel={`${n.title}${soluk ? '' : `, ${t.unread}`}`}
        onPress={() => void ac(n)}
      >
        <View style={[styles.iconBox, { backgroundColor: RENK[look.kind as keyof typeof RENK] }]}>
          <Icon name={look.icon} size={21} color="#FFFFFF" />
        </View>
        <View style={styles.body}>
          <Text style={[styles.title, soluk && styles.titleSoluk]}>{n.title}</Text>
          <Text style={styles.date}>{formatDateBox(n.date)}</Text>
        </View>
        {soluk ? null : <View style={styles.yeniNokta} />}
      </Yayli>
    );
  };
  const gruplar = (list: NotificationItem[], soluk: boolean) =>
    groupNotifications(list, localIso()).map((g) => (
      <Bolum key={`${soluk ? 'o' : 'y'}-${g.title}`} title={g.title}>
        <Liste>{g.items.map((n) => satir(n, soluk))}</Liste>
      </Bolum>
    ));
  return (
    <Screen title={t.title}>
      {yeni.length > 0 ? (
        <View style={styles.ust} ref={hedefRef('bildirim.ozet')}>
          <Text style={styles.sayi}>{yeni.length} yeni</Text>
          <Yayli
            accessibilityRole="button"
            ref={hedefRef('bildirim.hepsi')}
            testID="hepsini-okundu"
            onPress={() => void hepsiniOku()}
            style={styles.hepsi}
          >
            <Icon name="check" size={18} color={colors.forest} />
            <Text style={styles.hepsiYazi}>{t.markAllRead}</Text>
          </Yayli>
        </View>
      ) : null}
      {items === null && !failed ? <Iskelet /> : null}
      {failed ? <YuklemeHatasi onRetry={() => void load()} /> : null}
      <View style={styles.list} ref={hedefRef('bildirim.liste')} testID="bildirim-listesi">
        {items && yeni.length === 0 ? (
          <View style={styles.temiz} testID="bildirim-temiz">
            <View style={styles.temizDaire}>
              <Icon name="check" size={40} color={colors.forest} />
            </View>
            <Text style={styles.temizYazi}>{t.allRead}</Text>
          </View>
        ) : null}
        {gruplar(yeni, false)}
        {okunan.length > 0 ? (
          <Yayli
            accessibilityRole="button"
            accessibilityState={{ expanded: okunanAcik }}
            testID="okunanlar"
            onPress={() => setOkunanAcik(!okunanAcik)}
            style={styles.okunanDugme}
          >
            <Text style={styles.hepsiYazi}>
              {okunanAcik ? 'Okunanları gizle' : `Okunanlar (${okunan.length})`}
            </Text>
            <Ok acik={okunanAcik} renk={colors.forest} />
          </Yayli>
        ) : null}
        {okunanAcik ? gruplar(okunan, true) : null}
      </View>
    </Screen>
  );
}

const RENK = {
  uyari: '#C77A00',
  su: colors.water,
  duyuru: homeColors.tabSelected,
  hava: '#E39B1B',
} as const;

const styles = StyleSheet.create({
  ust: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sayi: {
    fontFamily: fontFamily.extrabold,
    fontSize: 26,
    letterSpacing: -0.6,
    color: colors.ink,
  },
  hepsi: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: colors.pistachio,
  },
  hepsiYazi: { fontFamily: fontFamily.bold, fontSize: 14, color: colors.forest },
  list: { gap: 14 },
  satir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 66,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  soluk: { opacity: 0.72 },
  titleSoluk: { fontFamily: fontFamily.medium },
  yeniNokta: { width: 10, height: 10, borderRadius: 5, backgroundColor: homeColors.badge },
  temiz: { alignItems: 'center', gap: 12, paddingVertical: 34 },
  temizDaire: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.pistachio,
  },
  temizYazi: { fontFamily: fontFamily.extrabold, fontSize: 20, color: colors.ink },
  okunanDugme: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 16,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: 2 },
  title: { fontFamily: fontFamily.bold, fontSize: 15, lineHeight: 21, color: colors.ink },
  date: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.textMuted },
});
