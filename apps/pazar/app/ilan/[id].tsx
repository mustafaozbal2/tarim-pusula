import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { api, kategoriAdi } from '../../src/api';
import { puanYazi, tl } from '../../src/bicim';
import { Alan, Dugme, Kart, Not, Rozet, Sayfa, useVeri, Yazi, Yukleniyor } from '../../src/ui';

export default function IlanAyrinti() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { veri: i, hata, yenile } = useVeri(() => api.ilan(id), [id]);
  const [metin, setMetin] = useState('Merhaba, ilan hâlâ geçerli mi?');
  const [mesgul, setMesgul] = useState(false);
  const [islemHata, setIslemHata] = useState<string | null>(null);

  if (hata)
    return (
      <Sayfa>
        <Not>{hata}</Not>
      </Sayfa>
    );
  if (!i) return <Yukleniyor />;

  const calistir = async (fn: () => Promise<void>) => {
    setMesgul(true);
    setIslemHata(null);
    try {
      await fn();
    } catch (e) {
      setIslemHata((e as Error).message);
    } finally {
      setMesgul(false);
    }
  };

  return (
    <Sayfa>
      <Kart>
        <Rozet ton="gri">{kategoriAdi(i.kategori)}</Rozet>
        <Yazi kalin>{i.baslik}</Yazi>
        <Yazi kalin>{tl(i.fiyatTl)}</Yazi>
        <Yazi>{i.durumUrun === 'sifir' ? 'Sıfır' : 'İkinci el'}</Yazi>
        <Yazi>{i.aciklama}</Yazi>
        {!i.aktif ? <Not ton="bilgi">Bu ilan yayından kaldırıldı.</Not> : null}
      </Kart>
      <Kart>
        <Yazi kalin>{i.sahipAdi}</Yazi>
        <Yazi soluk>
          {i.sahipRol === 'bayi' ? 'Onaylı bayi · ' : ''}
          {i.district ? `${i.district}, ` : ''}
          {i.province} · {puanYazi(i.sahipPuan)}
        </Yazi>
      </Kart>
      {islemHata ? <Not>{islemHata}</Not> : null}
      {i.benim ? (
        i.aktif ? (
          <Dugme
            etiket="İlanı kaldır"
            tur="tehlike"
            mesgul={mesgul}
            onPress={() =>
              void calistir(async () => {
                await api.ilanKaldir(i.id);
                await yenile();
              })
            }
          />
        ) : null
      ) : i.sohbetId ? (
        <Dugme etiket="Mesajlara git" onPress={() => router.push(`/sohbet/${i.sohbetId}`)} />
      ) : (
        <Kart>
          <Alan
            etiket="Satıcıya mesaj"
            value={metin}
            onChangeText={setMetin}
            multiline
            maxLength={1000}
          />
          <Dugme
            etiket="Mesaj gönder"
            mesgul={mesgul}
            devreDisi={!metin.trim()}
            onPress={() =>
              void calistir(async () => {
                const r = await api.ilanIlgi(i.id, metin.trim());
                router.replace(`/sohbet/${r.sohbetId}`);
              })
            }
          />
          <Yazi soluk>
            Telefon numaranız satıcıya gösterilmez. Kapora ve ön ödeme istenirse dikkatli olun.
          </Yazi>
        </Kart>
      )}
    </Sayfa>
  );
}
