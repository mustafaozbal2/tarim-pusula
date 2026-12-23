import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { Text } from '../../src/Metin';
import { api, kategoriAdi } from '../../src/api';
import { bugunTr, gun, gunTr, kg, puanYazi, sayi, tl } from '../../src/bicim';
import { GuvenliAlisveris } from '../../src/GuvenliAlisveris';
import { HalFiyatlari } from '../../src/HalFiyati';
import { Harf } from '../../src/Harf';
import { Ikon } from '../../src/Ikon';
import { IlanFoto } from '../../src/IlanFoto';
import { ilanFiyati, yer } from '../../src/IlanKarti';
import { ac, paylasMenusu, telefonGoster, whatsappAdresi } from '../../src/iletisim';
import { useGonderim } from '../../src/kimlik';
import { OnayliDugme } from '../../src/OnayliDugme';
import { RiskNotu } from '../../src/RiskNotu';
import { Sikayet } from '../../src/Sikayet';
import {
  Alan,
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

export default function IlanAyrintiSayfasi() {
  const { id, yeni, eksik } = useLocalSearchParams<{ id: string; yeni?: string; eksik?: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { veri: i, hata, yenile } = useVeri(() => api.ilan(id), [id]);
  useOdak(yenile);
  const [metin, setMetin] = useState('Merhaba, ilan hâlâ geçerli mi?');
  const [yaziyor, setYaziyor] = useState(false);
  const [mesgul, setMesgul] = useState(false);
  const [islemHata, setIslemHata] = useState<string | null>(null);
  const [yeniFiyat, setYeniFiyat] = useState('');
  const [bilgi, setBilgi] = useState<string | null>(null);
  const gonderim = useGonderim();

  if (hata && !i)
    return (
      <Sayfa>
        <Hata metin={hata} yenile={yenile} />
      </Sayfa>
    );
  if (!i)
    return (
      <Sayfa>
        <Yukleniyor />
      </Sayfa>
    );

  const calistir = async (fn: () => Promise<void>) => {
    setMesgul(true);
    setIslemHata(null);
    setBilgi(null);
    try {
      await fn();
    } catch (e) {
      setIslemHata((e as Error).message);
      // Yanıt yolda kaybolmuş olabilir: ekran sunucudaki son duruma getirilir.
      void yenile();
    } finally {
      setMesgul(false);
    }
  };
  const yayinda = i.aktif && !i.satildiAt;
  const fotolar = i.fotolar.length ? i.fotolar : [null];
  const en = Math.min(width, 640);

  const paylas = () =>
    calistir(async () => {
      const p = await api.paylas({ tur: 'ilan', id: i.id });
      const x = await paylasMenusu(p.mesaj, p.baslik);
      if (x === 'kopyalandi') setBilgi('Bağlantı kopyalandı; istediğiniz yere yapıştırın.');
    });
  const favori = () =>
    calistir(async () => {
      if (i.favoride) await api.favoriCikar(i.id);
      else {
        await api.favoriEkle(i.id);
        setBilgi('Favoriye eklendi. Fiyatı değişirse ya da satılırsa haber veririz.');
      }
      await yenile();
    });
  const yaz = () =>
    calistir(async () => {
      const b = { metin: metin.trim() };
      const x = await api.ilanIlgi(i.id, { ...b, istemciNo: gonderim.al(b) });
      gonderim.bitti();
      router.replace(`/sohbet/${x.sohbetId}`);
    });

  const altBar = i.benim ? undefined : i.sohbetId ? (
    <Dugme
      etiket="Mesajlara git"
      ikon="mesaj"
      onPress={() => router.push(`/sohbet/${i.sohbetId}`)}
    />
  ) : yayinda ? (
    yaziyor ? (
      <>
        <Alan
          etiket="Satıcıya mesaj"
          value={metin}
          onChangeText={setMetin}
          multiline
          maxLength={1000}
          ipucu="Telefon numaranız satıcıya gösterilmez."
        />
        {islemHata ? <Not>{islemHata}</Not> : null}
        <Yanyana>
          {[
            <Dugme key="v" etiket="Vazgeç" tur="ikinci" onPress={() => setYaziyor(false)} />,
            <Dugme
              key="g"
              etiket="Gönder"
              ikon="gonder"
              mesgul={mesgul}
              devreDisi={!metin.trim()}
              onPress={() => void yaz()}
            />,
          ]}
        </Yanyana>
      </>
    ) : (
      <Yanyana>
        {[
          i.telefon ? (
            <Dugme
              key="a"
              etiket="Ara"
              ikon="telefon"
              tur="ikinci"
              onPress={() => ac(`tel:${i.telefon}`)}
            />
          ) : null,
          <Dugme key="m" etiket="Mesaj yaz" ikon="mesaj" onPress={() => setYaziyor(true)} />,
        ]}
      </Yanyana>
    )
  ) : undefined;

  return (
    <Sayfa
      yenile={yenile}
      alt={altBar}
      ust={
        <View style={{ alignItems: 'center' }}>
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
            {fotolar.map((sira) => (
              <IlanFoto
                key={sira ?? 'yok'}
                ilanId={i.id}
                sira={sira}
                kategori={i.kategori}
                genislik={en}
                yukseklik={sira === null ? 170 : en * 0.7}
                aciklama={`${i.baslik} fotoğraf ${(sira ?? 0) + 1}`}
              />
            ))}
          </ScrollView>
          {fotolar.length > 1 ? (
            <Text
              style={{
                position: 'absolute',
                right: 12,
                bottom: 12,
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 12,
                overflow: 'hidden',
                backgroundColor: 'rgba(18,48,47,0.75)',
                color: '#FFFFFF',
                fontFamily: yazi.bold,
                fontSize: 12,
              }}
            >
              {fotolar.length} fotoğraf, yana kaydırın
            </Text>
          ) : null}
        </View>
      }
    >
      {yeni ? (
        <Not ton="bilgi">
          İlanınız yayında.
          {i.miktarKg ? ' Bu ürünü arayan bölge esnafına haber verdik.' : ''}
          {eksik ? ` ${eksik} fotoğraf yüklenemedi; "Düzelt" ile yeniden ekleyin.` : ''}
        </Not>
      ) : null}
      {i.benim && yayinda && i.suresiDoldu ? (
        <Kart>
          <Yazi kalin>İlanınızın süresi doldu</Yazi>
          <Yazi soluk>Hâlâ satılıksa yenileyin; listede yeniden görünür.</Yazi>
          <Dugme
            etiket="İlanı yenile"
            mesgul={mesgul}
            onPress={() =>
              void calistir(async () => {
                await api.ilanYenile(i.id);
                await yenile();
                setBilgi('İlanınız yeniden listede.');
              })
            }
          />
        </Kart>
      ) : null}
      {i.satildiAt ? <Not ton="bilgi">Bu ilan satıldı.</Not> : null}
      {!i.aktif ? <Not ton="bilgi">Bu ilan yayından kaldırıldı.</Not> : null}
      <Kart>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          <Rozet ton="gri">{i.urun ?? kategoriAdi(i.kategori)}</Rozet>
          {i.miktarKg ? (
            <Rozet>{kg(i.miktarKg)}</Rozet>
          ) : (
            <Rozet ton={i.durumUrun === 'sifir' ? 'yesil' : 'bugday'}>
              {i.durumUrun === 'sifir' ? 'Sıfır' : 'İkinci el'}
            </Rozet>
          )}
        </View>
        <Sayi boy={27}>{ilanFiyati(i)}</Sayi>
        <Text style={{ fontFamily: yazi.bold, fontSize: 18, lineHeight: 25, color: r.ink }}>
          {i.baslik}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Ikon ad="konum" boy={15} renk={r.textMuted} />
          <Yazi soluk>{yer(i)}</Yazi>
        </View>
        <Yazi soluk>
          İlan no {i.ilanNo} · {gunTr(i.createdAt)} · {i.goruntulenme} kişi baktı
          {i.favoriSayisi !== null ? ` · ${i.favoriSayisi} kişi favoriye aldı` : ''}
        </Yazi>
        {yayinda ? (
          <Yanyana>
            {[
              i.benim ? (
                <Dugme
                  key="d"
                  etiket="Düzelt"
                  ikon="kalem"
                  tur="ikinci"
                  onPress={() => router.push(`/ilan-duzelt/${i.id}`)}
                />
              ) : (
                <Dugme
                  key="f"
                  etiket={i.favoride ? 'Favoride' : 'Favoriye ekle'}
                  kisa={i.favoride ? undefined : 'Favori'}
                  ikon={i.favoride ? 'kalp-dolu' : 'kalp'}
                  tur="ikinci"
                  devreDisi={mesgul}
                  onPress={() => void favori()}
                />
              ),
              <Dugme
                key="p"
                etiket="Paylaş"
                ikon="paylas"
                tur="ikinci"
                devreDisi={mesgul}
                onPress={() => void paylas()}
              />,
            ]}
          </Yanyana>
        ) : null}
      </Kart>
      {bilgi ? <Not ton="bilgi">{bilgi}</Not> : null}
      {islemHata && !yaziyor ? <Not>{islemHata}</Not> : null}
      <Kart>
        <Yazi kalin>Açıklama</Yazi>
        <Yazi>{i.aciklama}</Yazi>
        {!i.benim ? <RiskNotu metin={`${i.baslik}. ${i.aciklama}`} /> : null}
      </Kart>
      {i.cropId ? <HalFiyatlari urunId={i.cropId} baslik={i.urun ?? undefined} /> : null}
      {i.fiyatGecmisi.length > 1 ? (
        <Kart>
          <Yazi kalin>Fiyat geçmişi</Yazi>
          {i.fiyatGecmisi.map((f, n) => (
            <View key={n} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Yazi soluk>{gun(f.tarih, bugunTr())}</Yazi>
              <Yazi kalin={n === i.fiyatGecmisi.length - 1}>{tl(f.fiyatTl)}</Yazi>
            </View>
          ))}
        </Kart>
      ) : null}
      {!i.benim ? (
        <Kart>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Harf ad={i.sahipAdi} />
            <View style={{ flex: 1 }}>
              <Yazi kalin>{i.sahipAdi}</Yazi>
              <Yazi soluk>
                {i.sahipRol === 'bayi' ? 'Onaylı bayi · ' : ''}
                {puanYazi(i.sahipPuan)}
              </Yazi>
            </View>
          </View>
          {i.telefon && yayinda ? (
            <>
              <Yazi soluk>Numarayı satıcı ekledi: {telefonGoster(i.telefon)}</Yazi>
              <Dugme
                etiket="WhatsApp'tan yaz"
                tur="ikinci"
                onPress={() =>
                  ac(
                    whatsappAdresi(
                      i.telefon!,
                      `Merhaba, Pusula Pazar'daki "${i.baslik}" ilanınız için yazıyorum (ilan no ${i.ilanNo}).`,
                    ),
                  )
                }
              />
            </>
          ) : null}
        </Kart>
      ) : null}
      {i.benim && yayinda ? (
        <Kart>
          <Alan
            etiket={i.miktarKg ? 'Yeni kilo fiyatı' : 'Yeni fiyat'}
            ek="TL"
            value={yeniFiyat}
            onChangeText={setYeniFiyat}
            keyboardType="decimal-pad"
            placeholder={i.fiyatTl.toLocaleString('tr-TR')}
            ipucu="Favoriye alanlara fiyat değişikliği bildirilir."
          />
          <Dugme
            etiket="Fiyatı güncelle"
            mesgul={mesgul}
            devreDisi={!sayi(yeniFiyat)}
            onPress={() =>
              void calistir(async () => {
                const x = await api.fiyatGuncelle(i.id, sayi(yeniFiyat)!);
                setYeniFiyat('');
                setBilgi(
                  x.degisti
                    ? x.bildirilen
                      ? `Fiyat güncellendi. ${x.bildirilen} kişiye haber verdik.`
                      : 'Fiyat güncellendi.'
                    : 'Fiyat aynı.',
                );
                await yenile();
              })
            }
          />
        </Kart>
      ) : null}
      {i.benim && yayinda ? (
        <>
          <OnayliDugme
            etiket="Satıldı olarak işaretle"
            ikon="tamam"
            soru="İlan satıldı mı? Listeden çıkar ve geri alınamaz."
            evet="Evet, satıldı"
            mesgul={mesgul}
            onPress={() =>
              void calistir(async () => {
                await api.satildi(i.id);
                await yenile();
              })
            }
          />
          <OnayliDugme
            etiket="İlanı kaldır"
            ikon="cop"
            tur="tehlike"
            soru="İlan yayından kalksın mı? Geri alınamaz."
            evet="Kaldır"
            mesgul={mesgul}
            onPress={() =>
              void calistir(async () => {
                await api.ilanKaldir(i.id);
                await yenile();
              })
            }
          />
        </>
      ) : null}
      {!i.benim ? (
        <>
          <GuvenliAlisveris />
          <Sikayet hedefTur="ilan" hedefId={i.id} />
        </>
      ) : null}
    </Sayfa>
  );
}
