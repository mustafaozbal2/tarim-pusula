import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { api } from '../src/api';
import { IlanKarti } from '../src/IlanKarti';
import { Bos, Not, Sayfa, useVeri, Yazi, Yukleniyor } from '../src/ui';

/** Favori ilanlar: fiyat düşer, artar ya da ilan satılırsa bildirim gelir. */
export default function Favoriler() {
  const { veri, hata, yenile } = useVeri(() => api.favoriler(), []);
  useFocusEffect(useCallback(() => void yenile(), [yenile]));
  return (
    <Sayfa yenile={() => void yenile()}>
      <Yazi soluk>Favorideki ilanın fiyatı değişirse ya da satılırsa size bildirim gelir.</Yazi>
      {hata ? <Not>{hata}</Not> : null}
      {!veri ? (
        <Yukleniyor />
      ) : veri.length ? (
        veri.map((i) => <IlanKarti key={i.id} i={i} />)
      ) : (
        <Bos>Henüz favori ilanınız yok. İlan sayfasında "Favoriye ekle"ye dokunun.</Bos>
      )}
    </Sayfa>
  );
}
