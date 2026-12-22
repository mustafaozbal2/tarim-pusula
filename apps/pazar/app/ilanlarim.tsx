import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { api } from '../src/api';
import { IlanIzgara } from '../src/IlanKarti';
import { useOturum } from '../src/oturum';
import { Bos, Dugme, Hata, Sayfa, Secim, useVeri, Yukleniyor } from '../src/ui';

/** Kendi ilanlarım: yayında olanlar ve bitenler (satılan, kaldırılan). */
export default function Ilanlarim() {
  const router = useRouter();
  const { profil } = useOturum();
  const { veri, hata, yenile } = useVeri(() => api.ilanlarim());
  const [sekme, setSekme] = useState<'yayinda' | 'biten'>('yayinda');
  useFocusEffect(useCallback(() => void yenile(), [yenile]));
  const yayinda = veri?.filter((i) => i.aktif && !i.satildi) ?? [];
  const biten = veri?.filter((i) => !i.aktif || i.satildi) ?? [];
  const liste = sekme === 'yayinda' ? yayinda : biten;
  const verebilir = profil?.profil?.durum === 'onayli';
  return (
    <Sayfa
      yenile={yenile}
      alt={
        verebilir ? (
          <Dugme etiket="İlan ver" ikon="arti" onPress={() => router.push('/ilan-ver')} />
        ) : undefined
      }
    >
      {hata ? <Hata metin={hata} yenile={yenile} /> : null}
      {!veri && !hata ? <Yukleniyor /> : null}
      {veri ? (
        <>
          <Secim
            secenekler={[
              ['yayinda', `Yayında (${yayinda.length})`],
              ['biten', `Biten (${biten.length})`],
            ]}
            deger={sekme}
            sec={setSekme}
          />
          {liste.length ? (
            <IlanIzgara ilanlar={liste} />
          ) : (
            <Bos
              ikon="etiket"
              baslik={sekme === 'yayinda' ? 'Yayında ilanınız yok' : 'Biten ilanınız yok'}
            />
          )}
        </>
      ) : null}
    </Sayfa>
  );
}
