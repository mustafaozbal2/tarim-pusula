import { hedefRef } from '../../src/tanitim/hedef';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Chip, colors, elevation, fontFamily, radius, Yayli } from '@tarim/ui';
import type { MarketPlaceDto } from '../../src/api/client';
import { Icon } from '../../src/components/Icon';
import { ImageSlot } from '../../src/components/ImageSlot';
import { Liste, ListeSatiri } from '../../src/components/Gorsel';
import { Screen } from '../../src/components/Screen';
import { Iskelet, YuklemeHatasi } from '../../src/components/Yukleme';
import { Acilir, AcilirGovde, Ok, Sayi } from '../../src/design/Hareket';
import { IMAGE_IS_PLACEHOLDER } from '../../src/imageStatus.generated';
import { tr } from '../../src/i18n/tr';
import { chooseMarketPlace, loadMarket, type MarketResult } from '../../src/market/load';
import {
  changeArrow,
  dayText,
  directionsUrl,
  distanceText,
  hasSource,
  netText,
  pickCurrent,
  productImageName,
  sourceLine,
  tl,
  trendText,
} from '../../src/market/model';
import { kv } from '../../src/offline/kvStore';
import { api } from '../../src/session';
import { clock } from '../../src/today/model';

const t = tr.market;

function ChangeArrow({ p }: { p: MarketPlaceDto }) {
  // Yön bilinmiyorsa ok gösterilmez; "eğilim için yeterli veri yok" satırı zaten söylüyor.
  if (p.trend.direction !== 'up' && p.trend.direction !== 'down' && p.trend.direction !== 'flat') {
    return null;
  }
  const a = changeArrow(p.trend);
  const icon = a.dir === 'up' ? 'arrowUp' : a.dir === 'down' ? 'arrowDown' : 'arrowFlat';
  const color = a.dir === 'up' ? colors.forest : a.dir === 'down' ? colors.brick : colors.textMuted;
  return (
    <View style={styles.arrow} testID="pazar-ok" accessibilityLabel={a.text}>
      <Icon name={icon} size={18} color={color} />
      <Text style={[styles.arrowText, { color }]}>{a.text}</Text>
    </View>
  );
}

export default function MarketScreen() {
  const [res, setRes] = useState<MarketResult | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [acik, setAcik] = useState<string | null>(null);

  const load = useCallback(async (pick?: string) => {
    try {
      setRes(await loadMarket(api, kv, pick));
      setState('ready');
    } catch {
      setState('error');
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (state !== 'ready' || !res) {
    return (
      <Screen title={t.title}>
        {state === 'error' ? <YuklemeHatasi onRetry={() => void load()} /> : <Iskelet />}
      </Screen>
    );
  }

  const places = (res.data?.places ?? []).filter(hasSource);
  const national = (res.data?.national ?? []).filter(hasSource);
  const pick = res.data
    ? pickCurrent(res.data, res.fieldProvince, res.chosenPlaceId)
    : { place: null, basis: 'yok' as const };
  const cur = pick.place;
  const cropIndex = Math.max(
    0,
    res.crops.findIndex((c) => c.id === res.cropId),
  );
  const choose = async (id: string | null) => {
    await chooseMarketPlace(kv, id);
    setRes({ ...res, chosenPlaceId: id });
  };

  const tumYerler = [...places, ...national];
  return (
    <Screen title={t.title}>
      <Serit ref_={hedefRef('pazar.urun')}>
        {res.crops.map((c) => (
          <Chip
            key={c.id}
            label={c.name}
            selected={c.id === res.cropId}
            onPress={() => void load(c.id)}
          />
        ))}
      </Serit>

      {cur ? (
        <Card ref={hedefRef('pazar.fiyat')} style={styles.anaKart}>
          <View style={styles.head}>
            {IMAGE_IS_PLACEHOLDER[productImageName(cropIndex)] ? (
              // Ürün fotoğrafı henüz yok: "Resim N" yer tutucusu yerine yaprak simgesi.
              <View style={[styles.product, styles.productIcon]} testID="pazar-urun-gorsel">
                <Icon name="leaf" size={32} color={colors.forest} />
              </View>
            ) : (
              <ImageSlot
                name={productImageName(cropIndex)}
                label={res.data?.cropName ?? ''}
                style={styles.product}
                testID="pazar-urun-gorsel"
              />
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.urunAd}>{res.data?.cropName}</Text>
              <Text style={styles.small} testID="pazar-konum">
                {cur.name}
              </Text>
            </View>
            <ChangeArrow p={cur} />
          </View>
          <View style={styles.fiyatSatir}>
            <Sayi deger={cur.price} bicim={tl} style={styles.price} testID="pazar-fiyat" />
            <Text style={styles.birim}>/ {t.unit}</Text>
          </View>
          <Aralik p={cur} />
          <Text style={styles.trend} testID="pazar-trend">
            {trendText(cur.trend)}
          </Text>
          {cur.stale ? <Text style={styles.stale}>{t.stale}</Text> : null}
          <Text style={styles.kunye} testID="pazar-kaynak">
            {sourceLine(cur)}
          </Text>
        </Card>
      ) : (
        <Card style={styles.yok}>
          <Icon name="chart" size={30} color={colors.textMuted} />
          <Text style={styles.urunAd} testID="pazar-yok">
            {t.noPrice}
          </Text>
        </Card>
      )}

      {tumYerler.length > 0 ? (
        <>
          <Text style={styles.section}>{t.sellPlaceTitle}</Text>
          <Serit ref_={hedefRef('pazar.yer')} testID="pazar-satis-yeri">
            <Chip
              label={res.fieldProvince ?? t.myField}
              selected={res.chosenPlaceId === null}
              onPress={() => void choose(null)}
            />
            {tumYerler.map((p) => (
              <Chip
                key={p.placeId}
                label={p.name}
                selected={res.chosenPlaceId === p.placeId}
                onPress={() => void choose(p.placeId)}
              />
            ))}
          </Serit>
          {pick.basis === 'en-yeni-kayit' ? (
            <Text style={styles.small} testID="pazar-konum-neden">
              {t.basisLatest}
            </Text>
          ) : null}
        </>
      ) : null}

      {places.length > 0 ? <Text style={styles.section}>{t.whereTitle}</Text> : null}
      {places.map((p) => (
        <PlaceCard
          key={p.placeId}
          p={p}
          open={acik === p.placeId}
          onWhy={() => setAcik(acik === p.placeId ? null : p.placeId)}
        />
      ))}

      {national.length > 0 ? (
        <>
          <Text style={styles.section}>{t.nationalTitle}</Text>
          <Liste ikonsuz>
            {national.map((p) => (
              <ListeSatiri
                key={p.placeId}
                title={p.name}
                alt={`${p.stale ? `${t.stale} · ` : ''}${sourceLine(p)}`}
                sag={<Text style={styles.placePrice}>{tl(p.price)}</Text>}
              />
            ))}
          </Liste>
        </>
      ) : null}

      {cur ? (
        <Acilir baslik={t.netWhy}>
          <Text style={styles.small}>
            {t.netWhyBody}
            {places[0] ? ` ${places[0].net.assumptions.join('. ')}.` : ''}
          </Text>
        </Acilir>
      ) : null}
      {res.offline ? <Text style={styles.small}>{t.offline}</Text> : null}
      {res.at ? (
        <Text style={styles.kunye} ref={hedefRef('pazar.guncelleme')} testID="pazar-guncelleme">
          {t.lastUpdate}: {clock(res.at)}
        </Text>
      ) : null}
    </Screen>
  );
}

/** Kenardan kenara kayan seçenek şeridi. */
function Serit({
  children,
  ref_,
  testID,
}: {
  children: ReactNode;
  ref_: ReturnType<typeof hedefRef>;
  testID?: string;
}) {
  return (
    <View ref={ref_} testID={testID} style={styles.serit}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.seritIc}
      >
        {children}
      </ScrollView>
    </View>
  );
}

/** En düşük – en yüksek çubuğu; nokta son fiyatın yeridir. Alt ve üst aynıysa çizilmez. */
function Aralik({ p }: { p: MarketPlaceDto }) {
  if (!(p.priceMax > p.priceMin)) return null;
  const yer = Math.min(1, Math.max(0, (p.price - p.priceMin) / (p.priceMax - p.priceMin)));
  return (
    <View
      style={styles.aralik}
      accessibilityLabel={`${t.range}: ${tl(p.priceMin)} - ${tl(p.priceMax)}`}
    >
      <Text style={styles.kunye}>{tl(p.priceMin)}</Text>
      <View style={styles.aralikCizgi}>
        <View style={[styles.aralikNokta, { left: `${yer * 100}%` }]} />
      </View>
      <Text style={styles.kunye}>{tl(p.priceMax)}</Text>
    </View>
  );
}

/** Satış yeri: ad, mesafe, fiyat ve yol tarifi; ayrıntı dokununca açılır. */
function PlaceCard({ p, open, onWhy }: { p: MarketPlaceDto; open: boolean; onWhy: () => void }) {
  const net = netText(p.net);
  const dist = distanceText(p);
  const canRoute = typeof p.lat === 'number' && typeof p.lon === 'number';
  return (
    <View style={styles.place} ref={hedefRef('pazar.yerler')}>
      <Yayli
        olcek={0.985}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${p.name}. ${tl(p.price)}. Ayrıntı`}
        onPress={onWhy}
        style={styles.placeTop}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.placeName} testID={`pazar-yer-${p.placeId}`}>
            {p.name}
          </Text>
          {dist ? <Text style={styles.small}>{dist}</Text> : null}
        </View>
        <Text style={styles.placePrice}>{tl(p.price)}</Text>
        <Ok acik={open} />
      </Yayli>
      <View style={styles.netSatir}>
        <Text style={styles.small}>{t.netTitle}</Text>
        <Text style={net ? styles.net : styles.small} testID={`pazar-net-${p.placeId}`}>
          {net ?? t.netNone}
        </Text>
      </View>
      <AcilirGovde acik={open}>
        <View style={styles.ayrinti}>
          <Text style={styles.small}>{p.product}</Text>
          <Text style={styles.small}>
            {trendText(p.trend)}
            {p.stale ? ` · ${t.stale}` : ''}
          </Text>
          <Text style={styles.small}>
            {sourceLine(p)} ({dayText(p.date)})
          </Text>
          {canRoute ? null : <Text style={styles.small}>{t.noCoords}</Text>}
        </View>
      </AcilirGovde>
      {canRoute ? (
        <Button
          label={t.directions}
          variant="secondary"
          style={{ marginHorizontal: 16 }}
          testID={`pazar-yol-${p.placeId}`}
          onPress={() => void Linking.openURL(directionsUrl(Platform.OS, p.lat!, p.lon!, p.name))}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  serit: { marginHorizontal: -16 },
  seritIc: { paddingHorizontal: 16, paddingVertical: 4, gap: 8 },
  anaKart: { gap: 10, padding: 20 },
  head: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  product: { width: 60, height: 60, borderRadius: 19 },
  productIcon: {
    backgroundColor: colors.pistachio,
    alignItems: 'center',
    justifyContent: 'center',
  },
  urunAd: {
    fontFamily: fontFamily.extrabold,
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  small: { fontFamily: fontFamily.semibold, fontSize: 14, lineHeight: 20, color: colors.textMuted },
  kunye: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.textMuted },
  fiyatSatir: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  price: {
    fontFamily: fontFamily.extrabold,
    fontSize: 56,
    lineHeight: 66,
    letterSpacing: -2.4,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  birim: { fontFamily: fontFamily.semibold, fontSize: 17, color: colors.textMuted },
  trend: { fontFamily: fontFamily.bold, fontSize: 14, color: colors.pistachioText },
  stale: { fontFamily: fontFamily.bold, fontSize: 13, color: colors.amberText },
  aralik: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  aralikCizgi: { flex: 1, height: 6, borderRadius: 3, backgroundColor: '#D5E8E5' },
  aralikNokta: {
    position: 'absolute',
    top: -4,
    marginLeft: -7,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: colors.forest,
    ...elevation.card,
  },
  yok: { alignItems: 'center', gap: 10, paddingVertical: 28 },
  section: {
    fontFamily: fontFamily.extrabold,
    fontSize: 20,
    letterSpacing: -0.4,
    color: colors.ink,
    marginTop: 6,
  },
  place: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    paddingBottom: 16,
    gap: 10,
    ...elevation.card,
  },
  placeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  placeName: { fontFamily: fontFamily.extrabold, fontSize: 17, color: colors.ink },
  placePrice: { fontFamily: fontFamily.extrabold, fontSize: 21, color: colors.ink },
  netSatir: { paddingHorizontal: 16 },
  net: { fontFamily: fontFamily.extrabold, fontSize: 18, color: colors.water },
  ayrinti: { gap: 4, paddingHorizontal: 16 },
  arrow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  arrowText: { fontFamily: fontFamily.extrabold, fontSize: 14 },
});
