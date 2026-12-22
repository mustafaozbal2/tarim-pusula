import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Chip, colors, Durum, fontFamily, fontSize, Yayli } from '@tarim/ui';
import type { BayiDto, SatisDto, YakinKunyeDto } from '../src/api/client';
import { Bolum, IkonDaire } from '../src/components/Gorsel';
import { Screen } from '../src/components/Screen';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { AcilirGovde } from '../src/design/Hareket';
import { withDeadline } from '../src/load/deadline';
import { directionsUrl } from '../src/market/model';
import { adresAc } from '../src/paylas/paylas';
import { api } from '../src/session';
import { hedefRef } from '../src/tanitim/hedef';
import { haritaAra, kmYazisi, SATIS_ADI, satisYazisi, telefonAdresi } from '../src/yakin/model';
import { adresSatiri, GitAra, Kaynak, SahneYazisi, YerSecici } from '../src/yakin/Parcalar';
import { Radar } from '../src/yakin/Radar';
import { useYer } from '../src/yakin/useYer';

const SAHNE = 370;
const ILK = 10;
/** Haritada aranacak söz, seçilen türe göre. */
const ARAMA: Record<SatisDto, string> = {
  ilac: 'zirai ilaç bayi',
  gubre: 'gübre bayi',
  tohum: 'tohum bayi',
};

const git = (b: BayiDto) => adresAc(directionsUrl(Platform.OS, b.lat, b.lon, b.ad));
const ara = (t: string) => adresAc(telefonAdresi(t));

function BayiSatiri({ b }: { b: BayiDto }) {
  const [acik, setAcik] = useState(false);
  return (
    <Card style={s.satirKart} testID="bayi-satir">
      <Yayli
        olcek={0.985}
        accessibilityRole="button"
        accessibilityState={{ expanded: acik }}
        accessibilityLabel={`${b.ad}, ${kmYazisi(b.mesafeKm)}, ${satisYazisi(b)}`}
        onPress={() => setAcik((a) => !a)}
        style={s.satir}
      >
        <IkonDaire icon="leaf" />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.ad} numberOfLines={2}>
            {b.ad}
          </Text>
          <Text style={s.kucuk}>{satisYazisi(b)}</Text>
        </View>
        <Text style={s.km}>{kmYazisi(b.mesafeKm)}</Text>
      </Yayli>
      <AcilirGovde acik={acik}>
        <View style={s.detay}>
          <Text style={s.kucuk}>{adresSatiri(b)}</Text>
          <GitAra yer={b} git={() => git(b)} ara={ara} testID="bayi" />
        </View>
      </AcilirGovde>
    </Card>
  );
}

/** İlaç, gübre ve tohum satan en yakın bayiler: bulunulan yerden yakından uzağa. */
export default function BayiSayfasi() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const w = Math.min(width, 430);
  const y = useYer();
  const [satis, setSatis] = useState<SatisDto>('ilac');
  const [veri, setVeri] = useState<{ bayiler: BayiDto[]; kunye: YakinKunyeDto } | 'hata' | null>(
    null,
  );
  const [hepsi, setHepsi] = useState(false);
  const [deneme, setDeneme] = useState(0);
  const lat = y.yer?.lat;
  const lon = y.yer?.lon;
  useEffect(() => {
    if (lat === undefined || lon === undefined) return;
    let iptal = false;
    setVeri(null);
    withDeadline(api.yakinBayi(lat, lon, satis)).then(
      (v) => !iptal && setVeri(v),
      () => !iptal && setVeri('hata'),
    );
    return () => {
      iptal = true;
    };
  }, [lat, lon, satis, deneme]);

  const dolu = veri && veri !== 'hata' ? veri : null;
  const liste = dolu?.bayiler ?? [];
  const [en, ...digerleri] = liste;
  const araniyor = y.durum === 'araniyor' || (y.durum === 'hazir' && veri === null);
  const haritada = () => adresAc(haritaAra(Platform.OS, y.yer!.lat, y.yer!.lon, ARAMA[satis]));

  return (
    <Screen
      title="İlaç ve Gübre"
      kahraman={{
        yukseklik: SAHNE + insets.top,
        zemin: (
          <Radar
            w={w}
            h={SAHNE + insets.top}
            merkezY={insets.top + 172}
            cap={210}
            merkez={y.yer}
            yerler={liste}
            secili={en?.id}
            araniyor={araniyor}
          />
        ),
        on: (
          <SahneYazisi
            testID="bayi-ozet"
            ust={
              araniyor
                ? 'Çevrendeki bayiler taranıyor'
                : dolu
                  ? `${liste.length} bayi bulundu`
                  : veri === 'hata'
                    ? 'Bilgi alınamadı'
                    : 'Konumun gerekli'
            }
            alt={en ? `En yakını ${kmYazisi(en.mesafeKm)} uzakta` : 'Konumuna göre sıralanır'}
          />
        ),
      }}
    >
      <YerSecici y={y} />
      <View ref={hedefRef('bayi.tur')} style={s.yanYana}>
        {(Object.keys(SATIS_ADI) as SatisDto[]).map((k) => (
          <Chip
            key={k}
            label={SATIS_ADI[k]}
            selected={satis === k}
            onPress={() => setSatis(k)}
            testID={`bayi-tur-${k}`}
          />
        ))}
      </View>

      {veri === 'hata' ? <YuklemeHatasi onRetry={() => setDeneme((d) => d + 1)} /> : null}
      {araniyor ? <Iskelet rows={3} /> : null}
      {y.durum === 'konumYok' ? (
        <Durum
          kind="bos"
          text="En yakın bayiyi görmek için konumunu aç."
          action={{ label: 'Konumumu kullan', onPress: () => void y.buradan() }}
        />
      ) : null}

      {en ? (
        <View ref={hedefRef('bayi.enyakin')}>
          <Card style={s.en} testID="bayi-en-yakin">
            <Text style={s.enUst}>EN YAKIN BAYİ</Text>
            <View style={s.enSatir}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.enAd}>{en.ad}</Text>
                <Text style={s.kucuk}>{satisYazisi(en)}</Text>
                <Text style={s.kucuk}>{adresSatiri(en)}</Text>
              </View>
              <Text style={s.buyuk}>{kmYazisi(en.mesafeKm)}</Text>
            </View>
            <GitAra yer={en} git={() => git(en)} ara={ara} testID="bayi-en" />
          </Card>
        </View>
      ) : null}
      {dolu && !en ? (
        <Durum kind="bos" text="Listemizde yakınında bayi yok. Haritada ara." testID="bayi-bos" />
      ) : null}

      {y.yer ? (
        <Button
          label={`Haritada daha çok ${ARAMA[satis]} ara`}
          variant="secondary"
          onPress={haritada}
          testID="bayi-harita"
        />
      ) : null}

      {digerleri.length > 0 ? (
        <Bolum title="Diğer bayiler">
          {(hepsi ? digerleri : digerleri.slice(0, ILK)).map((b) => (
            <BayiSatiri key={b.id} b={b} />
          ))}
          {!hepsi && digerleri.length > ILK ? (
            <Button
              label={`${digerleri.length - ILK} bayi daha göster`}
              variant="secondary"
              onPress={() => setHepsi(true)}
              testID="bayi-daha"
            />
          ) : null}
        </Bolum>
      ) : null}

      {satis === 'ilac' ? (
        <Card style={{ gap: 6 }} testID="bayi-recete">
          <Text style={s.ad}>İlacı reçeteyle al</Text>
          <Text style={s.kucuk}>
            Hangi ilacın hangi ürüne ruhsatlı olduğu ve dozu Bakanlığın Bitki Koruma Ürünleri
            sayfasında yazar.
          </Text>
          <Yayli
            accessibilityRole="link"
            onPress={() => adresAc('https://bku.tarimorman.gov.tr')}
            style={s.bag}
          >
            <Text style={s.bagYazi}>Bitki Koruma Ürünleri sayfasını aç</Text>
          </Yayli>
        </Card>
      ) : null}
      {dolu ? <Kaynak kunye={dolu.kunye} /> : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  yanYana: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  en: { gap: 12 },
  enUst: {
    fontFamily: fontFamily.extrabold,
    fontSize: 12,
    letterSpacing: 1,
    color: colors.forest,
  },
  enSatir: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  enAd: { fontFamily: fontFamily.extrabold, fontSize: 19, color: colors.ink },
  buyuk: { fontFamily: fontFamily.extrabold, fontSize: 28, letterSpacing: -0.8, color: colors.ink },
  satirKart: { padding: 0, gap: 0 },
  satir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 68,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  ad: { fontFamily: fontFamily.bold, fontSize: 16, color: colors.ink },
  km: { fontFamily: fontFamily.extrabold, fontSize: 16, color: colors.forest },
  detay: { gap: 12, paddingHorizontal: 14, paddingBottom: 14 },
  kucuk: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.textMuted },
  bag: { minHeight: 44, justifyContent: 'center' },
  bagYazi: { fontFamily: fontFamily.bold, fontSize: 14, color: colors.forest },
});
