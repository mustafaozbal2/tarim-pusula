import { hedefRef } from '../src/tanitim/hedef';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  colors,
  Durum,
  elevation,
  fontFamily,
  fontSize,
  formatDateBox,
  homeColors,
  radius,
} from '@tarim/ui';
import { Glyph } from '../src/components/HomeIcons';
import { Icon } from '../src/components/Icon';
import { localIso } from '../src/home/model';
import { groupNotifications, notificationLook } from '../src/notifications/view';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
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
      <Pressable
        accessibilityRole="button"
        key={n.key}
        style={({ pressed }) => [
          styles.card,
          styles[`serit_${look.kind}` as 'serit_hava'],
          look.kind === 'uyari' && styles.cardWarn,
          soluk && styles.soluk,
          pressed && { transform: [{ scale: 1.02 }] },
        ]}
        testID="liste-satiri"
        accessibilityLabel={`${n.title}${soluk ? '' : `, ${t.unread}`}`}
        onPress={() => void ac(n)}
      >
        <View style={[styles.iconBox, styles[`icon_${look.kind}` as 'icon_hava']]}>
          <Icon name={look.icon} size={22} color="#FFFFFF" />
        </View>
        <View style={styles.body}>
          <Text style={[styles.title, soluk && styles.titleSoluk]}>{n.title}</Text>
          <Text style={styles.date}>{formatDateBox(n.date)}</Text>
        </View>
        {soluk ? null : <View style={styles.yeniNokta} />}
      </Pressable>
    );
  };
  const gruplar = (list: NotificationItem[], soluk: boolean) =>
    groupNotifications(list, localIso()).map((g) => (
      <View key={`${soluk ? 'o' : 'y'}-${g.title}`} style={styles.group}>
        <Text style={styles.groupTitle}>{g.title}</Text>
        {g.items.map((n) => satir(n, soluk))}
      </View>
    ));
  return (
    <Screen title={t.title}>
      <View style={styles.hero} ref={hedefRef('bildirim.ozet')}>
        {/* Çizimle zil (görseldeki sabit "1" rozeti gerçek sayıyla çelişiyordu). */}
        <View style={styles.heroIcon}>
          <Glyph k="bildirim" size={42} />
          {yeni.length > 0 ? (
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeText}>
                {yeni.length > 9 ? '9+' : String(yeni.length)}
              </Text>
            </View>
          ) : null}
        </View>
        <View style={styles.heroText}>
          <Text style={styles.heroTitle}>
            {yeni.length > 0 ? t.unreadCount.replace('{{n}}', String(yeni.length)) : t.allRead}
          </Text>
          <Text style={styles.heroSub}>{t.note}</Text>
        </View>
      </View>
      {yeni.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          ref={hedefRef('bildirim.hepsi')}
          testID="hepsini-okundu"
          onPress={() => void hepsiniOku()}
          style={({ pressed }) => [styles.readAll, pressed && { transform: [{ scale: 1.05 }] }]}
        >
          <Icon name="check" size={16} color="#FFFFFF" />
          <Text style={styles.readAllText}>{t.markAllRead}</Text>
        </Pressable>
      ) : null}
      {items === null && !failed ? <Iskelet /> : null}
      {failed ? <YuklemeHatasi onRetry={() => void load()} /> : null}
      {items?.length === 0 ? <Durum kind="bos" text={t.empty} /> : null}
      <View style={styles.list} ref={hedefRef('bildirim.liste')} testID="bildirim-listesi">
        {items && items.length > 0 && yeni.length === 0 ? (
          <View style={styles.temiz} testID="bildirim-temiz">
            <Icon name="check" size={26} color={colors.forest} />
            <Text style={styles.temizYazi}>
              Yeni bildirim yok. Yeni bir şey olunca burada görünür.
            </Text>
          </View>
        ) : null}
        {gruplar(yeni, false)}
        {okunan.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            testID="okunanlar"
            onPress={() => setOkunanAcik(!okunanAcik)}
            style={({ pressed }) => [
              styles.okunanDugme,
              pressed && { transform: [{ scale: 1.02 }] },
            ]}
          >
            <Text style={styles.okunanYazi}>
              {okunanAcik ? 'Okunanları gizle' : `Okunanlar (${okunan.length})`}
            </Text>
          </Pressable>
        ) : null}
        {okunanAcik ? gruplar(okunan, true) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  readAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-end',
    minHeight: 44,
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radius.card,
    backgroundColor: colors.forest,
  },
  readAllText: { fontFamily: fontFamily.extrabold, fontSize: 13, color: '#FFFFFF' },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: homeColors.band,
    borderRadius: radius.card,
    padding: 14,
    ...elevation.raised,
  },
  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    backgroundColor: homeColors.badge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBadgeText: { fontFamily: fontFamily.extrabold, fontSize: 12, color: '#FFFFFF' },
  heroText: { flex: 1, gap: 2 },
  heroTitle: { fontFamily: fontFamily.extrabold, fontSize: 18, color: homeColors.text },
  heroSub: { fontFamily: fontFamily.medium, fontSize: 13, color: homeColors.text },
  list: { gap: 14 },
  group: { gap: 8 },
  groupTitle: { fontFamily: fontFamily.extrabold, fontSize: 15, color: colors.forest },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    ...elevation.card,
  },
  cardWarn: { backgroundColor: colors.amberSoft, borderColor: colors.amber },
  soluk: { opacity: 0.7, elevation: 0, shadowOpacity: 0 },
  titleSoluk: { fontFamily: fontFamily.medium },
  serit_uyari: { borderLeftWidth: 5, borderLeftColor: '#C77A00' },
  serit_su: { borderLeftWidth: 5, borderLeftColor: colors.water },
  serit_duyuru: { borderLeftWidth: 5, borderLeftColor: homeColors.tabSelected },
  serit_hava: { borderLeftWidth: 5, borderLeftColor: '#E39B1B' },
  yeniNokta: { width: 12, height: 12, borderRadius: 6, backgroundColor: homeColors.badge },
  temiz: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: radius.card,
    backgroundColor: colors.pistachio,
  },
  temizYazi: {
    flex: 1,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.body,
    color: colors.forest,
  },
  okunanDugme: {
    alignSelf: 'center',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  okunanYazi: { fontFamily: fontFamily.bold, fontSize: fontSize.small, color: colors.forest },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon_uyari: { backgroundColor: '#C77A00' },
  icon_su: { backgroundColor: colors.water },
  icon_duyuru: { backgroundColor: homeColors.tabSelected },
  icon_hava: { backgroundColor: '#E39B1B' },
  body: { flex: 1, gap: 2 },
  title: { fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.forest },
  date: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.textMuted },
});
