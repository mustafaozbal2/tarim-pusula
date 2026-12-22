import { hedefRef } from '../src/tanitim/hedef';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import {
  Button,
  Card,
  Chip,
  colors,
  Durum,
  fontFamily,
  fontSize,
  homeColors,
  Yayli,
} from '@tarim/ui';
import { Acilir, AcilirGovde } from '../src/design/Hareket';
import type { CalendarDto, PlanUrunuDto, UretimPlanlamaDto } from '../src/api/client';
import { Bolum, IkonKart, KartIzgara } from '../src/components/Gorsel';
import { Icon } from '../src/components/Icon';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { withDeadline } from '../src/load/deadline';
import { Screen } from '../src/components/Screen';
import { loadCalendar } from '../src/calendar/load';
import { loadNdvi, type NdviResult } from '../src/ndvi/load';
import { latestPoint, sourceLine, trendText } from '../src/ndvi/model';
import { rangeText } from '../src/calendar/model';
import { tr } from '../src/i18n/tr';
import { kv } from '../src/offline/kvStore';
import { api } from '../src/session';

const t = tr.plan;

type Suzgec = 'hepsi' | 'bolgem' | 'acik';

const SINYAL: Record<PlanUrunuDto['sinyal'], { yazi: string; zemin: string; renk: string }> = {
  'acik-buyuyor': { yazi: 'Açık büyüyor', zemin: colors.brickSoft, renk: colors.brick },
  acik: { yazi: 'Ülkede açık var', zemin: colors.amberSoft, renk: colors.amberText },
  dengede: { yazi: 'Dengede', zemin: colors.card, renk: colors.forest },
  fazla: { yazi: 'Ülkede fazla var', zemin: colors.waterSoft, renk: colors.water },
  bilinmiyor: { yazi: 'Yeterlilik verisi yok', zemin: colors.card, renk: colors.textMuted },
};

const ton = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} milyon ton`
    : `${Math.round(n).toLocaleString('tr-TR')} ton`;

/**
 * Üretim planlaması: Türkiye'de hangi üründe açık, hangisinde fazla var (TÜİK yeterlilik), 2025'te üretim nasıl
 * değişti (Bakanlık/TÜİK nihai), ve bölgenizin resmî ürün deseni (havza). Alttan seçili arazinin sıradaki işleri.
 * Uydu tahmini kullanılmaz; her sayı resmî kaynaklıdır. Tarla bazında karar için Ne Eksem?.
 */
export default function PlanScreen() {
  const router = useRouter();
  const [res, setRes] = useState<{ name: string; cal: CalendarDto } | null | undefined | 'error'>(
    undefined,
  );
  const [pl, setPl] = useState<UretimPlanlamaDto | null | 'error'>(null);
  const [suzgec, setSuzgec] = useState<Suzgec>('hepsi');
  const [uydu, setUydu] = useState<NdviResult | null | 'yok'>(null);
  const load = useCallback(() => {
    setRes(undefined);
    setPl(null);
    void withDeadline(loadCalendar(api, kv))
      .then((r) => setRes(r ? { name: r.field.name, cal: r.data } : null))
      .catch(() => setRes('error'));
    // Uydu: seçili tarlanın Sentinel-2 yeşillik eğilimi (tarla sağlığı; ürün/alan tahmini değil).
    void withDeadline(loadNdvi(api, kv))
      .then((r) => setUydu(r ?? 'yok'))
      .catch(() => setUydu('yok'));
    void withDeadline(api.uretimPlanlama())
      .then(setPl)
      .catch(() => setPl('error'));
  }, []);
  useFocusEffect(load);
  const plan = res === 'error' ? null : res;
  const events = (plan?.cal.events ?? []).filter((e) => !e.needsBadge);
  const p = pl === 'error' ? null : pl;
  const urunler = (p?.urunler ?? []).filter((u) =>
    suzgec === 'bolgem'
      ? u.bolgemde === true
      : suzgec === 'acik'
        ? u.sinyal === 'acik' || u.sinyal === 'acik-buyuyor'
        : true,
  );

  return (
    <Screen title={t.title}>
      {pl === null ? <Iskelet /> : null}
      {pl === 'error' ? <YuklemeHatasi onRetry={load} /> : null}
      {p?.bolge ? (
        <Card style={styles.kart} ref={hedefRef('plan.bolge')}>
          <Text style={styles.ad}>{p.bolge.ilce ?? p.bolge.il} için desteklenen ürünler</Text>
          {p.bolge.havzaUrunleri.length ? (
            <Text style={styles.body}>{p.bolge.havzaUrunleri.map((u) => u.ad).join(', ')}</Text>
          ) : (
            <Text style={styles.small}>Bu ilçe için havza ürün deseni kaydı bulunamadı.</Text>
          )}
        </Card>
      ) : null}
      {p?.not ? <Durum kind="bos" text={p.not} /> : null}
      {p ? (
        <>
          <View style={styles.chipler} ref={hedefRef('plan.suzgec')}>
            <Chip
              label="Tüm ürünler"
              selected={suzgec === 'hepsi'}
              onPress={() => setSuzgec('hepsi')}
            />
            {p.bolge?.havzaUrunleri.length ? (
              <Chip
                label="Bölgemde"
                selected={suzgec === 'bolgem'}
                onPress={() => setSuzgec('bolgem')}
              />
            ) : null}
            <Chip
              label="Ülkede açık var"
              selected={suzgec === 'acik'}
              onPress={() => setSuzgec('acik')}
            />
          </View>
          <View style={styles.liste} ref={hedefRef('plan.urunler')}>
            {urunler.length === 0 ? <Durum kind="bos" text="Bu süzgece uyan ürün yok." /> : null}
            {urunler.map((u) => (
              <UrunKarti key={u.urunTuik} u={u} />
            ))}
          </View>
          <Button label="Tarlama ne ekeyim?" onPress={() => router.push('/ne-eksem')} />
          <Acilir baslik="Bu sayılar nereden?">
            <Text style={styles.small}>
              Yeterlilik, ülkenin ihtiyacının ne kadarını kendisinin ürettiğidir. Hepsi resmî
              istatistiktir; tahmin ya da uydu verisi değildir.
            </Text>
            {p.bolge?.havzaKaynak ? (
              <Text style={styles.small}>Desteklenen ürünler: {p.bolge.havzaKaynak}</Text>
            ) : null}
            {p.kaynaklar.map((k) => (
              <Text
                key={k.ad}
                style={styles.small}
                onPress={
                  k.url.startsWith('https://') ? () => void Linking.openURL(k.url) : undefined
                }
              >
                {k.ne}: {k.ad}
                {k.tarih ? `, ${k.tarih}` : ''}
              </Text>
            ))}
          </Acilir>
        </>
      ) : null}

      {uydu && uydu !== 'yok' && uydu.data.kind === 'series' ? (
        <Bolum title={`${uydu.field.name}: uydudan yeşillik`}>
          <Card style={styles.kart} testID="plan-uydu" ref={hedefRef('plan.uydu')}>
            <Text style={styles.body}>
              Son yeşillik değeri {latestPoint(uydu.data)?.value ?? '-'} (
              {latestPoint(uydu.data)?.date ?? ''})
            </Text>
            <Text style={styles.small}>
              {trendText(uydu.data).title ? `${trendText(uydu.data).title}. ` : ''}
              {trendText(uydu.data).body}
            </Text>
            {uydu.data.sample ? (
              <Text style={styles.small}>Örnek veri: gerçek uydu verisi değildir.</Text>
            ) : null}
            {sourceLine(uydu.data) ? (
              <Text style={styles.kaynak}>{sourceLine(uydu.data)}</Text>
            ) : null}
            <Button
              label="Yeşillik eğrisini aç"
              variant="secondary"
              onPress={() => router.push('/ndvi')}
            />
          </Card>
        </Bolum>
      ) : null}

      {res === undefined ? <Iskelet /> : null}
      {res === 'error' ? <YuklemeHatasi onRetry={load} /> : null}
      {res === null ? <Durum kind="bos" text={t.noField} /> : null}
      {plan ? (
        <>
          <Bolum title={`${plan.name}: ${t.next}`}>
            {events.length === 0 ? <Durum kind="bos" text={t.noEvents} /> : null}
            {events.map((e) => (
              <Card
                key={`${e.templateId}-${e.start}`}
                style={styles.card}
                ref={hedefRef('plan.is')}
                testID="plan-is"
              >
                <View style={styles.dot}>
                  <Icon name="calendar" size={20} color="#FFFFFF" />
                </View>
                <View style={styles.text}>
                  <Text style={styles.when}>{rangeText(e)}</Text>
                  <Text style={styles.body}>{e.title}</Text>
                  <Text style={styles.small}>{e.source}</Text>
                </View>
              </Card>
            ))}
          </Bolum>
          <KartIzgara>
            <IkonKart
              icon="chart"
              title={t.market}
              hint={t.marketHint}
              onPress={() => router.push('/pazar')}
            />
            <IkonKart
              icon="calendar"
              title={t.calendar}
              hint={t.calendarHint}
              onPress={() => router.push('/takvim')}
            />
          </KartIzgara>
        </>
      ) : null}
    </Screen>
  );
}

/** Ürün satırı: ad, durum ve yeterlilik çubuğu; sayılar ve açıklama dokununca. */
function UrunKarti({ u }: { u: PlanUrunuDto }) {
  const [acik, setAcik] = useState(false);
  const s = SINYAL[u.sinyal];
  return (
    <Card testID={`plan-urun-${u.cropIds[0]}`}>
      <Yayli
        olcek={0.985}
        accessibilityRole="button"
        accessibilityState={{ expanded: acik }}
        onPress={() => setAcik((a) => !a)}
        style={styles.kart}
      >
        <View style={styles.satir}>
          <Text style={[styles.ad, { flex: 1 }]}>{u.ad}</Text>
          <View style={[styles.etiket, { backgroundColor: s.zemin }]}>
            <Text style={[styles.etiketYazi, { color: s.renk }]}>{s.yazi}</Text>
          </View>
        </View>
        {u.yeterlilikPct !== null ? (
          <View style={styles.satir}>
            <View style={styles.cubuk}>
              <View
                style={[
                  styles.cubukDolu,
                  { width: `${Math.min(100, u.yeterlilikPct)}%`, backgroundColor: s.renk },
                ]}
              />
            </View>
            <Text style={styles.oran}>%{Math.round(u.yeterlilikPct)}</Text>
          </View>
        ) : null}
      </Yayli>
      <AcilirGovde acik={acik}>
        <View style={{ gap: 4, paddingTop: 10 }}>
          <Text style={styles.body}>
            2025: {ton(u.uretim2025)} (
            <Text style={{ color: u.degisimPct < 0 ? colors.brick : colors.forest }}>
              {u.degisimPct > 0 ? '+' : u.degisimPct < 0 ? '−' : ''}%
              {Math.abs(u.degisimPct).toLocaleString('tr-TR')}
            </Text>
            )
          </Text>
          <Text style={styles.small}>{u.aciklama}</Text>
          {u.bolgemde ? <Text style={styles.bolgem}>Bölgende destekleniyor</Text> : null}
        </View>
      </AcilirGovde>
    </Card>
  );
}

const styles = StyleSheet.create({
  cubuk: { flex: 1, height: 8, borderRadius: 4, backgroundColor: '#E3ECEB', overflow: 'hidden' },
  cubukDolu: { height: 8, borderRadius: 4 },
  oran: {
    minWidth: 48,
    textAlign: 'right',
    fontFamily: fontFamily.extrabold,
    fontSize: 16,
    color: colors.ink,
  },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  kart: { gap: 10 },
  liste: { gap: 8 },
  chipler: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  satir: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  etiket: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  etiketYazi: { fontFamily: fontFamily.extrabold, fontSize: fontSize.small },
  ad: { fontFamily: fontFamily.extrabold, fontSize: 17, color: colors.ink },
  bolgem: { fontFamily: fontFamily.bold, fontSize: fontSize.small, color: colors.forest },
  kaynak: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.textMuted },
  dot: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: homeColors.tabSelected,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  when: { fontFamily: fontFamily.extrabold, fontSize: fontSize.small, color: colors.ink },
  body: { fontFamily: fontFamily.semibold, fontSize: fontSize.body, color: colors.ink },
  small: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 20, color: colors.textMuted },
});
