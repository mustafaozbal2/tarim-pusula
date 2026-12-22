import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Card,
  colors,
  Durum,
  elevation,
  fontFamily,
  fontSize,
  radius,
  Rozet,
  Yayli,
} from '@tarim/ui';
import type { DailyDto } from '../src/api/client';
import { BilgiKarti } from '../src/components/BilgiKarti';
import { HavaIkon, type HavaIkonTuru } from '../src/components/HavaIkon';
import { Icon, type IconName } from '../src/components/Icon';
import { PaylasDugmesi } from '../src/components/PaylasDugmesi';
import { Screen } from '../src/components/Screen';
import { SunucuKarti } from '../src/components/SunucuKarti';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { Gokyuzu } from '../src/design/Gokyuzu';
import { Acilir, AcilirGovde, Sayi } from '../src/design/Hareket';
import { havaSahnesi } from '../src/design/havaSahne';
import { localIso, placeLine } from '../src/home/model';
import { useToday } from '../src/hooks/useToday';
import { tr } from '../src/i18n/tr';
import { uyariKarti } from '../src/paylas/paylas';
import { hedefRef } from '../src/tanitim/hedef';
import { donGorunumu, frostCardModel, weatherText } from '../src/today/model';
import { currentRows, forecastRows, gunAyrinti, gunYorumu } from '../src/today/weatherView';

const t = tr.weather;
const SAHNE = 430;

const IKON: Record<string, IconName> = {
  Hissedilen: 'people',
  Nem: 'drop',
  Rüzgâr: 'route',
  Yağış: 'drop',
};

function gunIkonu(d: DailyDto): HavaIkonTuru {
  if ((d.snowCm ?? 0) > 0) return 'kar';
  if ((d.precipMm ?? 0) >= 1) return 'yagmur';
  return (d.precipMm ?? 0) > 0 ? 'bulut' : 'gunes';
}

/**
 * Hava Durumu: seçili arazinin KOORDİNATI için tahmin. Üstte tarlanın o anki gökyüzü (GPU sahnesi), altında
 * günün tek cümlelik kararı, sonra 7 gün. Kaynak ve atıf Ayarlar > Hakkında > Kaynaklar'da (kural 6).
 */
export default function WeatherScreen() {
  const router = useRouter();
  const { data, state, reload } = useToday();
  const [secili, setSecili] = useState(-1);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  if (state !== 'ready' || !data) {
    return (
      <Screen title={t.title}>
        {state === 'loading' ? <Iskelet /> : null}
        {state === 'error' ? (
          <>
            <YuklemeHatasi onRetry={() => void reload()} />
            <SunucuKarti onRetry={() => void reload()} />
          </>
        ) : null}
        {state === 'empty' ? (
          <Durum
            kind="bos"
            text={`${tr.today.noField} ${tr.today.noFieldHint}`}
            action={{ label: tr.today.addField, onPress: () => router.push('/tarla-ekle') }}
          />
        ) : null}
      </Screen>
    );
  }
  const { field, today } = data;
  const w = today.weather;
  const frost = frostCardModel(today.frost);
  const showFrost = frost.kind === 'warning' || frost.kind === 'watch' || frost.kind === 'quiet';
  const warn = frost.kind === 'warning' || frost.kind === 'watch';
  const temp = w.current?.tempC;
  const gunler = (w.days ?? [w.today]).slice(0, 7);
  const days = forecastRows(gunler, localIso());
  const don = donGorunumu(today.frost.outlook, localIso());
  const donRiski = don.some((r) => r.tone === 'warning' || r.tone === 'watch');
  const enAz = Math.min(...gunler.map((g) => g.tMinC));
  const enCok = Math.max(...gunler.map((g) => g.tMaxC));
  const simdi = new Date();
  const saat = simdi.getHours() + simdi.getMinutes() / 60;
  const donListe = (
    <View style={styles.donList} testID="hava-don-gorunum">
      {don.map((r) => (
        <View key={r.key} style={styles.donRow} testID="hava-don-gun">
          <View style={{ flex: 1 }}>
            <Text style={styles.donDay}>{r.day}</Text>
            <Text
              style={[
                styles.small,
                r.tone === 'warning' && styles.donWarn,
                r.tone === 'watch' && styles.donWatch,
              ]}
            >
              {r.label}
            </Text>
            {r.note ? <Text style={styles.small}>{r.note}</Text> : null}
          </View>
          <Text style={styles.donTemp}>{r.temp}</Text>
        </View>
      ))}
      <Text style={styles.small}>{t.donNot}</Text>
    </View>
  );
  return (
    <Screen
      title={t.title}
      kahraman={{
        yukseklik: SAHNE + insets.top,
        zemin: (
          <Gokyuzu
            sahne={havaSahnesi(w.current?.weatherCode, simdi.getHours())}
            saat={saat}
            w={Math.min(width, 430)}
            h={SAHNE + insets.top}
          />
        ),
        on: (
          <View ref={hedefRef('hava.ozet')} style={styles.sahne} testID="hava-ozet">
            <Text style={styles.yer} numberOfLines={1}>
              {field.name}
            </Text>
            <Text style={styles.yerAlt}>{placeLine(field)}</Text>
            {temp === undefined ? (
              <Text style={styles.derece} testID="hava-sicaklik">
                --
              </Text>
            ) : (
              <Sayi
                deger={temp}
                bicim={(n) => `${Math.round(n)}°`}
                style={styles.derece}
                testID="hava-sicaklik"
              />
            )}
            <Text style={styles.durum}>{weatherText(w.current?.weatherCode)}</Text>
            <Text style={styles.uclar}>
              En düşük {Math.round(w.today.tMinC)}° En yüksek {Math.round(w.today.tMaxC)}°
            </Text>
          </View>
        ),
      }}
    >
      <Card style={styles.karar} testID="hava-karar">
        <Text style={styles.kararUst}>BUGÜN TARLADA</Text>
        <Text style={styles.kararYazi}>{gunYorumu(gunler[0]!)}</Text>
        <View ref={hedefRef('hava.simdi')} style={styles.olculer} testID="hava-simdi">
          {currentRows(w.current)
            .slice(1)
            .map((r) => (
              <View key={r.label} style={styles.olcu}>
                <Icon name={IKON[r.label] ?? 'sun'} size={20} color={colors.forest} />
                <Text style={styles.olcuDeger}>{r.value}</Text>
                <Text style={styles.olcuAd}>{r.label}</Text>
              </View>
            ))}
        </View>
      </Card>

      {showFrost ? (
        <Card
          ref={hedefRef('hava.don')}
          style={[styles.frost, warn && styles.warn]}
          testID="hava-don"
        >
          <View style={styles.frostHead}>
            <Icon name="warning" size={22} color={warn ? colors.amberText : colors.forest} />
            <Text style={[styles.frostBaslik, warn && styles.donWatch]} testID="hava-don-baslik">
              {frost.title}
            </Text>
          </View>
          <Text style={styles.small}>{frost.body}</Text>
          {warn ? (
            <PaylasDugmesi
              etiket="Komşuna haber ver"
              testID="hava-don-paylas"
              girdi={uyariKarti({
                baslik: frost.kind === 'warning' ? 'Don uyarısı' : 'Don ihtimali',
                yer: field.village ?? field.district ?? field.province,
                metin: `${frost.title}${today.frost.date ? ` (${today.frost.date.split('-').reverse().join('.')})` : ''}. ${frost.body} Bahçeni ve fidelerini korumaya al.`,
                kaynak: `${today.frost.source}, ${new Date(today.frost.fetchedAt).toLocaleDateString('tr-TR')}`,
              })}
            />
          ) : null}
          {'why' in frost && warn ? (
            <Acilir baslik="Neden?">
              <Text style={styles.small}>{frost.why}</Text>
            </Acilir>
          ) : null}
        </Card>
      ) : null}

      <View ref={hedefRef('hava.tahmin')} style={styles.gunler} testID="hava-tahmin">
        {days.map((d, i) => (
          <Gun
            key={d.key}
            ad={d.day}
            minMax={d.minMax}
            yagis={d.rain}
            gun={gunler[i]!}
            enAz={enAz}
            enCok={enCok}
            acik={secili === i}
            sec={() => setSecili(secili === i ? -1 : i)}
          />
        ))}
      </View>

      {don.length > 0 ? (
        <View ref={hedefRef('hava.don7')}>
          {donRiski ? (
            <Card style={{ gap: 10 }}>
              <Text style={styles.frostBaslik}>{t.donGorunum}</Text>
              {donListe}
            </Card>
          ) : (
            <Acilir baslik={t.donGorunum}>{donListe}</Acilir>
          )}
        </View>
      ) : null}

      <View ref={hedefRef('hava.su')} style={styles.water}>
        <Icon name="drop" size={20} color={colors.water} />
        <Text style={styles.waterText}>{t.et0}</Text>
        <Text style={styles.waterDeger}>
          {today.et0.mmPerDay.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} mm/gün
        </Text>
      </View>
      {w.sample ? (
        <View style={styles.sample} testID="hava-ornek">
          <Rozet label={tr.common.sampleData} />
        </View>
      ) : null}
      <BilgiKarti title={t.howTitle} lines={[...t.how]} testID="hava-nasil" />
    </Screen>
  );
}

/** Tek gün: haftanın en soğuk ve en sıcağına göre yerleşen sıcaklık çubuğu; dokununca ayrıntı açılır. */
function Gun({
  ad,
  minMax,
  yagis,
  gun,
  enAz,
  enCok,
  acik,
  sec,
}: {
  ad: string;
  minMax: string;
  yagis: string;
  gun: DailyDto;
  enAz: number;
  enCok: number;
  acik: boolean;
  sec: () => void;
}) {
  const boy = Math.max(1, enCok - enAz);
  const yagisli = (gun.precipMm ?? 0) > 0;
  return (
    <View style={acik && styles.gunAcik}>
      <Yayli
        olcek={0.985}
        accessibilityRole="button"
        accessibilityState={{ expanded: acik }}
        accessibilityLabel={`${ad} ${minMax}`}
        onPress={sec}
        style={styles.gun}
        testID="hava-gun"
      >
        <Text style={styles.gunAd} numberOfLines={1}>
          {ad}
        </Text>
        <View style={styles.gunIkon}>
          <HavaIkon tur={gunIkonu(gun)} size={28} />
          {yagisli ? <Text style={styles.gunYagis}>{yagis}</Text> : null}
        </View>
        <Text style={[styles.gunDerece, { color: colors.textMuted }]}>
          {Math.round(gun.tMinC)}°
        </Text>
        <View style={styles.cubuk}>
          <View
            style={[
              styles.cubukDolu,
              {
                left: `${((gun.tMinC - enAz) / boy) * 100}%`,
                right: `${((enCok - gun.tMaxC) / boy) * 100}%`,
                backgroundColor:
                  gun.tMaxC >= 30 ? '#F0944D' : gun.tMinC <= 2 ? '#5AA9D6' : '#4DB4B5',
              },
            ]}
          />
        </View>
        <Text style={styles.gunDerece}>{Math.round(gun.tMaxC)}°</Text>
      </Yayli>
      <AcilirGovde acik={acik}>
        <View style={styles.ayrinti} testID="hava-gun-ayrinti">
          <Text style={styles.ayrintiYorum} testID="hava-gun-yorum">
            {gunYorumu(gun)}
          </Text>
          {gunAyrinti(gun)
            .slice(2)
            .map((r) => (
              <View key={r.label} style={styles.ayrintiOge}>
                <Text style={styles.olcuDeger}>{r.value}</Text>
                <Text style={styles.olcuAd}>{r.label}</Text>
              </View>
            ))}
        </View>
      </AcilirGovde>
    </View>
  );
}

const GOLGE = {
  textShadowColor: 'rgba(5,30,45,0.45)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 12,
} as const;

const styles = StyleSheet.create({
  sahne: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 62 },
  yer: { fontFamily: fontFamily.extrabold, fontSize: 22, color: '#FFFFFF', ...GOLGE },
  yerAlt: { fontFamily: fontFamily.semibold, fontSize: 14, color: '#FFFFFF', ...GOLGE },
  derece: {
    fontFamily: fontFamily.medium,
    fontSize: 108,
    lineHeight: 122,
    letterSpacing: -6,
    marginLeft: 22,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
    ...GOLGE,
  },
  durum: { fontFamily: fontFamily.bold, fontSize: 18, color: '#FFFFFF', ...GOLGE },
  uclar: {
    fontFamily: fontFamily.semibold,
    fontSize: 15,
    color: '#FFFFFF',
    marginTop: 2,
    ...GOLGE,
  },
  karar: { gap: 6 },
  kararUst: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: colors.textMuted,
  },
  kararYazi: {
    fontFamily: fontFamily.extrabold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
    color: colors.ink,
  },
  olculer: { flexDirection: 'row', marginTop: 10 },
  olcu: { flex: 1, alignItems: 'flex-start', gap: 3 },
  olcuDeger: { fontFamily: fontFamily.extrabold, fontSize: 16, color: colors.ink },
  olcuAd: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.textMuted },
  gunler: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    paddingVertical: 6,
    ...elevation.card,
  },
  gun: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, minHeight: 52 },
  gunAcik: { backgroundColor: 'rgba(77,180,181,0.09)' },
  gunAd: { width: 92, fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.ink },
  gunIkon: { width: 44, alignItems: 'center' },
  gunYagis: { fontFamily: fontFamily.bold, fontSize: 12, lineHeight: 14, color: colors.water },
  gunDerece: {
    width: 34,
    textAlign: 'right',
    fontFamily: fontFamily.bold,
    fontSize: fontSize.body,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  cubuk: { flex: 1, height: 6, borderRadius: 3, backgroundColor: '#E3ECEB', overflow: 'hidden' },
  cubukDolu: { position: 'absolute', top: 0, bottom: 0, borderRadius: 3 },
  ayrinti: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12, padding: 16, paddingTop: 2 },
  ayrintiYorum: {
    width: '100%',
    fontFamily: fontFamily.bold,
    fontSize: fontSize.body,
    color: colors.water,
  },
  ayrintiOge: { width: '50%', gap: 1 },
  donList: { gap: 12 },
  donRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  donDay: { fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.ink },
  donTemp: { fontFamily: fontFamily.semibold, fontSize: fontSize.small, color: colors.textMuted },
  donWarn: { color: colors.brick, fontFamily: fontFamily.bold },
  donWatch: { color: colors.amberText },
  frost: { gap: 8 },
  frostHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  frostBaslik: { flex: 1, fontFamily: fontFamily.extrabold, fontSize: 18, color: colors.ink },
  warn: { backgroundColor: colors.amberSoft },
  water: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: radius.card,
    backgroundColor: colors.waterSoft,
  },
  waterText: { flex: 1, fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.water },
  waterDeger: { fontFamily: fontFamily.extrabold, fontSize: 16, color: colors.water },
  sample: { flexDirection: 'row' },
  small: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.small,
    lineHeight: 19,
    color: colors.textMuted,
  },
});
