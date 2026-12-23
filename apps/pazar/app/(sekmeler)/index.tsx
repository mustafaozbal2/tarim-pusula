import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../src/Metin';
import { api, type BenimTalep, type BolgeTalep } from '../../src/api';
import { bugunTr, gun, kg, puanYazi, tl } from '../../src/bicim';
import { HalFiyatlari } from '../../src/HalFiyati';
import { Ikon, type IkonAdi } from '../../src/Ikon';
import { IlanSeridi, yer } from '../../src/IlanKarti';
import { OnayliDugme } from '../../src/OnayliDugme';
import { useOturum } from '../../src/oturum';
import { Sikayet } from '../../src/Sikayet';
import {
  Baslik,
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
  Yanyana,
  yazi,
  Yazi,
  Yukleniyor,
} from '../../src/ui';
import { Ust } from '../../src/Ust';

/**
 * Pazar ana sayfası. Çiftçi: ürününü sat, bölgedeki talepler, kendi ürününün hal fiyatı. Esnaf: talep aç, taleplerim,
 * bölgede satılık ürün. Talep yokken de sayfa boş kalmaz.
 */
export default function Pazar() {
  const router = useRouter();
  const { profil, okunmamisYenile } = useOturum();
  const p = profil?.profil;
  const esnaf = p?.rol === 'esnaf';
  const { veri, hata, yenile } = useVeri(() => api.talepler());
  // Bölgede satılık ürün: esnafa alım, çiftçiye emsal.
  const urunler = useVeri(
    () =>
      p
        ? api.ilanlar({ kategori: 'mahsul', il: p.province }).then((l) => l.filter((i) => !i.benim))
        : Promise.resolve([]),
    [p?.province],
  );
  const hepsi = useCallback(
    () => Promise.all([yenile(), urunler.yenile(), okunmamisYenile()]),
    [yenile, urunler.yenile, okunmamisYenile],
  );
  useOdak(hepsi);
  const ad = p?.isletmeAdi;
  const urun = profil?.urunlerim[0];

  return (
    <Sayfa
      yenile={hepsi}
      ust={
        <Ust baslik={ad ? `Merhaba, ${ad}` : 'Pusula Pazar'} alt={p ? yer(p) : null}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {esnaf ? (
              <>
                <Hizli
                  ikon="sepet"
                  baslik="Ürün iste"
                  alt="Çiftçiler teklif versin"
                  kapali={p?.durum !== 'onayli'}
                  onPress={() => router.push('/talep-ac')}
                />
                <Hizli
                  ikon="mahsul"
                  baslik="Satılık ürün"
                  alt="Çiftçiden doğrudan"
                  onPress={() => router.push('/ilanlar?kategori=mahsul')}
                />
              </>
            ) : (
              <>
                <Hizli
                  ikon="mahsul"
                  baslik="Ürünümü sat"
                  alt="Kilo fiyatını siz yazın"
                  kapali={p?.durum !== 'onayli'}
                  onPress={() => router.push('/ilan-ver?kategori=mahsul')}
                />
                <Hizli
                  ikon="traktor"
                  baslik="Ekipman ilanı"
                  alt="Traktör, sulama, parça"
                  kapali={p?.durum !== 'onayli'}
                  onPress={() => router.push('/ilan-ver')}
                />
              </>
            )}
          </View>
        </Ust>
      }
    >
      {p?.durum === 'onay-bekliyor' ? (
        <Not ton="bilgi">
          İşletme bilgileriniz onay bekliyor. Onaylanınca bildirim gelir; o zamana kadar ilanlara
          bakabilirsiniz.
        </Not>
      ) : p?.durum === 'askida' ? (
        <Not>Hesabınız pazarda askıya alındı. İlan ve talepleriniz görünmüyor.</Not>
      ) : null}
      {hata && !veri ? <Hata metin={hata} yenile={yenile} /> : null}
      {!veri && !hata ? <Yukleniyor /> : null}

      {veri && esnaf ? (
        <>
          <Baslik>Taleplerim</Baslik>
          {veri.benim.length ? (
            veri.benim.map((t) => <BenimKart key={t.id} t={t} yenile={yenile} />)
          ) : (
            <Kart>
              <Bos
                ikon="sepet"
                baslik="Henüz talebiniz yok"
                eylem={
                  p?.durum === 'onayli'
                    ? { etiket: 'Ürün talebi aç', onPress: () => router.push('/talep-ac') }
                    : undefined
                }
              >
                Hangi üründen kaç kilo lazım, yazın. O ürünü yetiştiren bölge çiftçilerine haber
                verelim.
              </Bos>
            </Kart>
          )}
        </>
      ) : null}

      {veri && !esnaf ? (
        <>
          <Baslik>Bölgemdeki talepler</Baslik>
          {veri.bolge.length ? (
            veri.bolge.map((t) => <BolgeKart key={t.id} t={t} />)
          ) : (
            <Kart>
              <Bos
                ikon="magaza"
                baslik="Bölgenizde açık talep yok"
                eylem={
                  p?.durum === 'onayli'
                    ? {
                        etiket: urun ? `${urun.ad} satışa koy` : 'Ürünümü satışa koy',
                        onPress: () => router.push('/ilan-ver?kategori=mahsul'),
                      }
                    : undefined
                }
              >
                Beklemeyin: ürününüzü satışa koyun, o ürünü arayan esnafa haber gitsin.
              </Bos>
            </Kart>
          )}
          {profil?.urunlerim.length ? (
            <UrunFiyatlari urunler={profil.urunlerim.slice(0, 3)} />
          ) : null}
        </>
      ) : null}

      {urunler.veri?.length ? (
        <>
          <Baslik
            eylem={{ etiket: 'Tümü', onPress: () => router.push('/ilanlar?kategori=mahsul') }}
          >
            {`${p?.province ?? 'Bölge'}: satılık ürünler`}
          </Baslik>
          <IlanSeridi ilanlar={urunler.veri.slice(0, 10)} />
        </>
      ) : null}
    </Sayfa>
  );
}

/** Üst banttaki hızlı eylem kutusu. */
function Hizli({
  ikon,
  baslik,
  alt,
  onPress,
  kapali,
}: {
  ikon: IkonAdi;
  baslik: string;
  alt: string;
  onPress: () => void;
  kapali?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={baslik}
      accessibilityState={{ disabled: !!kapali }}
      disabled={kapali}
      onPress={onPress}
      style={({ pressed }) => [
        s.hizli,
        pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
        kapali && { opacity: 0.55 },
      ]}
    >
      <View style={s.hizliDaire}>
        <Ikon ad={ikon} boy={24} renk={r.forest} />
      </View>
      <Text style={s.hizliBaslik}>{baslik}</Text>
      <Text style={s.hizliAlt}>{alt}</Text>
    </Pressable>
  );
}

/** Çiftçinin kendi ürünlerinin hal fiyatı; hiçbirinde fiyat yoksa kart boş görünmesin diye başlık da çizilmez. */
function UrunFiyatlari({ urunler }: { urunler: { id: string; ad: string }[] }) {
  return (
    <>
      {urunler.map((u) => (
        <HalFiyatlari key={u.id} urunId={u.id} baslik={u.ad} />
      ))}
    </>
  );
}

function BenimKart({ t, yenile }: { t: BenimTalep; yenile: () => Promise<void> }) {
  const router = useRouter();
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const gecti = t.durum === 'acik' && t.sonTarih < bugunTr();
  const acik = t.durum === 'acik' && !gecti;
  return (
    <Kart>
      <View style={s.satir}>
        <Sayi boy={18}>
          {kg(t.miktarKg)} {t.urun}
        </Sayi>
        <Rozet ton={acik ? 'yesil' : 'gri'}>
          {gecti
            ? 'Süresi doldu'
            : { acik: 'Açık', anlasildi: 'Anlaşıldı', kapandi: 'Kapandı' }[t.durum]}
        </Rozet>
      </View>
      <Yazi soluk>
        Son tarih {gun(t.sonTarih, bugunTr())}
        {t.fiyatTlKg ? ` · beklenen ${tl(t.fiyatTlKg)}/kg` : ''}
        {t.kalanKg < t.miktarKg
          ? ` · ${kg(t.miktarKg - t.kalanKg)} için anlaştınız, kalan ${kg(t.kalanKg)}`
          : ''}
      </Yazi>
      {t.teklifSayisi ? (
        <Dugme
          etiket={`${t.teklifSayisi} çiftçi yazdı`}
          ikon="mesaj"
          onPress={() => router.push('/mesajlar')}
        />
      ) : (
        <Yazi soluk>Henüz yazan yok.</Yazi>
      )}
      {hata ? <Not>{hata}</Not> : null}
      {!acik ? (
        <Dugme
          etiket="Aynısını yeniden iste"
          tur="ikinci"
          onPress={() =>
            router.push({
              pathname: '/talep-ac',
              params: {
                urun: t.cropId,
                miktar: String(t.miktarKg),
                fiyat: t.fiyatTlKg ? String(t.fiyatTlKg) : '',
                not: t.aciklama ?? '',
              },
            })
          }
        />
      ) : null}
      {acik ? (
        <OnayliDugme
          etiket="Talebi kapat"
          tur="yazi"
          soru="Talep kapansın mı? Yeni teklif gelmez."
          evet="Kapat"
          mesgul={mesgul}
          onPress={() => {
            setMesgul(true);
            setHata(null);
            void api
              .talepKapat(t.id)
              .then(yenile)
              .catch((e: Error) => setHata(e.message))
              .finally(() => setMesgul(false));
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
      <View style={s.satir}>
        <Sayi boy={18}>
          {kg(t.miktarKg)} {t.urun}
        </Sayi>
        {t.fiyatTlKg ? <Sayi boy={16}>{tl(t.fiyatTlKg)}/kg</Sayi> : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {t.tanidik ? <Rozet>Daha önce anlaştınız</Rozet> : null}
        {t.benimUrunum ? <Rozet>Sizin ürününüz</Rozet> : null}
        {t.ayniIlce ? (
          <Rozet ton="bugday">İlçenizde</Rozet>
        ) : t.komsu ? (
          <Rozet ton="gri">Komşu ilçe</Rozet>
        ) : null}
        <Rozet ton="gri">Son tarih {gun(t.sonTarih, bugunTr())}</Rozet>
      </View>
      {t.kalanKg < t.miktarKg ? <Yazi soluk>Kalan: {kg(t.kalanKg)}</Yazi> : null}
      <Yazi>
        {t.esnafAdi} · {yer(t)}
      </Yazi>
      <Yazi soluk>{puanYazi(t.esnafPuan)}</Yazi>
      {t.aciklama ? <Yazi>{t.aciklama}</Yazi> : null}
      {t.benimUrunum && !t.sohbetId ? <HalFiyatlari urunId={t.cropId} /> : null}
      {hata ? <Not>{hata}</Not> : null}
      <Yanyana>
        {[
          <Dugme
            key="t"
            etiket={t.sohbetId ? 'Mesajlara git' : 'Teklif ver'}
            ikon="mesaj"
            mesgul={mesgul}
            onPress={() => {
              if (t.sohbetId) return router.push(`/sohbet/${t.sohbetId}`);
              setMesgul(true);
              setHata(null);
              void api
                .talepIlgi(t.id)
                .then((x) => router.push(`/sohbet/${x.sohbetId}?teklif=1`))
                .catch((e: Error) => setHata(e.message))
                .finally(() => setMesgul(false));
            }}
          />,
        ]}
      </Yanyana>
      <Sikayet hedefTur="talep" hedefId={t.id} />
    </Kart>
  );
}

const s = StyleSheet.create({
  satir: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  hizli: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 13, gap: 2 },
  hizliDaire: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: r.pistachio,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  hizliBaslik: { fontFamily: yazi.extrabold, fontSize: 16, color: r.ink },
  hizliAlt: { fontFamily: yazi.medium, fontSize: 12, color: r.textMuted },
});
