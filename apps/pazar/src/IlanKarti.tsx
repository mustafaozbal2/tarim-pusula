import { useRouter } from 'expo-router';
import { Image, View } from 'react-native';
import { fotoBasligi, fotoUri, kategoriAdi, type Ilan } from './api';
import { tl } from './bicim';
import { Kart, Rozet, Yazi } from './ui';

/** İlan listesi kartı: kategori, durum, kapak fotoğrafı, başlık, fiyat, yer, ilan no ve görüntülenme. */
export function IlanKarti({ i }: { i: Ilan }) {
  const router = useRouter();
  return (
    <Kart onPress={() => router.push(`/ilan/${i.id}`)}>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        {i.neden ? <Rozet ton="bugday">{i.neden}</Rozet> : null}
        <Rozet ton="gri">{kategoriAdi(i.kategori)}</Rozet>
        <Rozet ton={i.durumUrun === 'sifir' ? 'yesil' : 'bugday'}>
          {i.durumUrun === 'sifir' ? 'Sıfır' : 'İkinci el'}
        </Rozet>
        {i.sahipRol === 'bayi' ? <Rozet>Bayi</Rozet> : null}
        {i.benim ? <Rozet ton="gri">Sizin ilanınız</Rozet> : null}
        {i.favoride ? <Rozet ton="kirmizi">Favoride</Rozet> : null}
        {i.satildi ? <Rozet ton="kirmizi">Satıldı</Rozet> : null}
        {i.aktif === false && !i.satildi ? <Rozet ton="gri">Yayından kalktı</Rozet> : null}
      </View>
      {i.kapakFoto !== null ? (
        <Image
          source={{ uri: fotoUri(i.id, i.kapakFoto), headers: fotoBasligi() }}
          style={{ width: '100%', height: 140, borderRadius: 10, backgroundColor: '#E5E7EB' }}
          resizeMode="cover"
          accessibilityLabel={`${i.baslik} fotoğrafı`}
        />
      ) : null}
      <Yazi kalin>{i.baslik}</Yazi>
      <Yazi>{tl(i.fiyatTl)}</Yazi>
      <Yazi soluk>
        {i.sahipAdi} · {i.district ? `${i.district}, ` : ''}
        {i.province}
      </Yazi>
      <Yazi soluk>
        İlan no {i.ilanNo} · {i.goruntulenme} kişi baktı
      </Yazi>
    </Kart>
  );
}
