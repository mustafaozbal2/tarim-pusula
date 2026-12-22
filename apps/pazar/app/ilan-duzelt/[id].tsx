import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { api, type IlanAyrinti } from '../../src/api';
import { sayi, telefon } from '../../src/bicim';
import { FotoYerleri } from '../../src/Fotolar';
import { IlanFoto } from '../../src/IlanFoto';
import { telefonGoster } from '../../src/iletisim';
import { Alan, Dugme, Hata, Kart, Not, Onay, Sayfa, useVeri, Yazi, Yukleniyor } from '../../src/ui';

/** Yayındaki ilanın metnini, miktarını, telefonunu ve fotoğraflarını düzeltme. Fiyat ilan sayfasından değişir. */
export default function IlanDuzelt() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { veri, hata, yenile } = useVeri(() => api.ilan(id), [id]);
  if (hata && !veri)
    return (
      <Sayfa>
        <Hata metin={hata} yenile={yenile} />
      </Sayfa>
    );
  if (!veri)
    return (
      <Sayfa>
        <Yukleniyor />
      </Sayfa>
    );
  if (!veri.benim || !veri.aktif || veri.satildiAt)
    return (
      <Sayfa>
        <Not>Bu ilan düzeltilemez.</Not>
      </Sayfa>
    );
  return <Form i={veri} yenile={yenile} />;
}

function Form({ i, yenile }: { i: IlanAyrinti; yenile: () => Promise<void> }) {
  const router = useRouter();
  const [baslik, setBaslik] = useState(i.baslik);
  const [aciklama, setAciklama] = useState(i.aciklama);
  const [miktar, setMiktar] = useState(i.miktarKg ? i.miktarKg.toLocaleString('tr-TR') : '');
  const [telAcik, setTelAcik] = useState(!!i.telefon);
  const [tel, setTel] = useState(i.telefon ? telefonGoster(i.telefon) : '');
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  // Aynı sıraya yeni fotoğraf konunca resim yeniden okunsun.
  const [surum, setSurum] = useState(0);

  const kaydet = async () => {
    setHata(null);
    const m = sayi(miktar);
    if (baslik.trim().length < 3) return setHata('Başlık en az 3 harf olmalı');
    if (aciklama.trim().length < 3) return setHata('Kısa bir açıklama yazın');
    if (i.miktarKg && !m) return setHata('Miktarı kilogram olarak yazın');
    const t = telAcik ? telefon(tel) : null;
    if (telAcik && !t) return setHata('Cep telefonunu 05xx xxx xx xx biçiminde yazın');
    setMesgul(true);
    try {
      await api.ilanDuzelt(i.id, {
        baslik: baslik.trim(),
        aciklama: aciklama.trim(),
        telefon: t,
        ...(i.miktarKg ? { miktarKg: m! } : {}),
      });
      if (router.canGoBack()) router.back();
      else router.replace(`/ilan/${i.id}`);
    } catch (e) {
      setHata((e as Error).message);
    } finally {
      setMesgul(false);
    }
  };

  return (
    <Sayfa
      alt={
        <>
          {hata ? <Not>{hata}</Not> : null}
          <Dugme etiket="Kaydet" mesgul={mesgul} onPress={() => void kaydet()} />
        </>
      }
    >
      <Kart>
        <Yazi kalin>Fotoğraf</Yazi>
        <FotoYerleri
          mesgul={mesgul}
          dolu={[0, 1, 2].map((sira) =>
            i.fotolar.includes(sira) ? (
              <IlanFoto
                key={`${sira}-${surum}`}
                ilanId={i.id}
                sira={sira}
                kategori={i.kategori}
                yukseklik={100}
                aciklama={`Fotoğraf ${sira + 1}`}
              />
            ) : null,
          )}
          ekle={async (sira, f) => {
            await api.fotoYukle(i.id, sira, f.mime, f.veri);
            await yenile();
            setSurum((v) => v + 1);
          }}
          sil={async (sira) => {
            await api.fotoSil(i.id, sira);
            await yenile();
          }}
        />
        <Yazi soluk>Fotoğraf değişikliği hemen kaydedilir.</Yazi>
      </Kart>
      <Kart>
        <Alan etiket="Başlık" value={baslik} onChangeText={setBaslik} maxLength={80} />
        {i.miktarKg ? (
          <Alan
            etiket="Kalan miktar"
            ek="kg"
            value={miktar}
            onChangeText={setMiktar}
            keyboardType="decimal-pad"
          />
        ) : null}
        <Alan
          etiket="Açıklama"
          value={aciklama}
          onChangeText={setAciklama}
          multiline
          maxLength={2000}
        />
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
          />
        ) : null}
      </Kart>
    </Sayfa>
  );
}
