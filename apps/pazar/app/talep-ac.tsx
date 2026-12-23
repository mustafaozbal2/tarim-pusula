import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { api } from '../src/api';
import { bugunTr, gun, gunEkle, kg, sayi, tl } from '../src/bicim';
import { HalFiyatlari } from '../src/HalFiyati';
import { useGonderim } from '../src/kimlik';
import { ListeSec } from '../src/Sec';
import { Alan, Bos, Dugme, Kart, Not, Sayfa, Secim, useVeri, Yanyana, Yazi } from '../src/ui';

const SURELER = [
  ['1', 'Yarın'],
  ['3', '3 gün'],
  ['7', '1 hafta'],
  ['14', '2 hafta'],
  ['30', '1 ay'],
] as const;

/** Adresteki sayıyı kullanıcının yazdığı biçime çevirir (1234.5 → "1234,5"). */
const yazilan = (x: string | undefined) => (x && Number(x) > 0 ? x.replace('.', ',') : '');

/** Esnaf ürün talebi: ürün, miktar, son tarih, isteğe bağlı fiyat beklentisi. */
export default function TalepAc() {
  const router = useRouter();
  const urunler = useVeri(() => api.urunler());
  // "Aynısını yeniden iste": eski talebin bilgileri dolu gelir, esnaf bakıp yayınlar.
  const p = useLocalSearchParams<{
    urun?: string;
    miktar?: string;
    fiyat?: string;
    not?: string;
  }>();
  const [secilen, setUrun] = useState<{ id: string; ad: string } | null>(null);
  const urun = secilen ?? urunler.veri?.find((u) => u.id === p.urun) ?? null;
  const [miktar, setMiktar] = useState(yazilan(p.miktar));
  const [sure, setSure] = useState<(typeof SURELER)[number][0]>('3');
  const [fiyat, setFiyat] = useState(yazilan(p.fiyat));
  const [aciklama, setAciklama] = useState(p.not ?? '');
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [bitti, setBitti] = useState<{ bildirilen: number | null } | null>(null);
  const gonderim = useGonderim();
  const m = sayi(miktar);
  const f = sayi(fiyat);
  const sonTarih = gunEkle(bugunTr(), Number(sure));

  const gonder = async () => {
    setHata(null);
    if (!urun) return setHata('Ürünü seçin');
    if (!m) return setHata('Miktarı kilogram olarak yazın');
    if (fiyat.trim() && !f) return setHata('Kilo fiyatını sayıyla yazın ya da boş bırakın');
    setMesgul(true);
    try {
      const b = {
        cropId: urun.id,
        miktarKg: m,
        sonTarih,
        fiyatTlKg: f,
        aciklama: aciklama.trim() || null,
      };
      const x = await api.talepAc({ ...b, istemciNo: gonderim.al(b) });
      gonderim.bitti();
      setBitti(x);
    } catch (e) {
      setHata((e as Error).message);
    } finally {
      setMesgul(false);
    }
  };

  if (bitti)
    return (
      <Sayfa>
        <Kart>
          <Bos
            ikon="tamam"
            baslik="Talebiniz yayında"
            eylem={{
              etiket: 'Taleplerime dön',
              onPress: () => (router.canGoBack() ? router.back() : router.replace('/')),
            }}
          >
            {bitti.bildirilen
              ? `Bu ürünü yetiştiren ${bitti.bildirilen} çiftçiye haber verdik. Teklifler Mesajlar'a gelir.`
              : "Bölgenizdeki çiftçiler talebi Pazar sayfasında görür. Teklifler Mesajlar'a gelir."}
          </Bos>
        </Kart>
      </Sayfa>
    );
  return (
    <Sayfa
      alt={
        <>
          {hata ? <Not>{hata}</Not> : null}
          <Dugme etiket="Talebi yayınla" mesgul={mesgul} onPress={() => void gonder()} />
        </>
      }
    >
      <Kart>
        <ListeSec
          etiket="Ürün"
          yerTutucu="Ürün seçin"
          deger={urun?.ad ?? null}
          secenekler={urunler.veri}
          sec={setUrun}
        />
        {urunler.hata ? <Not>{urunler.hata}</Not> : null}
        <Yanyana>
          {[
            <Alan
              key="m"
              etiket="Miktar"
              ek="kg"
              value={miktar}
              onChangeText={setMiktar}
              keyboardType="decimal-pad"
              placeholder="100"
            />,
            <Alan
              key="f"
              etiket="Kilo fiyatı"
              ek="TL"
              value={fiyat}
              onChangeText={setFiyat}
              keyboardType="decimal-pad"
              placeholder="Boş olabilir"
            />,
          ]}
        </Yanyana>
        {m && f ? (
          <Yazi soluk>
            {kg(m)} × {tl(f)} = {tl(m * f)}
          </Yazi>
        ) : null}
        {urun ? <HalFiyatlari urunId={urun.id} /> : null}
      </Kart>
      <Kart>
        <Yazi kalin>Ne zamana kadar lazım? ({gun(sonTarih, bugunTr())})</Yazi>
        <Secim secenekler={SURELER} deger={sure} sec={setSure} />
        <Alan
          etiket="Not (isteğe bağlı)"
          value={aciklama}
          onChangeText={setAciklama}
          multiline
          maxLength={300}
          placeholder="Salkım domates, dükkâna teslim"
        />
      </Kart>
    </Sayfa>
  );
}
