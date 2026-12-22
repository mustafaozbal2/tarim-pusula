import { useEffect, useState } from 'react';
import { Image, Platform, View, type DimensionValue } from 'react-native';
import { fotoBasligi, fotoUri, type Kategori } from './api';
import { Ikon } from './Ikon';

/** Kategorinin zemin ve çizgi rengi (fotoğrafsız ilan). */
const RENK: Record<Kategori, readonly [string, string]> = {
  mahsul: ['#FBE9D7', '#A8481B'],
  traktor: ['#DDF1EE', '#1F6E6D'],
  ekipman: ['#FFF1CC', '#7A5400'],
  sulama: ['#DCEBF3', '#1D5B7A'],
  'yedek-parca': ['#E8E9F1', '#474E72'],
  'tohum-fide': ['#E3F2DC', '#35702A'],
  diger: ['#EDF0F0', '#4A5F5E'],
};
export const kategoriRengi = (k: Kategori) => RENK[k] ?? RENK.diger;

/**
 * İlan fotoğrafı. Fotoğraf ucu oturum ister; tarayıcı resim isteğine başlık ekleyemediği için web'de içerik fetch ile
 * alınır. Fotoğraf yoksa ya da yüklenmezse kategori simgesi görünür.
 */
export function IlanFoto({
  ilanId,
  sira,
  kategori,
  genislik = '100%',
  yukseklik,
  kose = 0,
  aciklama,
}: {
  ilanId: string;
  sira: number | null;
  kategori: Kategori;
  genislik?: DimensionValue;
  yukseklik: number;
  kose?: number;
  aciklama: string;
}) {
  const [web, setWeb] = useState<string | null>(null);
  const [hata, setHata] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web' || sira === null) return;
    let adres: string | null = null;
    let iptal = false;
    void fetch(fotoUri(ilanId, sira), { headers: fotoBasligi() })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((b) => {
        if (iptal) return;
        adres = URL.createObjectURL(b);
        setWeb(adres);
      })
      .catch(() => setHata(true));
    return () => {
      iptal = true;
      if (adres) URL.revokeObjectURL(adres);
    };
  }, [ilanId, sira]);
  const [zemin, cizgi] = kategoriRengi(kategori);
  const kaynak =
    sira === null || hata
      ? null
      : Platform.OS === 'web'
        ? web && { uri: web }
        : { uri: fotoUri(ilanId, sira), headers: fotoBasligi() };
  return (
    <View
      style={{
        width: genislik,
        height: yukseklik,
        borderRadius: kose,
        overflow: 'hidden',
        backgroundColor: zemin,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {kaynak ? (
        <Image
          source={kaynak}
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
          accessibilityLabel={aciklama}
          onError={() => setHata(true)}
        />
      ) : (
        <Ikon ad={kategori} boy={Math.min(56, yukseklik * 0.45)} renk={cizgi} kalinlik={1.5} />
      )}
    </View>
  );
}
