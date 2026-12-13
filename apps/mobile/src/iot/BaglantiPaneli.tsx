import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Button, Card, colors, fontFamily, fontSize } from '@tarim/ui';
import { SITE_ADRESI } from '../home/cizim';
import { expoLocation } from '../location/expoLocation';
import { api, currentApiUrl } from '../session';
import { imzaliIstek, type IotOlcum } from './imza';
import { olcumYasi } from './model';

/** Takip açıkken telefonun konumu bu aralıkla gönderilir (sunucu sınırı dakikada 30 istek). */
const TAKIP_MS = 20_000;
const DURUM_MS = 5_000;

type Son = Record<string, { value: number; at: string }>;

/**
 * Cihaz eklendikten sonra bağlantının gerçekten çalıştığını gösterir:
 * 1) Sunucudan cihazın son verisi 5 sn'de bir okunur: "Bekleniyor" ya da "Bağlandı".
 * 2) "Bu telefonla dene": telefon, cihazın kimliği ve anahtarıyla imzalı konum gönderir (gerçek cihazla aynı yol).
 * 3) "Telefonu takip cihazı yap": eski bir telefon traktöre ya da drone'a bağlanırsa konumu 20 sn'de bir gider.
 */
export function BaglantiPaneli({
  fieldId,
  cihazId,
  anahtar,
}: {
  fieldId: string;
  cihazId: string;
  anahtar: string;
}) {
  const [son, setSon] = useState<Son>({});
  const [mesaj, setMesaj] = useState<string | null>(null);
  const [takip, setTakip] = useState(false);
  const [mesgul, setMesgul] = useState(false);
  const canli = useRef(true);

  const durumOku = useCallback(async () => {
    const o = await api.iotOzet(fieldId).catch(() => null);
    const c = o?.cihazlar.find((x) => x.id === cihazId);
    if (c && canli.current) setSon(c.son);
  }, [fieldId, cihazId]);

  useEffect(() => {
    canli.current = true;
    void durumOku();
    const t = setInterval(() => void durumOku(), DURUM_MS);
    return () => {
      canli.current = false;
      clearInterval(t);
    };
  }, [durumOku]);

  const gonder = useCallback(async () => {
    const izin = await expoLocation.requestPermission().catch(() => 'denied' as const);
    if (izin !== 'granted') {
      setMesaj('Konum izni verilmedi. Ayarlardan konum iznini açıp yeniden dene.');
      return false;
    }
    const p = await expoLocation.currentPosition().catch(() => null);
    const adres = await currentApiUrl();
    if (!p || !adres) {
      setMesaj('Konum alınamadı. Açık havada yeniden dene.');
      return false;
    }
    const at = new Date().toISOString();
    const olcumler: IotOlcum[] = [
      { at, metric: 'lat', value: Number(p.lat.toFixed(6)) },
      { at, metric: 'lon', value: Number(p.lon.toFixed(6)) },
    ];
    const istek = imzaliIstek(cihazId, anahtar, olcumler, Date.now());
    const r = await fetch(`${adres.replace(/\/$/, '')}/iot/olcum`, {
      method: 'POST',
      headers: istek.headers,
      body: istek.body,
    }).catch(() => null);
    if (!r?.ok) {
      setMesaj(
        r?.status === 401
          ? 'Telefonun saati yanlış ya da anahtar hatalı. Saat ayarını otomatik yapıp yeniden dene.'
          : 'İnternet yok ya da sunucu yanıt vermedi. Yeniden dene.',
      );
      return false;
    }
    setMesaj('Konum cihaz adına gönderildi. Bağlantı çalışıyor.');
    await durumOku();
    return true;
  }, [cihazId, anahtar, durumOku]);

  useEffect(() => {
    if (!takip) return;
    const t = setInterval(() => void gonder(), TAKIP_MS);
    return () => clearInterval(t);
  }, [takip, gonder]);

  const anlar = Object.values(son).map((v) => v.at);
  const enSon = anlar.sort().at(-1);
  return (
    <Card style={styles.kart} testID="cihaz-baglanti-durumu">
      <View style={[styles.durum, enSon ? styles.bagli : styles.bekliyor]}>
        <View style={[styles.nokta, { backgroundColor: enSon ? '#2E9E57' : '#E0A21A' }]} />
        <Text style={styles.durumYazi} testID="cihaz-baglanti-yazi">
          {enSon ? `Bağlandı. Son veri ${olcumYasi(enSon)}` : 'Cihazdan ilk veri bekleniyor'}
        </Text>
      </View>
      <Text style={styles.baslik}>Cihaz nasıl bağlanır?</Text>
      <Text style={styles.adim}>1. Cihazın yazılımına kimliği ve anahtarı yaz.</Text>
      <Text style={styles.adim}>2. Cihaz internete çıkınca ölçümünü kendisi gönderir.</Text>
      <Text style={styles.adim}>3. İlk veri gelince üstteki ışık yeşil yanar.</Text>
      <Button
        label="Kurulum rehberini aç"
        variant="secondary"
        onPress={() => void Linking.openURL(`${SITE_ADRESI}/cihaz.html`)}
        testID="cihaz-rehber"
      />
      <Text style={styles.baslik}>Cihazın henüz yok mu?</Text>
      <Text style={styles.adim}>
        Bu telefonu cihaz yerine kullan: konumunu cihaz adına gönderir. Eski bir telefonu traktöre
        ya da drone'a bağlarsan nerede olduğunu buradan izlersin.
      </Text>
      <Button
        label={mesgul ? 'Gönderiliyor...' : 'Bu telefonla dene'}
        disabled={mesgul}
        onPress={() => {
          setMesgul(true);
          void gonder().finally(() => setMesgul(false));
        }}
        testID="cihaz-telefonla-dene"
      />
      <Button
        label={takip ? 'Takibi durdur' : 'Telefonu takip cihazı yap'}
        variant="secondary"
        onPress={() => {
          if (!takip) void gonder();
          setTakip(!takip);
        }}
        testID="cihaz-takip"
      />
      {takip ? (
        <Text style={styles.adim}>Bu ekran açık kaldıkça konum 20 saniyede bir gider.</Text>
      ) : null}
      {mesaj ? (
        <Text style={styles.mesaj} testID="cihaz-baglanti-mesaj">
          {mesaj}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  kart: { gap: 8 },
  durum: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  bagli: { backgroundColor: '#E6F5EA', borderColor: '#2E9E57' },
  bekliyor: { backgroundColor: '#FFF6E0', borderColor: '#E0A21A' },
  nokta: { width: 12, height: 12, borderRadius: 6 },
  durumYazi: {
    flex: 1,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.body,
    color: colors.forest,
  },
  baslik: {
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.row,
    color: colors.forest,
    marginTop: 4,
  },
  adim: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.forest },
  mesaj: { fontFamily: fontFamily.bold, fontSize: fontSize.small, color: colors.forest },
});
