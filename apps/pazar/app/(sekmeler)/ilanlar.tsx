import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { api, KATEGORILER, type IlanSuzgec, type Kategori, type Sure } from '../../src/api';
import { sayi } from '../../src/bicim';
import { IlanKarti } from '../../src/IlanKarti';
import { useOturum } from '../../src/oturum';
import { Alan, Bos, Dugme, Kart, Not, Sayfa, Secim, useVeri, Yazi, Yukleniyor } from '../../src/ui';

const HEPSI = [['', 'Tümü'], ...KATEGORILER] as const;
const SURELER: readonly (readonly ['' | Sure, string])[] = [
  ['', 'Her zaman'],
  ['48s', 'Son 48 saat'],
  ['1h', 'Son 1 hafta'],
  ['1a', 'Son 1 ay'],
];
const DURUMLAR = [
  ['', 'Hepsi'],
  ['ikinci-el', 'İkinci el'],
  ['sifir', 'Sıfır'],
] as const;

/**
 * İlan Pazarı: arama (kelime ya da ilan numarası), süzgeç (il, ilçe, fiyat aralığı, süre, durum) ve
 * "Sana önerilen" (arazindeki ürüne ve ilçene göre). Tüm illerdeki tüm ilanlar her zaman açıktır.
 */
export default function Ilanlar() {
  const router = useRouter();
  const { profil } = useOturum();
  const [kategori, setKategori] = useState<Kategori | ''>('');
  const [ara, setAra] = useState('');
  const [il, setIl] = useState('');
  const [ilce, setIlce] = useState('');
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [sure, setSure] = useState<Sure | ''>('');
  const [durum, setDurum] = useState<'' | 'sifir' | 'ikinci-el'>('');
  const [suzgecAcik, setSuzgecAcik] = useState(false);
  const [suzgec, setSuzgec] = useState<IlanSuzgec>({});
  const uygula = () =>
    setSuzgec({
      q: ara.trim() || undefined,
      il: il.trim() || undefined,
      ilce: ilce.trim() || undefined,
      fiyatMin: sayi(min) ?? undefined,
      fiyatMax: sayi(max) ?? undefined,
      sure: sure || undefined,
      durumUrun: durum || undefined,
    });
  const temizle = () => {
    setAra('');
    setIl('');
    setIlce('');
    setMin('');
    setMax('');
    setSure('');
    setDurum('');
    setSuzgec({});
  };
  const { veri, hata, yukleniyor, yenile } = useVeri(
    () => api.ilanlar({ ...suzgec, kategori: kategori || undefined }),
    [kategori, suzgec],
  );
  const oneri = useVeri(() => api.ilanOneri().catch(() => []), []);
  useFocusEffect(useCallback(() => void yenile(), [yenile]));
  const verebilir = profil?.profil?.rol !== 'esnaf';
  const suzgecVar = Object.values(suzgec).some((v) => v !== undefined) || !!kategori;

  return (
    <Sayfa yenile={() => void yenile()}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {verebilir ? (
          <View style={{ flex: 1 }}>
            <Dugme etiket="İlan ver" onPress={() => router.push('/ilan-ver')} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <Dugme etiket="Favorilerim" tur="ikinci" onPress={() => router.push('/favoriler')} />
        </View>
      </View>
      <Alan
        etiket="Ara: kelime ya da ilan numarası"
        value={ara}
        onChangeText={setAra}
        placeholder="Ör. pulluk, 75 beygir ya da 100245"
        onSubmitEditing={uygula}
        returnKeyType="search"
      />
      <Secim secenekler={HEPSI} deger={kategori} sec={setKategori} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Dugme etiket="Ara" onPress={uygula} />
        </View>
        <View style={{ flex: 1 }}>
          <Dugme
            etiket={suzgecAcik ? 'Süzgeci kapat' : 'Süzgeç'}
            tur="ikinci"
            onPress={() => setSuzgecAcik(!suzgecAcik)}
          />
        </View>
      </View>
      {suzgecAcik ? (
        <Kart>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Alan etiket="İl" value={il} onChangeText={setIl} placeholder="Tüm iller" />
            </View>
            <View style={{ flex: 1 }}>
              <Alan etiket="İlçe" value={ilce} onChangeText={setIlce} placeholder="Tüm ilçeler" />
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Alan
                etiket="En az fiyat (TL)"
                value={min}
                onChangeText={setMin}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Alan
                etiket="En çok fiyat (TL)"
                value={max}
                onChangeText={setMax}
                keyboardType="decimal-pad"
              />
            </View>
          </View>
          <Yazi soluk>İlan tarihi</Yazi>
          <Secim secenekler={SURELER} deger={sure} sec={setSure} />
          <Yazi soluk>Durumu</Yazi>
          <Secim secenekler={DURUMLAR} deger={durum} sec={setDurum} />
          <Dugme etiket="Süzgeci uygula" onPress={uygula} />
          <Dugme etiket="Temizle" tur="yazi" onPress={temizle} />
        </Kart>
      ) : null}
      {!suzgecVar && oneri.veri?.length ? (
        <>
          <Yazi kalin>Size önerilen</Yazi>
          <Yazi soluk>Arazinizdeki ürüne, ilçenize ve ilinize göre seçildi.</Yazi>
          {oneri.veri.slice(0, 4).map((i) => (
            <IlanKarti key={'o' + i.id} i={i} />
          ))}
          <Yazi kalin>Tüm ilanlar</Yazi>
        </>
      ) : null}
      {hata ? <Not>{hata}</Not> : null}
      {!veri && yukleniyor ? (
        <Yukleniyor />
      ) : veri?.length ? (
        veri.map((i) => <IlanKarti key={i.id} i={i} />)
      ) : (
        <Bos>Bu süzgeçte ilan yok.</Bos>
      )}
    </Sayfa>
  );
}
