import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../src/Metin';
import { api } from '../../src/api';
import { Ikon, type IkonAdi } from '../../src/Ikon';
import { ac } from '../../src/iletisim';
import { yer } from '../../src/IlanKarti';
import { OnayliDugme } from '../../src/OnayliDugme';
import { useYaziBoyutu, yaziBoyutuYaz } from '../../src/ayar';
import { useOturum } from '../../src/oturum';
import { ayarlariAc, bildirimYazisi } from '../../src/push';
import {
  Hata,
  Kart,
  Not,
  r,
  Rozet,
  Sayfa,
  Secim,
  useOdak,
  useVeri,
  yazi,
  Yazi,
} from '../../src/ui';
import { Ust } from '../../src/Ust';
import { Harf } from '../../src/Harf';

const SITE = process.env['EXPO_PUBLIC_SITE_URL'] ?? 'https://tarimpusula.onrender.com';
const ROL = { ciftci: 'Çiftçi', esnaf: 'Esnaf', bayi: 'Bayi' } as const;
const DURUM = {
  'onay-bekliyor': ['Onay bekliyor', 'bugday'],
  onayli: ['Onaylı', 'yesil'],
  askida: ['Askıda', 'kirmizi'],
} as const;

export default function Hesabim() {
  const router = useRouter();
  const { profil, profilHata, profilYenile, bildirim, bildirimKur, aramaYeni, cikis } = useOturum();
  const yaziBoyutu = useYaziBoyutu();
  const p = profil?.profil;
  const sayilar = useVeri(async () => {
    const [ilan, fav] = await Promise.all([api.ilanlarim(), api.favoriler()]);
    return { ilan: ilan.filter((i) => i.aktif && !i.satildi).length, fav: fav.length };
  });
  useOdak(() => Promise.all([profilYenile(), sayilar.yenile()]));
  const ad = p?.isletmeAdi ?? (p ? ROL[p.rol] : 'Hesabım');

  return (
    <Sayfa
      yenile={() => Promise.all([profilYenile(), sayilar.yenile()])}
      ust={
        <Ust baslik="Hesabım">
          <View style={s.kimlik}>
            <Harf ad={ad} boy={62} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={s.ad}>{ad}</Text>
              {p ? (
                <Text style={s.alt}>
                  {ROL[p.rol]} · {yer(p)}
                </Text>
              ) : null}
              {p && p.rol !== 'ciftci' ? (
                <Rozet ton={DURUM[p.durum][1]}>{DURUM[p.durum][0]}</Rozet>
              ) : null}
            </View>
          </View>
        </Ust>
      }
    >
      {profilHata ? <Hata metin={profilHata} yenile={profilYenile} /> : null}
      {p?.durum === 'askida' ? <Not>Hesabınız pazarda askıya alındı.</Not> : null}
      <View style={s.sayilar}>
        <Kutu
          deger={profil?.puan.sayi ? profil.puan.ortalama!.toLocaleString('tr-TR') : '-'}
          ad={profil?.puan.sayi ? `Puan (${profil.puan.sayi})` : 'Puan yok'}
        />
        {p?.rol !== 'esnaf' ? (
          <Kutu deger={String(sayilar.veri?.ilan ?? '-')} ad="Yayında ilan" />
        ) : null}
        <Kutu deger={String(sayilar.veri?.fav ?? '-')} ad="Favori" />
      </View>

      <View style={s.liste}>
        {p?.rol !== 'esnaf' ? (
          <Satir ikon="etiket" ad="İlanlarım" onPress={() => router.push('/ilanlarim')} />
        ) : null}
        <Satir ikon="kalp" ad="Favorilerim" onPress={() => router.push('/favoriler')} />
        <Satir
          ikon="ara"
          ad="Aradıklarım"
          alt={aramaYeni ? `${aramaYeni} yeni ilan çıktı` : 'Çıkınca haber verilen aramalar'}
          onPress={() => router.push('/aradiklarim')}
        />
        <Satir
          ikon="kalem"
          ad="Profil bilgilerim"
          alt="Hesap türü, ad, il ve ilçe"
          onPress={() => router.push('/profil-olustur')}
        />
        <Satir
          ikon="zil"
          ad="Bildirimler"
          alt={bildirimYazisi(bildirim)}
          uyari={bildirim?.d === 'hata' || bildirim?.d === 'izin-yok'}
          onPress={() => {
            if (bildirim?.d === 'izin-yok') ayarlariAc();
            void bildirimKur();
          }}
        />
      </View>

      <Kart>
        <Yazi kalin>Yazı boyutu</Yazi>
        <Secim
          secenekler={[
            ['normal', 'Normal'],
            ['large', 'Büyük'],
          ]}
          deger={yaziBoyutu}
          sec={yaziBoyutuYaz}
        />
      </Kart>

      <View style={s.liste}>
        <Satir
          ikon="kalkan"
          ad="Gizlilik ve KVKK metni"
          onPress={() => ac(`${SITE}/gizlilik.html#pazar`)}
        />
        <Satir
          ikon="cop"
          ad="Hesabımı sil"
          alt="Tarım Pusula hesabı da silinir"
          onPress={() => ac(`${SITE}/hesap-sil.html`)}
        />
      </View>
      <OnayliDugme
        etiket="Çıkış yap"
        ikon="cikis"
        tur="tehlike"
        soru="Bu telefondan çıkılsın mı?"
        evet="Çık"
        onPress={() => void cikis()}
      />
      <Text style={s.surum}>Pusula Pazar {Constants.expoConfig?.version ?? ''}</Text>
    </Sayfa>
  );
}

function Kutu({ deger, ad }: { deger: string; ad: string }) {
  return (
    <View style={s.kutu}>
      <Text style={s.kutuSayi}>{deger}</Text>
      <Text style={s.kutuAd}>{ad}</Text>
    </View>
  );
}

function Satir({
  ikon,
  ad,
  alt,
  uyari,
  onPress,
}: {
  ikon: IkonAdi;
  ad: string;
  alt?: string;
  uyari?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={alt ? `${ad}. ${alt}` : ad}
      onPress={onPress}
      style={({ pressed }) => [s.satir, pressed && { backgroundColor: r.pistachio }]}
    >
      <View style={[s.ikon, uyari && { backgroundColor: r.brickSoft }]}>
        <Ikon ad={ikon} boy={19} renk={uyari ? r.brick : r.forest} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.satirAd}>{ad}</Text>
        {alt ? <Text style={[s.satirAlt, uyari && { color: r.brick }]}>{alt}</Text> : null}
      </View>
      <Ikon ad="sag" boy={16} renk={r.textMuted} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  kimlik: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  ad: { fontFamily: yazi.extrabold, fontSize: 20, color: '#FFFFFF' },
  alt: { fontFamily: yazi.semibold, fontSize: 14, color: '#D5ECEA' },
  sayilar: { flexDirection: 'row', gap: 10 },
  kutu: {
    flex: 1,
    backgroundColor: r.surface,
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: 'center',
  },
  kutuSayi: { fontFamily: yazi.extrabold, fontSize: 22, color: r.forest },
  kutuAd: { fontFamily: yazi.semibold, fontSize: 12, color: r.textMuted },
  liste: { backgroundColor: r.surface, borderRadius: 22, overflow: 'hidden', paddingVertical: 4 },
  satir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 58,
  },
  ikon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: r.pistachio,
    alignItems: 'center',
    justifyContent: 'center',
  },
  satirAd: { fontFamily: yazi.bold, fontSize: 15, color: r.ink },
  satirAlt: { fontFamily: yazi.medium, fontSize: 12, color: r.textMuted },
  surum: { textAlign: 'center', fontFamily: yazi.medium, fontSize: 12, color: r.textMuted },
});
