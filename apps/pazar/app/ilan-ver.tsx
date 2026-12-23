import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../src/Metin';
import { api, KATEGORILER, type Kategori } from '../src/api';
import { kg, sayi, telefon, tl } from '../src/bicim';
import { FotoYerleri, SecilenResim, type SecilenFoto } from '../src/Fotolar';
import { HalFiyatlari } from '../src/HalFiyati';
import { Ikon } from '../src/Ikon';
import { yer } from '../src/IlanKarti';
import { kategoriRengi } from '../src/IlanFoto';
import { useGonderim } from '../src/kimlik';
import { useOturum } from '../src/oturum';
import { ListeSec } from '../src/Sec';
import {
  Alan,
  Baslik,
  Dugme,
  Kart,
  Not,
  Onay,
  r,
  Sayfa,
  Secim,
  useVeri,
  Yanyana,
  yazi,
  Yazi,
} from '../src/ui';

/** İlan verme. Ürün (mahsul) ilanında başlık seçilen üründen gelir, fiyat TL/kg'dır. */
export default function IlanVer() {
  const router = useRouter();
  const p = useLocalSearchParams<{ kategori?: string }>();
  const { profil } = useOturum();
  const [kategori, setKategori] = useState<Kategori | null>(
    KATEGORILER.find(([k]) => k === p.kategori)?.[0] ?? null,
  );
  const mahsul = kategori === 'mahsul';
  const urunler = useVeri(() => api.urunler());
  const [urun, setUrun] = useState<{ id: string; ad: string } | null>(profil?.urunlerim[0] ?? null);
  const [miktar, setMiktar] = useState('');
  const [durum, setDurum] = useState<'sifir' | 'ikinci-el'>('ikinci-el');
  const [baslik, setBaslik] = useState('');
  const [aciklama, setAciklama] = useState('');
  const [fiyat, setFiyat] = useState('');
  const [telAcik, setTelAcik] = useState(false);
  const [tel, setTel] = useState('');
  const [fotolar, setFotolar] = useState<(SecilenFoto | null)[]>([null, null, null]);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const gonderim = useGonderim();
  const f = sayi(fiyat);
  const m = sayi(miktar);

  const gonder = async () => {
    setHata(null);
    if (!kategori) return setHata('Ne sattığınızı seçin');
    if (mahsul && !urun) return setHata('Ürünü seçin');
    if (mahsul && !m) return setHata('Miktarı kilogram olarak yazın');
    if (!mahsul && baslik.trim().length < 3) return setHata('Başlık en az 3 harf olmalı');
    if (aciklama.trim().length < 3) return setHata('Kısa bir açıklama yazın');
    if (!f) return setHata(mahsul ? 'Kilo fiyatını yazın' : 'Fiyatı TL olarak yazın');
    const t = telAcik ? telefon(tel) : null;
    if (telAcik && !t) return setHata('Cep telefonunu 05xx xxx xx xx biçiminde yazın');
    setMesgul(true);
    try {
      const b = {
        kategori,
        baslik: baslik.trim() || urun!.ad,
        aciklama: aciklama.trim(),
        fiyatTl: f,
        durumUrun: mahsul ? ('sifir' as const) : durum,
        telefon: t,
        ...(mahsul ? { cropId: urun!.id, miktarKg: m! } : {}),
      };
      const i = await api.ilanVer({ ...b, istemciNo: gonderim.al(b) });
      // Fotoğraflar ilandan sonra yüklenir; biri yüklenmezse ilan yayında kalır, düzeltme sayfasından eklenir.
      let yuklenmeyen = 0;
      for (const [sira, x] of fotolar.entries())
        if (x) await api.fotoYukle(i.id, sira, x.mime, x.veri).catch(() => void yuklenmeyen++);
      gonderim.bitti();
      router.replace(`/ilan/${i.id}?yeni=1${yuklenmeyen ? `&eksik=${yuklenmeyen}` : ''}`);
    } catch (e) {
      setHata((e as Error).message);
    } finally {
      setMesgul(false);
    }
  };

  if (profil?.profil && profil.profil.durum !== 'onayli')
    return (
      <Sayfa>
        <Not ton="bilgi">
          {profil.profil.durum === 'askida'
            ? 'Hesabınız pazarda askıya alındı.'
            : 'Bayi hesabınız onay bekliyor; onaydan sonra ilan verebilirsiniz.'}
        </Not>
      </Sayfa>
    );

  return (
    <Sayfa
      alt={
        <>
          {hata ? <Not>{hata}</Not> : null}
          <Dugme etiket="İlanı yayınla" mesgul={mesgul} onPress={() => void gonder()} />
        </>
      }
    >
      <Baslik>Ne satıyorsunuz?</Baslik>
      <View style={s.izgara}>
        {KATEGORILER.map(([k, ad]) => {
          const secili = k === kategori;
          const [zemin, cizgi] = kategoriRengi(k);
          return (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityLabel={ad}
              accessibilityState={{ selected: secili }}
              onPress={() => setKategori(k)}
              style={[s.kategori, { backgroundColor: secili ? r.forest : zemin }]}
            >
              <Ikon ad={k} boy={26} renk={secili ? '#FFFFFF' : cizgi} kalinlik={1.8} />
              <Text style={[s.kategoriAd, { color: secili ? '#FFFFFF' : r.ink }]}>{ad}</Text>
            </Pressable>
          );
        })}
      </View>

      {kategori ? (
        <>
          <Kart>
            {mahsul ? (
              <>
                <ListeSec
                  etiket="Ürün"
                  yerTutucu="Ürün seçin"
                  deger={urun?.ad ?? null}
                  secenekler={urunler.veri}
                  sec={setUrun}
                />
                <Yanyana>
                  {[
                    <Alan
                      key="m"
                      etiket="Miktar"
                      ek="kg"
                      value={miktar}
                      onChangeText={setMiktar}
                      keyboardType="decimal-pad"
                      placeholder="500"
                    />,
                    <Alan
                      key="f"
                      etiket="Kilo fiyatı"
                      ek="TL"
                      value={fiyat}
                      onChangeText={setFiyat}
                      keyboardType="decimal-pad"
                      placeholder="25"
                    />,
                  ]}
                </Yanyana>
                {m && f ? (
                  <Yazi soluk>
                    {kg(m)} × {tl(f)} = {tl(m * f)}
                  </Yazi>
                ) : null}
                {urun ? <HalFiyatlari urunId={urun.id} /> : null}
              </>
            ) : (
              <>
                <Alan
                  etiket="Başlık"
                  value={baslik}
                  onChangeText={setBaslik}
                  maxLength={80}
                  placeholder="2015 model 75 beygir traktör"
                />
                <Secim
                  secenekler={[
                    ['ikinci-el', 'İkinci el'],
                    ['sifir', 'Sıfır'],
                  ]}
                  deger={durum}
                  sec={setDurum}
                />
                <Alan
                  etiket="Fiyat"
                  ek="TL"
                  value={fiyat}
                  onChangeText={setFiyat}
                  keyboardType="decimal-pad"
                  ipucu={f && f >= 1000 ? tl(f) : undefined}
                />
              </>
            )}
            <Alan
              etiket="Açıklama"
              value={aciklama}
              onChangeText={setAciklama}
              multiline
              maxLength={2000}
              placeholder={
                mahsul
                  ? 'Çeşidi, hasat tarihi, kasalı mı, teslim şekli'
                  : 'Durumu, çalışma saati, garanti, teslim şekli'
              }
            />
          </Kart>

          <Kart>
            <Yazi kalin>Fotoğraf</Yazi>
            <FotoYerleri
              mesgul={mesgul}
              dolu={fotolar.map((x, i) => (x ? <SecilenResim key={i} f={x} sira={i} /> : null))}
              ekle={(sira, x) => setFotolar((l) => l.map((y, i) => (i === sira ? x : y)))}
              sil={(sira) => setFotolar((l) => l.map((y, i) => (i === sira ? null : y)))}
            />
            <Yazi soluk>Gün ışığında çekilmiş fotoğraf daha çabuk sattırır.</Yazi>
          </Kart>

          <Kart>
            <Onay deger={telAcik} sec={setTelAcik}>
              Telefon numaram ilanda görünsün
            </Onay>
            {telAcik ? (
              <Alan
                etiket="Cep telefonu"
                value={tel}
                onChangeText={setTel}
                keyboardType="phone-pad"
                placeholder="05xx xxx xx xx"
                ipucu="Numaranızı ilana bakan herkes görür; arar ya da WhatsApp'tan yazar."
              />
            ) : (
              <Yazi soluk>Kapalıyken alıcılar yalnız uygulamadan mesaj yazar.</Yazi>
            )}
          </Kart>
          {profil?.profil ? (
            <Yazi soluk>İlan yeri: {yer(profil.profil)}. Hesabım sayfasından değişir.</Yazi>
          ) : null}
        </>
      ) : null}
    </Sayfa>
  );
}

const s = StyleSheet.create({
  izgara: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kategori: {
    width: '22.5%',
    flexGrow: 1,
    minHeight: 84,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 4,
  },
  kategoriAd: { fontFamily: yazi.bold, fontSize: 12, textAlign: 'center' },
});
