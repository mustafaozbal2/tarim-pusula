import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, Chip, colors, Durum, fontFamily, fontSize } from '@tarim/ui';
import type { FieldDto, IotOzetDto, SoilRowDto } from '../src/api/client';
import { Screen } from '../src/components/Screen';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { oneriYazi } from '../src/iot/model';
import { withDeadline } from '../src/load/deadline';
import { kv } from '../src/offline/kvStore';
import { api } from '../src/session';
import { FIELDS_CACHE, SELECTED } from '../src/today/load';

const METRIK: Record<string, string> = {
  'soil-moisture': 'Toprak nemi',
  'soil-temp': 'Toprak sıcaklığı',
  'air-temp': 'Hava sıcaklığı',
  rain: 'Yağış',
};
const pct = (v: number) => `%${(v * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`;
const deger = (m: string, v: number) =>
  m === 'soil-moisture'
    ? pct(v)
    : m === 'rain'
      ? `${v.toLocaleString('tr-TR')} mm`
      : `${v.toLocaleString('tr-TR')} °C`;
const yas = (iso: string) => {
  const dk = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  return dk < 60 ? `${dk} dk önce` : `${Math.round(dk / 60)} saat önce`;
};

/** Sensörden gelen nem ve sıcaklık, FAO-56 ile sulama önerisi, cihaz anahtarı (gerçek ya da sahte cihaz bağlamak için). */
export default function IotSulama() {
  const [field, setField] = useState<FieldDto | null>(null);
  const [soils, setSoils] = useState<SoilRowDto[]>([]);
  const [soil, setSoil] = useState<string | null>(null);
  const [d, setD] = useState<IotOzetDto | null | 'hata'>(null);
  const [anahtar, setAnahtar] = useState<{ id: string; secret: string } | null>(null);
  const [anahtarHata, setAnahtarHata] = useState(false);

  const yukle = useCallback(async (toprak: string | null) => {
    setD(null);
    try {
      const raw = await kv.get(FIELDS_CACHE);
      const fields = raw ? (JSON.parse(raw) as { fields: FieldDto[] }).fields : [];
      const chosen = await kv.get(SELECTED);
      const secili = fields.find((x) => x.id === chosen) ?? fields[0] ?? null;
      setField(secili);
      if (!secili) return setD('hata');
      const [ss, ozet] = await withDeadline(
        Promise.all([
          api.soils().catch(() => [] as SoilRowDto[]),
          api.iotOzet(secili.id, toprak ?? undefined),
        ]),
      );
      setSoils(ss);
      setD(ozet);
    } catch {
      setD('hata');
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void yukle(soil);
    }, [yukle, soil]),
  );

  const anahtarUret = (id: string) => {
    setAnahtarHata(false);
    api
      .cihazAnahtari(id)
      .then((r) => setAnahtar({ id: r.deviceId, secret: r.secret }))
      .catch(() => setAnahtarHata(true));
  };

  const o = d && d !== 'hata' ? oneriYazi(d.oneri) : null;
  const enBuyuk = d && d !== 'hata' ? Math.max(0.01, ...d.nemSeri.map((x) => x.nem)) : 1;

  return (
    <Screen title="Sensör ve sulama önerisi">
      {field ? <Text style={styles.baslik}>{field.name}</Text> : null}
      {d === null ? <Iskelet /> : null}
      {d === 'hata' ? <YuklemeHatasi onRetry={() => void yukle(soil)} /> : null}
      {d && d !== 'hata' ? (
        <>
          <Text style={styles.kucuk}>Toprak türü</Text>
          <View style={styles.sira}>
            {soils.map((s) => (
              <Chip
                key={s.key}
                label={s.nameTr}
                selected={soil === s.key}
                onPress={() => setSoil(s.key)}
              />
            ))}
          </View>
          {o ? (
            <Card style={[styles.kart, o.ton === 'uyari' ? styles.uyari : {}]} testID="iot-oneri">
              <Text style={styles.ad}>{o.baslik}</Text>
              <Text style={styles.govde}>{o.govde}</Text>
            </Card>
          ) : null}
          {d.cihazlar.length === 0 ? <Durum kind="bos" text="Bu tarlada sensör yok." /> : null}
          {d.cihazlar.map((c) => (
            <Card key={c.id} style={styles.kart} testID="iot-cihaz">
              <Text style={styles.ad}>{c.name}</Text>
              {Object.entries(c.son).map(([m, v]) => (
                <Text key={m} style={styles.govde}>
                  {METRIK[m] ?? m}: {deger(m, v.value)}{' '}
                  <Text style={styles.kucuk}>({yas(v.at)})</Text>
                </Text>
              ))}
              {Object.keys(c.son).length === 0 ? (
                <Text style={styles.kucuk}>Bu cihazdan henüz ölçüm gelmedi.</Text>
              ) : null}
              <Button
                label="Cihaz anahtarı oluştur"
                variant="secondary"
                onPress={() => anahtarUret(c.id)}
              />
            </Card>
          ))}
          {anahtarHata ? <Durum kind="hata" text="Anahtar üretilemedi. Tekrar deneyin." /> : null}
          {anahtar ? (
            <Card style={styles.kart} testID="iot-anahtar">
              <Text style={styles.ad}>Cihaz anahtarı (yalnız şimdi görünür)</Text>
              <Text style={styles.govde} selectable>
                Cihaz kimliği: {anahtar.id}
              </Text>
              <Text style={styles.govde} selectable>
                Anahtar: {anahtar.secret}
              </Text>
              <Text style={styles.kucuk}>
                Bunu cihazın yazılımına girin, kimseyle paylaşmayın. Yeni anahtar üretirseniz eskisi
                geçersiz olur.
              </Text>
            </Card>
          ) : null}
          {d.nemSeri.length ? (
            <Card style={styles.kart}>
              <Text style={styles.ad}>Son 48 saat toprak nemi</Text>
              <View style={styles.cubuklar}>
                {d.nemSeri.map((x) => (
                  <View
                    key={x.saat}
                    style={[styles.cubuk, { height: Math.max(3, (x.nem / enBuyuk) * 70) }]}
                  />
                ))}
              </View>
            </Card>
          ) : null}
          <Text style={styles.kucuk}>
            Yöntem: {d.kaynaklar.yontem}.
            {d.kaynaklar.toprak
              ? ` Toprak: ${d.kaynaklar.toprak.kaynak} (${d.kaynaklar.toprak.surum}).`
              : ''}
            {d.kaynaklar.bitki
              ? ` Bitki: ${d.kaynaklar.bitki.kaynak} (${d.kaynaklar.bitki.surum}).`
              : ''}
          </Text>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  baslik: { fontFamily: fontFamily.extrabold, fontSize: fontSize.title, color: colors.forest },
  kart: { gap: 4 },
  uyari: { borderColor: colors.brick, borderWidth: 1 },
  ad: { fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.forest },
  govde: { fontFamily: fontFamily.semibold, fontSize: fontSize.body, color: colors.forest },
  kucuk: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.textMuted },
  sira: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cubuklar: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 74 },
  cubuk: { flex: 1, backgroundColor: colors.water, borderRadius: 2 },
});
