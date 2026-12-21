import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, colors, Durum, fontFamily, fontSize, SekmeAnahtari } from '@tarim/ui';
import type { RadarDto, RadarSatiriDto } from '../src/api/client';
import { Screen } from '../src/components/Screen';
import { BosDurum } from '../src/components/BosDurum';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { gunTr } from '../src/haftalik/view';
import { withDeadline } from '../src/load/deadline';
import { api } from '../src/session';
import { hedefRef } from '../src/tanitim/hedef';

type Kapsam = 'bolge' | 'turkiye';

const SEVIYE: Record<RadarSatiriDto['seviye'], { yazi: string; zemin: string; renk: string }> = {
  yuksek: { yazi: 'Yayılıyor', zemin: colors.brickSoft, renk: colors.brick },
  dikkat: { yazi: 'Dikkat', zemin: colors.amberSoft, renk: colors.amberText },
  izleniyor: { yazi: 'İzleniyor', zemin: colors.card, renk: colors.textMuted },
};

/**
 * Bölgemdeki riskler (Hastalık ve Zararlı Radarı): çiftçilerin fotoğraflı teşhisleri kişisiz olarak ilçe bazında
 * sayılır; aynı ilçede bir haftada en az 3 farklı çiftçi aynı sorunu bildirince uyarı olur. Üstteki anahtarla
 * Bölgem ve Türkiye görünümleri arasında geçilir. Kişi, tarla ya da fotoğraf gösterilmez.
 */
export default function Riskler() {
  const [kapsam, setKapsam] = useState<Kapsam>('bolge');
  const [veri, setVeri] = useState<Partial<Record<Kapsam, RadarDto>>>({});
  const [failed, setFailed] = useState(false);
  const load = useCallback(async (k: Kapsam) => {
    setFailed(false);
    try {
      const r = await withDeadline(api.radar(k));
      setVeri((v) => ({ ...v, [k]: r }));
    } catch {
      setFailed(true);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load(kapsam);
    }, [load, kapsam]),
  );
  const o = veri[kapsam];

  return (
    <Screen title="Bölgemdeki riskler">
      <SekmeAnahtari
        ref={hedefRef('riskler.anahtar')}
        options={[
          { key: 'bolge', label: 'Bölgem' },
          { key: 'turkiye', label: 'Türkiye' },
        ]}
        value={kapsam}
        onChange={setKapsam}
        testID="riskler-kapsam"
      />
      <Text style={styles.small}>
        {kapsam === 'bolge'
          ? 'Arazilerinizin bulunduğu illerdeki hastalık ve zararlılar. Aynı ilçede bir haftada en az 3 farklı çiftçi aynı sorunu fotoğrafla bildirince uyarı verilir ve o ürünü yetiştirenlere bildirim gider.'
          : 'Türkiye genelinde uyarı verilen bölgeler ve son 30 günde en sık bildirilen sorunlar. Gizlilik için en az 3 farklı çiftçinin bildirdiği sorunlar gösterilir.'}
      </Text>
      {!o && !failed ? <Iskelet /> : null}
      {failed ? <YuklemeHatasi onRetry={() => void load(kapsam)} /> : null}
      {o?.not ? <Durum kind="bos" text={o.not} /> : null}
      {o ? (
        <>
          {kapsam === 'bolge' && o.bolgeler.length ? (
            <Text style={styles.small}>
              Bölgeniz: {o.bolgeler.map((b) => (b.ilce ? `${b.ilce} (${b.il})` : b.il)).join(', ')}
            </Text>
          ) : null}

          <Text style={styles.baslik}>Uyarılar</Text>
          <View style={styles.liste} ref={hedefRef('riskler.uyarilar')}>
            {o.uyarilar.length === 0 ? (
              <BosDurum
                baslik={
                  kapsam === 'bolge'
                    ? 'Bölgenizde şu an uyarı yok'
                    : 'Türkiye genelinde şu an uyarı eşiğini geçen bölge yok'
                }
                metin="Uyarı, yanlış alarm vermemek için ancak birkaç çiftçi aynı sorunu bildirince çıkar. Şöyle çalışır:"
                adimlar={[
                  'Bitkinde bir sorun görürsen fotoğrafını çekip Nuvia ya da Uzmana sor ile gönder.',
                  'Aynı ilçede bir haftada en az 3 farklı çiftçi aynı sorunu bildirirse bölge uyarısı verilir.',
                  'O ürünü yetiştiren herkese bildirim gider; belirti ve genel önlemler kaynağıyla yazılır.',
                ]}
                ornek={{
                  baslik: 'Domateste geç yanıklık (mildiyö)',
                  satirlar: [
                    'Şehitkamil · 3 çiftçi · son 7 gün',
                    'Yapraklarda yağlı kahverengi lekeler',
                  ],
                }}
                testID="riskler-bos"
              />
            ) : null}
            {o.uyarilar.map((u) => (
              <RiskKarti key={`${u.il}-${u.ilce}-${u.kod}`} u={u} />
            ))}
          </View>

          {kapsam === 'bolge' && o.izlenen.length ? (
            <>
              <Text style={styles.baslik}>İzlenenler (henüz uyarı değil)</Text>
              <View style={styles.liste}>
                {o.izlenen.map((u) => (
                  <RiskKarti key={`${u.il}-${u.ilce}-${u.kod}`} u={u} kisa />
                ))}
              </View>
            </>
          ) : null}

          {kapsam === 'turkiye' && o.iller?.length ? (
            <>
              <Text style={styles.baslik}>İllere göre son 30 gün</Text>
              <View style={styles.liste}>
                {o.iller.map((il) => (
                  <Card key={il.il} style={styles.card}>
                    <Text style={styles.ad}>{il.il}</Text>
                    {il.sorunlar.map((s) => (
                      <Text key={s.kod} style={styles.body}>
                        {s.ad}: {s.ciftci} çiftçi, {s.kayit} bildirim
                      </Text>
                    ))}
                  </Card>
                ))}
              </View>
            </>
          ) : null}

          <Button
            label="Bitkimin fotoğrafını çekip sor"
            variant="secondary"
            onPress={() => router.push('/yapay-zeka')}
          />
          <Text style={styles.small}>
            Bilgiler: {o.kaynak}. Uyarılar yapay zekâ teşhislerine dayanır, kesin teşhis değildir.
            İlaç ve doz için ilçe tarım müdürlüğüne danışın. Güncelleme:{' '}
            {gunTr(o.guncel.slice(0, 10))}.
          </Text>
        </>
      ) : null}
    </Screen>
  );
}

function RiskKarti({ u, kisa }: { u: RadarSatiriDto; kisa?: boolean }) {
  const s = SEVIYE[u.seviye];
  const [acik, setAcik] = useState(false);
  return (
    <Card style={styles.card} testID={`risk-${u.kod}`}>
      <View style={styles.satir}>
        <View style={[styles.etiket, { backgroundColor: s.zemin }]}>
          <Text style={[styles.etiketYazi, { color: s.renk }]}>{s.yazi}</Text>
        </View>
        {u.yakin ? <Text style={styles.yakin}>Sizin ilçeniz</Text> : null}
        {u.urunumu ? <Text style={styles.yakin}>Sizin ürününüz</Text> : null}
      </View>
      <Text style={styles.ad}>
        {u.ad} <Text style={styles.small}>({u.bilimsel})</Text>
      </Text>
      <Text style={styles.body}>
        {u.ilce ? `${u.ilce}, ${u.il}` : u.il} · son bir haftada {u.ciftci} çiftçi, {u.kayit}{' '}
        bildirim
        {u.artiyor ? ' · artıyor' : ''}
      </Text>
      <Text style={styles.small}>Son bildirim: {gunTr(u.sonTarih)}</Text>
      {kisa ? null : (
        <>
          <Text style={styles.altBaslik}>Belirtiler</Text>
          {u.belirtiler.map((b) => (
            <Text key={b} style={styles.madde}>
              • {b}
            </Text>
          ))}
          {acik ? (
            <>
              <Text style={styles.altBaslik}>Ne yapmalı</Text>
              {u.onlemler.map((b) => (
                <Text key={b} style={styles.madde}>
                  • {b}
                </Text>
              ))}
            </>
          ) : (
            <Button label="Ne yapmalıyım?" variant="secondary" onPress={() => setAcik(true)} />
          )}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  liste: { gap: 8 },
  card: { gap: 6 },
  satir: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  etiket: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  etiketYazi: { fontFamily: fontFamily.extrabold, fontSize: fontSize.small },
  yakin: { fontFamily: fontFamily.bold, fontSize: fontSize.small, color: colors.forest },
  baslik: {
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.body,
    color: colors.forest,
    marginTop: 8,
  },
  altBaslik: {
    fontFamily: fontFamily.bold,
    fontSize: fontSize.small,
    color: colors.forest,
    marginTop: 4,
  },
  ad: { fontFamily: fontFamily.bold, fontSize: fontSize.body, color: colors.forest },
  body: { fontFamily: fontFamily.semibold, fontSize: fontSize.body, color: colors.forest },
  madde: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.forest },
  small: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.textMuted },
});
