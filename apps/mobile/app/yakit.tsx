import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Button,
  Card,
  Chip,
  colors,
  Durum,
  fontFamily,
  fontSize,
  SekmeAnahtari,
  Yayli,
} from '@tarim/ui';
import type { AkaryakitDto, KartOyuDto } from '../src/api/client';
import { Bolum } from '../src/components/Gorsel';
import { Icon } from '../src/components/Icon';
import { Screen } from '../src/components/Screen';
import { Iskelet, YuklemeHatasi } from '../src/components/Yukleme';
import { Acilir, AcilirGovde, Sayi } from '../src/design/Hareket';
import { withDeadline } from '../src/load/deadline';
import { directionsUrl } from '../src/market/model';
import { adresAc } from '../src/paylas/paylas';
import { api } from '../src/session';
import { hedefRef } from '../src/tanitim/hedef';
import {
  haritaAra,
  istasyonHesapla,
  kartGeciyor,
  kartYazisi,
  kmYazisi,
  LITRELER,
  markaBilgisi,
  telefonAdresi,
  tlLitre,
  tlYuvarlak,
  TUKETIMLER,
  type HesapliIstasyon,
  type Yakit,
} from '../src/yakin/model';
import { adresSatiri, GitAra, Kaynak, SahneYazisi, YerSecici } from '../src/yakin/Parcalar';
import { Radar } from '../src/yakin/Radar';
import { useYer } from '../src/yakin/useYer';

const SAHNE = 370;
const ILK = 10;

const git = (i: HesapliIstasyon) => adresAc(directionsUrl(Platform.OS, i.lat, i.lon, i.ad));
const ara = (t: string) => adresAc(telefonAdresi(t));

function MarkaDaire({ marka }: { marka: string | null }) {
  const m = markaBilgisi(marka);
  return (
    <View style={[s.marka, { backgroundColor: m.renk }]}>
      <Text style={[s.markaYazi, { color: m.yazi }]}>
        {marka ? m.ad.replace(/[^A-ZÇĞİÖŞÜa-zçğıöşü ]/g, '').slice(0, 1) : '?'}
      </Text>
    </View>
  );
}

function KartRozeti() {
  return (
    <View style={s.rozet}>
      <Icon name="check" size={13} color="#1D6B3A" />
      <Text style={s.rozetYazi}>Çiftçi kart geçiyor</Text>
    </View>
  );
}

/** Kart bildirimi: gidip kartını deneyen çiftçi iki düğmeden birine basar. */
function KartBildir({ i, onOy }: { i: HesapliIstasyon; onOy: (k: KartOyuDto) => void }) {
  const [hata, setHata] = useState(false);
  const bildir = async (gecti: boolean) => {
    setHata(false);
    try {
      onOy(await api.yakitKartBildir(i.id, gecti));
    } catch {
      setHata(true);
    }
  };
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.kucuk} testID="yakit-kart-durum">
        {kartYazisi(i.kart)}
      </Text>
      <View style={s.yanYana}>
        <Chip
          label="Kartım geçti"
          selected={i.kart.benim === true}
          onPress={() => void bildir(true)}
          testID="yakit-kart-gecti"
        />
        <Chip
          label="Geçmedi"
          selected={i.kart.benim === false}
          onPress={() => void bildir(false)}
          testID="yakit-kart-gecmedi"
        />
      </View>
      {hata ? <Text style={s.hata}>Gönderilemedi. İnternet gelince yeniden dokun.</Text> : null}
    </View>
  );
}

function IstasyonSatiri({
  i,
  onOy,
}: {
  i: HesapliIstasyon;
  onOy: (id: string, k: KartOyuDto) => void;
}) {
  const [acik, setAcik] = useState(false);
  const fiyat = i.litreTl === null ? 'Fiyatı sor' : tlLitre(i.litreTl);
  return (
    <Card style={s.satirKart} testID="yakit-istasyon">
      <Yayli
        olcek={0.985}
        accessibilityRole="button"
        accessibilityState={{ expanded: acik }}
        accessibilityLabel={`${i.ad}, ${kmYazisi(i.mesafeKm)}, ${fiyat}`}
        onPress={() => setAcik((a) => !a)}
        style={s.satir}
      >
        <MarkaDaire marka={i.marka} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.ad} numberOfLines={1}>
            {i.ad}
          </Text>
          <Text style={s.kucuk} numberOfLines={1}>
            {kmYazisi(i.mesafeKm)} · {i.ilce}
          </Text>
          {kartGeciyor(i) ? <KartRozeti /> : null}
        </View>
        <Text style={[s.fiyat, i.litreTl === null && s.fiyatYok]}>{fiyat}</Text>
      </Yayli>
      <AcilirGovde acik={acik}>
        <View style={s.detay}>
          <Text style={s.kucuk}>{adresSatiri(i)}</Text>
          <GitAra yer={i} git={() => git(i)} ara={ara} testID="yakit" />
          <KartBildir i={i} onOy={(k) => onOy(i.id, k)} />
        </View>
      </AcilirGovde>
    </Card>
  );
}

/** Mazot ve benzin: yakındaki istasyonlar, bugünkü fiyat, yol dahil en uygun olan ve konumu. */
export default function YakitSayfasi() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const w = Math.min(width, 430);
  const y = useYer();
  const [veri, setVeri] = useState<AkaryakitDto | 'hata' | null>(null);
  const [yakit, setYakit] = useState<Yakit>('motorin');
  const [litre, setLitre] = useState<number>(100);
  const [tuketim, setTuketim] = useState<number>(8);
  const [kartli, setKartli] = useState(false);
  const [hepsi, setHepsi] = useState(false);
  const lat = y.yer?.lat;
  const lon = y.yer?.lon;

  const [deneme, setDeneme] = useState(0);
  useEffect(() => {
    if (lat === undefined || lon === undefined) return;
    let iptal = false;
    setVeri(null);
    // Sunucu dört şirketin sayfasını o anda okuyabilir; olağan süreden uzun beklenir.
    withDeadline(api.yakinAkaryakit(lat, lon), 40_000).then(
      (v) => !iptal && setVeri(v),
      () => !iptal && setVeri('hata'),
    );
    return () => {
      iptal = true;
    };
  }, [lat, lon, deneme]);

  const dolu = veri && veri !== 'hata' ? veri : null;
  const liste = useMemo(
    () =>
      istasyonHesapla(
        (dolu?.istasyonlar ?? []).filter((i) => !kartli || kartGeciyor(i)),
        { yakit, litre, tuketim },
      ),
    [dolu, kartli, yakit, litre, tuketim],
  );
  const en = liste.find((i) => i.toplamTl !== null);
  const oy = useCallback((id: string, kart: KartOyuDto) => {
    setVeri((v) =>
      v && v !== 'hata'
        ? { ...v, istasyonlar: v.istasyonlar.map((i) => (i.id === id ? { ...i, kart } : i)) }
        : v,
    );
  }, []);
  const araniyor = y.durum === 'araniyor' || (y.durum === 'hazir' && veri === null);
  const alindi = en?.fiyat ? new Date(en.fiyat.alindi) : null;
  const digerleri = liste.filter((i) => i.id !== en?.id);

  return (
    <Screen
      title="Mazot ve Benzin"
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
            testID="yakit-ozet"
            ust={araniyor ? 'Çevrendeki petroller taranıyor' : `${liste.length} istasyon bulundu`}
            alt={
              en ? `En uygunu ${kmYazisi(en.mesafeKm)} uzakta` : 'Fiyatlar şirketlerin sitesinden'
            }
          />
        ),
      }}
    >
      <YerSecici y={y} />
      <View ref={hedefRef('yakit.tur')} style={{ gap: 10 }}>
        <SekmeAnahtari
          options={[
            { key: 'motorin', label: 'Mazot', testID: 'yakit-motorin' },
            { key: 'benzin', label: 'Benzin', testID: 'yakit-benzin' },
          ]}
          value={yakit}
          onChange={setYakit}
        />
        <View style={s.yanYana}>
          {LITRELER.map((l) => (
            <Chip
              key={l}
              label={`${l} L`}
              selected={litre === l}
              onPress={() => setLitre(l)}
              testID={`yakit-litre-${l}`}
            />
          ))}
        </View>
      </View>

      {veri === 'hata' ? <YuklemeHatasi onRetry={() => setDeneme((d) => d + 1)} /> : null}
      {araniyor ? <Iskelet rows={3} /> : null}
      {y.durum === 'konumYok' ? (
        <Durum
          kind="bos"
          text="Yakınındaki petrolleri görmek için konumunu aç."
          action={{ label: 'Konumumu kullan', onPress: () => void y.buradan() }}
        />
      ) : null}

      {en && en.litreTl !== null && en.toplamTl !== null ? (
        <View ref={hedefRef('yakit.enuygun')}>
          <Card style={s.en} testID="yakit-en-uygun">
            <Text style={s.enUst}>EN UYGUN YER</Text>
            <View style={s.enSatir}>
              <MarkaDaire marka={en.marka} />
              <View style={{ flex: 1 }}>
                <Text style={s.enAd}>{en.ad}</Text>
                <Text style={s.kucuk}>
                  {kmYazisi(en.mesafeKm)} · {en.ilce}
                </Text>
                {kartGeciyor(en) ? <KartRozeti /> : null}
              </View>
            </View>
            <View style={s.buyukSatir}>
              <Sayi deger={en.toplamTl} bicim={tlYuvarlak} style={s.buyuk} testID="yakit-toplam" />
              <Text style={s.birim}>litresi {tlLitre(en.litreTl)}</Text>
            </View>
            <Text style={s.kucuk}>{litre} litre ve gidiş dönüş yolu dahil</Text>
            <GitAra yer={en} git={() => git(en)} ara={ara} testID="yakit-en" />
            <Acilir baslik="Çiftçi kart geçiyor mu?" testID="yakit-en-kart">
              <KartBildir i={en} onOy={(k) => oy(en.id, k)} />
            </Acilir>
          </Card>
        </View>
      ) : null}

      {dolu ? (
        <Bolum title="Yakındaki istasyonlar" ref={hedefRef('yakit.liste')}>
          <View style={s.yanYana}>
            <Chip
              label="Hepsi"
              selected={!kartli}
              onPress={() => setKartli(false)}
              testID="yakit-hepsi"
            />
            <Chip
              label="Çiftçi kart geçen"
              selected={kartli}
              onPress={() => setKartli(true)}
              testID="yakit-kartli"
            />
          </View>
          {liste.length === 0 ? (
            <Durum
              kind="bos"
              testID="yakit-bos"
              text={
                kartli
                  ? 'Yakınında kart geçtiği bildirilen istasyon yok. İstasyonu arayıp sor, öğrenince bildir.'
                  : 'Listemizde yakınında istasyon yok. Haritada ara.'
              }
            />
          ) : null}
          {(hepsi ? digerleri : digerleri.slice(0, ILK)).map((i) => (
            <IstasyonSatiri key={i.id} i={i} onOy={oy} />
          ))}
          {!hepsi && digerleri.length > ILK ? (
            <Button
              label={`${digerleri.length - ILK} istasyon daha göster`}
              variant="secondary"
              onPress={() => setHepsi(true)}
              testID="yakit-daha"
            />
          ) : null}
        </Bolum>
      ) : null}

      {y.yer ? (
        <Button
          label="Haritada petrol ara"
          variant="secondary"
          onPress={() => adresAc(haritaAra(Platform.OS, y.yer!.lat, y.yer!.lon, 'petrol'))}
          testID="yakit-harita"
        />
      ) : null}

      {dolu ? (
        <>
          <Acilir baslik="En uygun nasıl bulunuyor?" testID="yakit-hesap">
            <Text style={s.kucuk}>
              Alacağın yakıtın bedeline, gidip dönerken yakacağın yakıt eklenir. Yol, düz uzaklığın
              1,4 katı sayılır (Boscoe vd., 2012). Aracın 100 km&apos;de kaç litre yakıyor?
            </Text>
            <View style={s.yanYana}>
              {TUKETIMLER.map((t) => (
                <Chip
                  key={t}
                  label={`${t} litre`}
                  selected={tuketim === t}
                  onPress={() => setTuketim(t)}
                  testID={`yakit-tuketim-${t}`}
                />
              ))}
            </View>
          </Acilir>
          <Kaynak kunye={dolu.kunye}>
            <Text style={s.kucuk}>
              Fiyat, şirketin o ilçe için kendi sitesinde yayınladığı fiyattır; pompada küçük fark
              olabilir. Fiyat yayınlamayan şirketlerde “Fiyatı sor” yazar.
              {alindi
                ? ` Alındığı saat: ${alindi.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}, ${alindi.toLocaleDateString('tr-TR')}.`
                : ''}
            </Text>
            {dolu.fiyatKaynaklari.map((k) => (
              <Yayli
                key={k.marka}
                accessibilityRole="link"
                onPress={() => adresAc(k.sayfa)}
                style={s.bag}
              >
                <Text style={s.bagYazi}>
                  {k.ad} fiyat sayfası{k.ulasildi ? '' : ' (şu an açılmıyor)'}
                </Text>
              </Yayli>
            ))}
          </Kaynak>
        </>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  yanYana: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  marka: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markaYazi: { fontFamily: fontFamily.extrabold, fontSize: 20 },
  rozet: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9,
    backgroundColor: '#E3F5E8',
  },
  rozetYazi: { fontFamily: fontFamily.bold, fontSize: 12, color: '#1D6B3A' },
  en: { gap: 12 },
  enUst: {
    fontFamily: fontFamily.extrabold,
    fontSize: 12,
    letterSpacing: 1,
    color: colors.forest,
  },
  enSatir: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  enAd: { fontFamily: fontFamily.extrabold, fontSize: 18, color: colors.ink },
  buyukSatir: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 10 },
  buyuk: { fontFamily: fontFamily.extrabold, fontSize: 40, letterSpacing: -1.2, color: colors.ink },
  birim: { fontFamily: fontFamily.bold, fontSize: 15, color: colors.forest },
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
  fiyat: { fontFamily: fontFamily.extrabold, fontSize: 17, color: colors.ink },
  fiyatYok: { fontFamily: fontFamily.semibold, fontSize: 13, color: colors.textMuted },
  detay: { gap: 12, paddingHorizontal: 14, paddingBottom: 14 },
  kucuk: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.textMuted },
  hata: { fontFamily: fontFamily.bold, fontSize: fontSize.small, color: colors.brick },
  bag: { minHeight: 44, justifyContent: 'center' },
  bagYazi: { fontFamily: fontFamily.bold, fontSize: 14, color: colors.forest },
});
