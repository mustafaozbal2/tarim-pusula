import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { api, type BenimTalep, type BolgeTalep } from '../../src/api';
import { bugunTr, gun, kg, puanYazi, tl } from '../../src/bicim';
import { useOturum } from '../../src/oturum';
import {
  Baslik,
  Bos,
  Dugme,
  Kart,
  Not,
  Rozet,
  Sayfa,
  useVeri,
  Yazi,
  Yukleniyor,
} from '../../src/ui';

const DURUM = { acik: 'Açık', anlasildi: 'Anlaşıldı', kapandi: 'Kapandı' } as const;

/** Yerel Ürün Köprüsü. Esnaf: taleplerim + talep aç. Çiftçi/bayi: bölgemdeki talepler, teklif ver. */
export default function Talepler() {
  const router = useRouter();
  const { profil } = useOturum();
  const p = profil?.profil;
  const { veri, hata, yukleniyor, yenile } = useVeri(() => api.talepler());
  useFocusEffect(useCallback(() => void yenile(), [yenile]));
  const esnaf = p?.rol === 'esnaf';

  if (!veri && yukleniyor) return <Yukleniyor />;
  return (
    <Sayfa yenile={() => void yenile()}>
      {hata ? <Not>{hata}</Not> : null}
      {p?.durum === 'onay-bekliyor' ? (
        <Not ton="bilgi">
          İşletme bilgileriniz onay bekliyor. Onaydan sonra talep açabilir ve teklif verebilirsiniz.
        </Not>
      ) : null}
      {esnaf ? (
        <>
          <Dugme
            etiket="Ürün talebi aç"
            devreDisi={p?.durum !== 'onayli'}
            onPress={() => router.push('/talep-ac')}
          />
          <Baslik>Taleplerim</Baslik>
          {veri?.benim.length ? (
            veri.benim.map((t) => <BenimKart key={t.id} t={t} yenile={yenile} />)
          ) : (
            <Bos>
              Henüz talep açmadınız. Ürün ve miktarı yazın, bölgedeki çiftçilere haber verelim.
            </Bos>
          )}
        </>
      ) : (
        <>
          <Baslik>Bölgemdeki talepler</Baslik>
          {veri?.bolge.length ? (
            veri.bolge.map((t) => <BolgeKart key={t.id} t={t} />)
          ) : (
            <Bos>Bölgenizde açık talep yok. Yeni talep gelince bildirim göndereceğiz.</Bos>
          )}
        </>
      )}
    </Sayfa>
  );
}

function BenimKart({ t, yenile }: { t: BenimTalep; yenile: () => Promise<void> }) {
  const [mesgul, setMesgul] = useState(false);
  return (
    <Kart>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Yazi kalin>
          {t.urun} · {kg(t.miktarKg)}
        </Yazi>
        <Rozet ton={t.durum === 'acik' ? 'yesil' : 'gri'}>{DURUM[t.durum]}</Rozet>
      </View>
      <Yazi soluk>
        Son tarih {gun(t.sonTarih, bugunTr())}
        {t.fiyatTlKg ? ` · beklenen ${tl(t.fiyatTlKg)}/kg` : ''}
      </Yazi>
      <Yazi>
        {t.teklifSayisi
          ? `${t.teklifSayisi} çiftçi ilgilendi. Mesajlar sekmesinden konuşun.`
          : 'Henüz ilgilenen yok.'}
      </Yazi>
      {t.durum !== 'kapandi' ? (
        <Dugme
          etiket="Talebi kapat"
          tur="yazi"
          mesgul={mesgul}
          onPress={async () => {
            setMesgul(true);
            await api.talepKapat(t.id).catch(() => undefined);
            await yenile();
            setMesgul(false);
          }}
        />
      ) : null}
    </Kart>
  );
}

function BolgeKart({ t }: { t: BolgeTalep }) {
  const router = useRouter();
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  return (
    <Kart>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {t.benimUrunum ? <Rozet>Sizin ürününüz</Rozet> : null}
        {t.ayniIlce ? <Rozet ton="bugday">İlçenizde</Rozet> : null}
        {t.komsu ? <Rozet ton="gri">Komşu ilçe</Rozet> : null}
      </View>
      <Yazi kalin>
        {kg(t.miktarKg)} {t.urun}
      </Yazi>
      <Yazi>
        {t.esnafAdi} · {t.district ? `${t.district}, ` : ''}
        {t.province}
      </Yazi>
      <Yazi soluk>
        Son tarih {gun(t.sonTarih, bugunTr())}
        {t.fiyatTlKg ? ` · beklenen ${tl(t.fiyatTlKg)}/kg` : ' · fiyat teklifinize açık'} ·{' '}
        {puanYazi(t.esnafPuan)}
      </Yazi>
      {t.aciklama ? <Yazi>{t.aciklama}</Yazi> : null}
      {hata ? <Not>{hata}</Not> : null}
      <Dugme
        etiket={t.sohbetId ? 'Mesajlara git' : 'Teklif ver'}
        mesgul={mesgul}
        onPress={async () => {
          if (t.sohbetId) return router.push(`/sohbet/${t.sohbetId}`);
          setMesgul(true);
          setHata(null);
          try {
            const r = await api.talepIlgi(t.id);
            router.push(`/sohbet/${r.sohbetId}`);
          } catch (e) {
            setHata((e as Error).message);
          } finally {
            setMesgul(false);
          }
        }}
      />
    </Kart>
  );
}
