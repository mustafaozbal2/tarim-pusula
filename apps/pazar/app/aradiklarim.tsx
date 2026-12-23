import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { api, type KayitliArama } from '../src/api';
import { aramaOzeti } from '../src/arama';
import { IlanIzgara } from '../src/IlanKarti';
import { OnayliDugme } from '../src/OnayliDugme';
import { useOturum } from '../src/oturum';
import {
  Bos,
  Dugme,
  Hata,
  Kart,
  Not,
  r,
  Rozet,
  Sayfa,
  Sayi,
  useOdak,
  useVeri,
  Yazi,
  Yukleniyor,
} from '../src/ui';

/** Kayıtlı aramalar: çıkan ilanlar burada görünür, istenirse telefona bildirim gelir (günde en çok 3). */
export default function Aradiklarim() {
  const router = useRouter();
  const { veri, hata, yenile } = useVeri(() => api.aramalar());
  useOdak(yenile);
  return (
    <Sayfa yenile={yenile}>
      {hata ? <Hata metin={hata} yenile={yenile} /> : null}
      {!veri && !hata ? <Yukleniyor /> : null}
      {veri?.length ? (
        <>
          {veri.map((a) => (
            <Arama key={a.id} a={a} yenile={yenile} />
          ))}
          <Yazi soluk>Telefona günde en çok 3 bildirim gelir. Çıkan her ilan burada görünür.</Yazi>
        </>
      ) : veri ? (
        <Bos
          ikon="zil"
          baslik="Kayıtlı aramanız yok"
          eylem={{ etiket: 'İlan ara', onPress: () => router.push('/ilanlar') }}
        >
          İlanlarda aradığınızı yazın, sonra "Çıkınca haber ver"e dokunun.
        </Bos>
      ) : null}
    </Sayfa>
  );
}

function Arama({ a, yenile }: { a: KayitliArama; yenile: () => Promise<void> }) {
  const { okunmamisYenile } = useOturum();
  const [acik, setAcik] = useState(false);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const o = aramaOzeti(a);
  const yap = async (fn: () => Promise<unknown>) => {
    setMesgul(true);
    setHata(null);
    try {
      await fn();
      await yenile();
    } catch (e) {
      setHata((e as Error).message);
    } finally {
      setMesgul(false);
    }
  };
  return (
    <Kart>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Sayi boy={18}>{o.ad}</Sayi>
          <Yazi soluk>{o.kosul}</Yazi>
        </View>
        {a.yeni ? <Rozet ton="kirmizi">{`${a.yeni} yeni`}</Rozet> : null}
      </View>
      <Dugme
        etiket={acik ? 'İlanları gizle' : a.yeni ? 'Yeni ilanlara bak' : 'İlanlara bak'}
        tur={a.yeni && !acik ? 'ana' : 'ikinci'}
        onPress={() => setAcik(!acik)}
      />
      {acik ? (
        <Ilanlar
          id={a.id}
          bakildi={() => {
            void yenile();
            void okunmamisYenile();
          }}
        />
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          minHeight: 44,
        }}
      >
        <Yazi>Telefona bildirim gelsin</Yazi>
        <Switch
          accessibilityLabel={`${o.ad}: telefona bildirim gelsin`}
          value={a.bildirim}
          disabled={mesgul}
          onValueChange={(v) => void yap(() => api.aramaBildirim(a.id, v))}
          trackColor={{ true: r.forest, false: '#B9C6C5' }}
          thumbColor="#FFFFFF"
        />
      </View>
      {hata ? <Not>{hata}</Not> : null}
      <OnayliDugme
        etiket="Bu aramayı sil"
        tur="yazi"
        soru={`"${o.ad}" araması silinsin mi?`}
        evet="Sil"
        mesgul={mesgul}
        onPress={() => void yap(() => api.aramaSil(a.id)).then(okunmamisYenile)}
      />
    </Kart>
  );
}

function Ilanlar({ id, bakildi }: { id: string; bakildi: () => void }) {
  const { veri, hata, yenile } = useVeri(async () => {
    const l = await api.aramaIlanlari(id);
    bakildi();
    return l.map((i) => ({ ...i, neden: i.yeniMi ? 'Yeni' : null }));
  }, [id]);
  if (hata) return <Hata metin={hata} yenile={yenile} />;
  if (!veri) return <Yukleniyor kart={1} />;
  return veri.length ? (
    <IlanIzgara ilanlar={veri} />
  ) : (
    <Yazi soluk>Şu an uygun ilan yok. Çıkınca burada görünür.</Yazi>
  );
}
