import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { api } from '../src/api';
import { IlanIzgara } from '../src/IlanKarti';
import { Bos, Hata, Sayfa, useVeri, Yukleniyor } from '../src/ui';

/** Favori ilanlar: fiyat değişince ve satılınca bildirim gelir. */
export default function Favoriler() {
  const router = useRouter();
  const { veri, hata, yenile } = useVeri(() => api.favoriler());
  useFocusEffect(useCallback(() => void yenile(), [yenile]));
  return (
    <Sayfa yenile={yenile}>
      {hata ? <Hata metin={hata} yenile={yenile} /> : null}
      {!veri && !hata ? <Yukleniyor /> : null}
      {veri?.length ? (
        <IlanIzgara ilanlar={veri} />
      ) : veri ? (
        <Bos
          ikon="kalp"
          baslik="Favori ilanınız yok"
          eylem={{ etiket: 'İlanlara bak', onPress: () => router.push('/ilanlar') }}
        >
          Beğendiğiniz ilanda kalbe dokunun; fiyatı değişince haber verelim.
        </Bos>
      ) : null}
    </Sayfa>
  );
}
