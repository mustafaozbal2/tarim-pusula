import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, Chip, colors, Durum, fontFamily, fontSize } from '@tarim/ui';
import type { FieldDto, IotOzetDto, SoilRowDto } from '../src/api/client';
import { Screen } from '../src/components/Screen';
import { Acilir } from '../src/design/Hareket';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { CihazOlcumleri } from '../src/iot/CihazOlcumleri';
import { oneriYazi } from '../src/iot/model';
import { VeriGonderme } from '../src/iot/VeriGonderme';
import { withDeadline } from '../src/load/deadline';
import { kv } from '../src/offline/kvStore';
import { api } from '../src/session';
import { FIELDS_CACHE, SELECTED } from '../src/today/load';

/** Sensörden gelen nem ve sıcaklık, FAO-56 ile sulama önerisi, cihaz anahtarı. */
export default function IotSulama() {
  const router = useRouter();
  const [field, setField] = useState<FieldDto | null>(null);
  const [soils, setSoils] = useState<SoilRowDto[]>([]);
  const [soil, setSoil] = useState<string | null>(null);
  const [d, setD] = useState<IotOzetDto | null | 'hata'>(null);
  const [anahtar, setAnahtar] = useState<{ id: string; secret: string; kod: string } | null>(null);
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
      .then((r) => setAnahtar({ id: r.deviceId, secret: r.secret, kod: r.olcumKodu }))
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
          {o ? (
            <Card style={[styles.kart, o.ton === 'uyari' ? styles.uyari : {}]} testID="iot-oneri">
              <Text style={styles.ad}>{o.baslik}</Text>
              <Text style={styles.govde}>{o.govde}</Text>
            </Card>
          ) : null}
          {d.cihazlar.length === 0 ? (
            <Button
              label="Cihaz ekle"
              onPress={() =>
                router.push({ pathname: '/cihaz-ekle', params: { fieldId: field?.id } })
              }
            />
          ) : null}
          {d.cihazlar.map((c) => (
            <Card key={c.id} style={styles.kart} testID="iot-cihaz">
              <CihazOlcumleri c={c} />
              <Button
                label="Bağlantı bilgisi oluştur"
                variant="secondary"
                onPress={() => anahtarUret(c.id)}
              />
            </Card>
          ))}
          {anahtarHata ? <Durum kind="hata" text="Anahtar üretilemedi. Tekrar deneyin." /> : null}
          {anahtar ? (
            <Card style={styles.kart} testID="iot-anahtar">
              <Text style={styles.ad}>Bağlantı bilgisi (yalnız şimdi görünür)</Text>
              <Text style={styles.kucuk}>
                Aşağıdaki gönderme kodunu cihazın ayarına yaz. Yeni kod üretirsen eskisi geçersiz
                olur. İmzalı gönderen kendi yazılımın için anahtar:
              </Text>
              <Text style={styles.kucuk} selectable>
                {anahtar.secret}
              </Text>
            </Card>
          ) : null}
          <VeriGonderme bilgi={anahtar ? { cihazId: anahtar.id, kod: anahtar.kod } : undefined} />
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
          <Acilir baslik="Toprağını seç">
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
          </Acilir>
          <Acilir baslik="Nasıl hesaplandı?">
            <Text style={styles.kucuk}>
              Yöntem: {d.kaynaklar.yontem}.
              {d.kaynaklar.toprak
                ? ` Toprak: ${d.kaynaklar.toprak.kaynak} (${d.kaynaklar.toprak.surum}).`
                : ''}
              {d.kaynaklar.bitki
                ? ` Bitki: ${d.kaynaklar.bitki.kaynak} (${d.kaynaklar.bitki.surum}).`
                : ''}
            </Text>
          </Acilir>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  baslik: { fontFamily: fontFamily.extrabold, fontSize: fontSize.title, color: colors.ink },
  kart: { gap: 4 },
  uyari: { backgroundColor: colors.brickSoft },
  ad: { fontFamily: fontFamily.extrabold, fontSize: 19, color: colors.ink },
  govde: { fontFamily: fontFamily.semibold, fontSize: fontSize.body, color: colors.ink },
  kucuk: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.textMuted },
  sira: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cubuklar: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 74 },
  cubuk: { flex: 1, backgroundColor: colors.water, borderRadius: 2 },
});
