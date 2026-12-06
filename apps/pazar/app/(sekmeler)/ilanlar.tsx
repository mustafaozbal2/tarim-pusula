import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, View } from 'react-native';
import { api, fotoBasligi, fotoUri, KATEGORILER, kategoriAdi, type Kategori } from '../../src/api';
import { tl } from '../../src/bicim';
import { useOturum } from '../../src/oturum';
import {
  Alan,
  Bos,
  Dugme,
  Kart,
  Not,
  Rozet,
  Sayfa,
  Secim,
  useVeri,
  Yazi,
  Yukleniyor,
} from '../../src/ui';

const HEPSI = [['', 'Tümü'], ...KATEGORILER] as const;

/** İlan Pazarı: bayi ve çiftçi ilanları (traktör, ekipman, sulama, yedek parça, tohum-fide). */
export default function Ilanlar() {
  const router = useRouter();
  const { profil } = useOturum();
  const [kategori, setKategori] = useState<Kategori | ''>('');
  const [il, setIl] = useState('');
  const [ara, setAra] = useState('');
  const [suzgec, setSuzgec] = useState({ il: '', q: '' });
  const { veri, hata, yukleniyor, yenile } = useVeri(
    () =>
      api.ilanlar({
        kategori: kategori || undefined,
        il: suzgec.il || undefined,
        q: suzgec.q || undefined,
      }),
    [kategori, suzgec],
  );
  useFocusEffect(useCallback(() => void yenile(), [yenile]));
  const verebilir = profil?.profil?.rol !== 'esnaf';

  return (
    <Sayfa yenile={() => void yenile()}>
      {verebilir ? <Dugme etiket="İlan ver" onPress={() => router.push('/ilan-ver')} /> : null}
      <Secim secenekler={HEPSI} deger={kategori} sec={setKategori} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Alan
            etiket="Ara"
            value={ara}
            onChangeText={setAra}
            placeholder="Ör. pulluk"
            onSubmitEditing={() => setSuzgec({ il, q: ara.trim() })}
            returnKeyType="search"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Alan
            etiket="İl"
            value={il}
            onChangeText={setIl}
            placeholder="Tüm iller"
            onSubmitEditing={() => setSuzgec({ il: il.trim(), q: ara })}
          />
        </View>
      </View>
      <Dugme
        etiket="Süz"
        tur="ikinci"
        onPress={() => setSuzgec({ il: il.trim(), q: ara.trim() })}
      />
      {hata ? <Not>{hata}</Not> : null}
      {!veri && yukleniyor ? (
        <Yukleniyor />
      ) : veri?.length ? (
        veri.map((i) => (
          <Kart key={i.id} onPress={() => router.push(`/ilan/${i.id}`)}>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <Rozet ton="gri">{kategoriAdi(i.kategori)}</Rozet>
              <Rozet ton={i.durumUrun === 'sifir' ? 'yesil' : 'bugday'}>
                {i.durumUrun === 'sifir' ? 'Sıfır' : 'İkinci el'}
              </Rozet>
              {i.sahipRol === 'bayi' ? <Rozet>Bayi</Rozet> : null}
              {i.benim ? <Rozet ton="gri">Sizin ilanınız</Rozet> : null}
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
          </Kart>
        ))
      ) : (
        <Bos>Bu süzgeçte ilan yok.</Bos>
      )}
    </Sayfa>
  );
}
