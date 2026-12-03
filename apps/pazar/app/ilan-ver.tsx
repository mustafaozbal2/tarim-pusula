import { useRouter } from 'expo-router';
import { useState } from 'react';
import { api, KATEGORILER, type Kategori } from '../src/api';
import { sayi } from '../src/bicim';
import { useOturum } from '../src/oturum';
import { Alan, Dugme, Kart, Not, Sayfa, Secim, Yazi } from '../src/ui';

export default function IlanVer() {
  const router = useRouter();
  const { profil } = useOturum();
  const [kategori, setKategori] = useState<Kategori | null>(null);
  const [durum, setDurum] = useState<'sifir' | 'ikinci-el'>('ikinci-el');
  const [baslik, setBaslik] = useState('');
  const [aciklama, setAciklama] = useState('');
  const [fiyat, setFiyat] = useState('');
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const gonder = async () => {
    setHata(null);
    const f = sayi(fiyat);
    if (!kategori) return setHata('Kategori seçin');
    if (baslik.trim().length < 3) return setHata('Başlık en az 3 harf olmalı');
    if (aciklama.trim().length < 3) return setHata('Kısa bir açıklama yazın');
    if (!f) return setHata('Fiyatı TL olarak yazın');
    setMesgul(true);
    try {
      const r = await api.ilanVer({
        kategori,
        baslik: baslik.trim(),
        aciklama: aciklama.trim(),
        fiyatTl: f,
        durumUrun: durum,
      });
      router.replace(`/ilan/${r.id}`);
    } catch (e) {
      setHata((e as Error).message);
    } finally {
      setMesgul(false);
    }
  };

  return (
    <Sayfa>
      {profil?.profil?.durum === 'onay-bekliyor' ? (
        <Not ton="bilgi">Bayi hesabınız onay bekliyor; onaydan sonra ilan verebilirsiniz.</Not>
      ) : null}
      <Kart>
        <Yazi kalin>Kategori</Yazi>
        <Secim secenekler={KATEGORILER} deger={kategori} sec={setKategori} />
        <Secim
          secenekler={[
            ['ikinci-el', 'İkinci el'],
            ['sifir', 'Sıfır'],
          ]}
          deger={durum}
          sec={setDurum}
        />
      </Kart>
      <Kart>
        <Alan
          etiket="Başlık"
          value={baslik}
          onChangeText={setBaslik}
          maxLength={80}
          placeholder="Ör. 2015 model 75 beygir traktör"
        />
        <Alan
          etiket="Açıklama"
          value={aciklama}
          onChangeText={setAciklama}
          multiline
          maxLength={2000}
          placeholder="Durumu, çalışma saati, garanti, teslim şekli"
        />
        <Alan
          etiket="Fiyat (TL)"
          value={fiyat}
          onChangeText={setFiyat}
          keyboardType="decimal-pad"
        />
        <Yazi soluk>İlan, pazar profilinizdeki il ve ilçeyle yayınlanır.</Yazi>
      </Kart>
      {hata ? <Not>{hata}</Not> : null}
      <Dugme etiket="İlanı yayınla" mesgul={mesgul} onPress={() => void gonder()} />
    </Sayfa>
  );
}
