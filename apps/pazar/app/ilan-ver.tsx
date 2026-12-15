import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, View } from 'react-native';
import { api, KATEGORILER, type Kategori } from '../src/api';
import { sayi, telefon } from '../src/bicim';
import { sigdir } from '../src/foto';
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
  const [tel, setTel] = useState('');
  const [telOnay, setTelOnay] = useState(false);
  const [fotolar, setFotolar] = useState<{ uri: string; veri: string; mime: string }[]>([]);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const fotoSec = async () => {
    setHata(null);
    if (fotolar.length >= 3) return;
    try {
      let son: string | null = null;
      const r = await sigdir(async (kalite) => {
        const x = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: kalite,
          base64: true,
        });
        if (x.canceled || !x.assets[0]?.base64) return null;
        son = x.assets[0].uri;
        return x.assets[0].base64;
      });
      if (r === 'buyuk') return setHata('Fotoğraf çok büyük; daha küçük bir fotoğraf seçin');
      if (!r || !son) return;
      setFotolar((f) => [...f, { uri: son!, veri: r.veri, mime: r.mime }]);
    } catch {
      setHata('Fotoğraf seçilemedi. Galeri iznini kontrol edin.');
    }
  };

  const gonder = async () => {
    setHata(null);
    const f = sayi(fiyat);
    if (!kategori) return setHata('Kategori seçin');
    if (baslik.trim().length < 3) return setHata('Başlık en az 3 harf olmalı');
    if (aciklama.trim().length < 3) return setHata('Kısa bir açıklama yazın');
    if (!f) return setHata('Fiyatı TL olarak yazın');
    const t = tel.trim() ? telefon(tel) : null;
    if (tel.trim() && !t) return setHata('Cep telefonunu 05xx xxx xx xx biçiminde yazın');
    if (t && !telOnay)
      return setHata('Numaranızın ilanda görünmesini onaylayın ya da alanı boş bırakın');
    setMesgul(true);
    try {
      const r = await api.ilanVer({
        kategori,
        baslik: baslik.trim(),
        aciklama: aciklama.trim(),
        fiyatTl: f,
        durumUrun: durum,
        telefon: t,
      });
      // Fotoğraflar ilandan sonra yüklenir; biri yüklenmezse ilan yine de yayında kalır, ayrıntıda söylenir.
      let yuklenmeyen = 0;
      for (const [sira, f] of fotolar.entries())
        await api.fotoYukle(r.id, sira, f.mime, f.veri).catch(() => void yuklenmeyen++);
      if (yuklenmeyen)
        setHata(`${yuklenmeyen} fotoğraf yüklenemedi; ilan yayında, sonra tekrar ekleyemezsiniz.`);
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
      <Kart>
        <Alan
          etiket="Telefon (isteğe bağlı)"
          value={tel}
          onChangeText={setTel}
          keyboardType="phone-pad"
          placeholder="05xx xxx xx xx"
        />
        <Secim
          secenekler={[
            ['hayir', 'Numaram görünmesin'],
            ['evet', 'Numaram ilanda görünsün'],
          ]}
          deger={telOnay ? 'evet' : 'hayir'}
          sec={(v) => setTelOnay(v === 'evet')}
        />
        <Yazi soluk>
          Yazarsanız numaranız ilanda herkese görünür; alıcılar arar ya da WhatsApp'tan yazar. Boş
          bırakırsanız yalnız uygulama içi mesajla ulaşılır.
        </Yazi>
      </Kart>
      <Kart>
        <Yazi kalin>Fotoğraf (en çok 3)</Yazi>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {fotolar.map((f, i) => (
            <Image
              key={f.uri + i}
              source={{ uri: f.uri }}
              style={{ width: 96, height: 72, borderRadius: 8 }}
              accessibilityLabel={`Seçilen fotoğraf ${i + 1}`}
            />
          ))}
        </View>
        {fotolar.length < 3 ? (
          <Dugme etiket="Fotoğraf ekle" tur="ikinci" onPress={() => void fotoSec()} />
        ) : null}
        {fotolar.length ? (
          <Dugme
            etiket="Sonuncuyu çıkar"
            tur="ikinci"
            onPress={() => setFotolar((f) => f.slice(0, -1))}
          />
        ) : null}
      </Kart>
      {hata ? <Not>{hata}</Not> : null}
      <Dugme etiket="İlanı yayınla" mesgul={mesgul} onPress={() => void gonder()} />
    </Sayfa>
  );
}
