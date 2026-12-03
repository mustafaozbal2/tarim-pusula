import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { api } from '../src/api';
import { bugunTr, gun, gunEkle, sayi } from '../src/bicim';
import { Alan, Dugme, Kart, Not, Sayfa, Secim, useVeri, Yazi, Yukleniyor } from '../src/ui';

const SURELER = [
  ['1', 'Yarın'],
  ['3', '3 gün'],
  ['7', '1 hafta'],
  ['14', '2 hafta'],
] as const;

/** Esnaf ürün talebi: ürün, miktar, son tarih, isteğe bağlı fiyat beklentisi. */
export default function TalepAc() {
  const router = useRouter();
  const urunler = useVeri(() => api.urunler());
  const [ara, setAra] = useState('');
  const [urun, setUrun] = useState<string | null>(null);
  const [miktar, setMiktar] = useState('');
  const [sure, setSure] = useState<(typeof SURELER)[number][0]>('3');
  const [fiyat, setFiyat] = useState('');
  const [aciklama, setAciklama] = useState('');
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [sonuc, setSonuc] = useState<number | null>(null);

  const liste = useMemo(() => {
    const t = ara.trim().toLocaleLowerCase('tr');
    const u = [...(urunler.veri ?? [])].sort(
      (a, b) =>
        (a.commonRank ?? 99) - (b.commonRank ?? 99) || a.nameTr.localeCompare(b.nameTr, 'tr'),
    );
    return (t ? u.filter((x) => x.nameTr.toLocaleLowerCase('tr').includes(t)) : u).slice(0, 12);
  }, [urunler.veri, ara]);

  const gonder = async () => {
    setHata(null);
    const m = sayi(miktar);
    if (!urun) return setHata('Ürünü seçin');
    if (!m) return setHata('Miktarı kilogram olarak yazın');
    setMesgul(true);
    try {
      const r = await api.talepAc({
        cropId: urun,
        miktarKg: m,
        sonTarih: gunEkle(bugunTr(), Number(sure)),
        fiyatTlKg: sayi(fiyat),
        aciklama: aciklama.trim() || null,
      });
      setSonuc(r.bildirilen);
    } catch (e) {
      setHata((e as Error).message);
    } finally {
      setMesgul(false);
    }
  };

  if (sonuc !== null)
    return (
      <Sayfa>
        <Kart>
          <Yazi kalin>Talebiniz yayında.</Yazi>
          <Yazi>
            {sonuc
              ? `Bölgenizde bu ürünü yetiştiren ${sonuc} çiftçiye bildirim gönderdik.`
              : 'Bölgenizde bildirim açık çiftçi bulunamadı; talep yine de bölge listesinde görünür.'}
          </Yazi>
          <Yazi soluk>Teklifler Mesajlar sekmesine gelir.</Yazi>
        </Kart>
        <Dugme etiket="Taleplerime dön" onPress={() => router.back()} />
      </Sayfa>
    );
  if (urunler.yukleniyor && !urunler.veri) return <Yukleniyor />;
  return (
    <Sayfa>
      <Kart>
        <Alan etiket="Ürün ara" value={ara} onChangeText={setAra} placeholder="Ör. domates" />
        <Secim
          secenekler={liste.map((u) => [u.id, u.nameTr] as const)}
          deger={urun}
          sec={setUrun}
        />
      </Kart>
      <Kart>
        <Alan
          etiket="Miktar (kg)"
          value={miktar}
          onChangeText={setMiktar}
          keyboardType="decimal-pad"
          placeholder="Ör. 100"
        />
        <Yazi soluk>
          Ne zamana kadar lazım? ({gun(gunEkle(bugunTr(), Number(sure)), bugunTr())})
        </Yazi>
        <Secim secenekler={SURELER} deger={sure} sec={setSure} />
        <Alan
          etiket="Beklediğiniz fiyat, TL/kg (isteğe bağlı)"
          value={fiyat}
          onChangeText={setFiyat}
          keyboardType="decimal-pad"
        />
        <Alan
          etiket="Not (isteğe bağlı)"
          value={aciklama}
          onChangeText={setAciklama}
          multiline
          maxLength={300}
          placeholder="Ör. salkım domates, dükkâna teslim"
        />
      </Kart>
      {hata ? <Not>{hata}</Not> : null}
      <Dugme etiket="Talebi yayınla" mesgul={mesgul} onPress={() => void gonder()} />
    </Sayfa>
  );
}
