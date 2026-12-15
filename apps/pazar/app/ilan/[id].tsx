import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import {
  api,
  fotoBasligi,
  fotoUri,
  kategoriAdi,
  SIKAYET_NEDENLERI,
  type SikayetNeden,
} from '../../src/api';
import { gun, bugunTr, puanYazi, sayi, tl } from '../../src/bicim';
import { ac, paylasMenusu, telefonGoster, whatsappAdresi } from '../../src/iletisim';
import { GuvenliAlisveris } from '../../src/GuvenliAlisveris';
import {
  Alan,
  Dugme,
  Kart,
  Not,
  Rozet,
  Sayfa,
  Secim,
  useVeri,
  Yazi,
  Yukleniyor,
} from '../../src/ui';

export default function IlanAyrinti() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { veri: i, hata, yenile } = useVeri(() => api.ilan(id), [id]);
  const [metin, setMetin] = useState('Merhaba, ilan hâlâ geçerli mi?');
  const [mesgul, setMesgul] = useState(false);
  const [islemHata, setIslemHata] = useState<string | null>(null);
  const [sikayetAcik, setSikayetAcik] = useState(false);
  const [sikayetNeden, setSikayetNeden] = useState<SikayetNeden | null>(null);
  const [sikayetSonuc, setSikayetSonuc] = useState<string | null>(null);
  const [yeniFiyat, setYeniFiyat] = useState('');
  const [bilgi, setBilgi] = useState<string | null>(null);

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
      {i.fotolar.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {i.fotolar.map((sira) => (
            <Image
              key={sira}
              source={{ uri: fotoUri(i.id, sira), headers: fotoBasligi() }}
              style={{
                width: 280,
                height: 210,
                borderRadius: 12,
                marginRight: 8,
                backgroundColor: '#E5E7EB',
              }}
              resizeMode="cover"
              accessibilityLabel={`${i.baslik} fotoğraf ${sira + 1}`}
            />
          ))}
        </ScrollView>
      ) : null}
      <Kart>
        <Rozet ton="gri">{kategoriAdi(i.kategori)}</Rozet>
        <Yazi kalin>{i.baslik}</Yazi>
        <Yazi kalin>{tl(i.fiyatTl)}</Yazi>
        <Yazi>{i.durumUrun === 'sifir' ? 'Sıfır' : 'İkinci el'}</Yazi>
        <Yazi>{i.aciklama}</Yazi>
        <Yazi soluk>
          İlan no {i.ilanNo} · {gun(i.createdAt, bugunTr())} · {i.goruntulenme} kişi baktı
          {i.favoriSayisi !== null ? ` · ${i.favoriSayisi} kişi favoriye aldı` : ''}
        </Yazi>
        {i.satildiAt ? <Not ton="bilgi">Bu ilan satıldı.</Not> : null}
        {!i.aktif ? <Not ton="bilgi">Bu ilan yayından kaldırıldı.</Not> : null}
      </Kart>
      {i.aktif && !i.satildiAt ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Dugme
              etiket="Paylaş"
              tur="ikinci"
              onPress={() =>
                void calistir(async () => {
                  const p = await api.paylas({ tur: 'ilan', id: i.id });
                  const r = await paylasMenusu(p.mesaj, p.baslik);
                  if (r === 'kopyalandi')
                    setBilgi('Bağlantı kopyalandı; istediğiniz yere yapıştırın.');
                })
              }
            />
          </View>
          {!i.benim ? (
            <View style={{ flex: 1 }}>
              <Dugme
                etiket={i.favoride ? 'Favoriden çıkar' : 'Favoriye ekle'}
                tur="ikinci"
                mesgul={mesgul}
                onPress={() =>
                  void calistir(async () => {
                    if (i.favoride) await api.favoriCikar(i.id);
                    else await api.favoriEkle(i.id);
                    setBilgi(
                      i.favoride
                        ? null
                        : 'Favoriye eklendi. Fiyat değişirse ya da satılırsa bildirim gelir.',
                    );
                    await yenile();
                  })
                }
              />
            </View>
          ) : null}
        </View>
      ) : null}
      {bilgi ? <Not ton="bilgi">{bilgi}</Not> : null}
      {i.fiyatGecmisi.length > 1 ? (
        <Kart>
          <Yazi kalin>Fiyat geçmişi</Yazi>
          {i.fiyatGecmisi.map((f, n) => (
            <Yazi key={n} soluk>
              {gun(f.tarih, bugunTr())}: {tl(f.fiyatTl)}
            </Yazi>
          ))}
        </Kart>
      ) : null}
      {i.telefon && !i.benim && i.aktif && !i.satildiAt ? (
        <Kart>
          <Yazi kalin>Satıcının telefonu: {telefonGoster(i.telefon)}</Yazi>
          <Yazi soluk>Numarayı satıcı kendisi ekledi.</Yazi>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Dugme etiket="Ara" onPress={() => ac(`tel:${i.telefon}`)} />
            </View>
            <View style={{ flex: 1 }}>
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
            </View>
          </View>
        </Kart>
      ) : null}
      <Kart>
        <Yazi kalin>{i.sahipAdi}</Yazi>
        <Yazi soluk>
          {i.sahipRol === 'bayi' ? 'Onaylı bayi · ' : ''}
          {i.district ? `${i.district}, ` : ''}
          {i.province} · {puanYazi(i.sahipPuan)}
        </Yazi>
      </Kart>
      {islemHata ? <Not>{islemHata}</Not> : null}
      {sikayetSonuc ? <Not ton="bilgi">{sikayetSonuc}</Not> : null}
      {!i.benim ? (
        sikayetAcik ? (
          <Kart>
            <Yazi kalin>Neden şikâyet ediyorsunuz?</Yazi>
            <Secim secenekler={SIKAYET_NEDENLERI} deger={sikayetNeden} sec={setSikayetNeden} />
            <Dugme
              etiket="Şikâyeti gönder"
              tur="tehlike"
              mesgul={mesgul}
              devreDisi={!sikayetNeden}
              onPress={() =>
                void calistir(async () => {
                  await api.sikayet({ hedefTur: 'ilan', hedefId: i.id, neden: sikayetNeden! });
                  setSikayetAcik(false);
                  setSikayetSonuc('Şikâyetiniz alındı. Yöneticiler inceleyecek.');
                })
              }
            />
          </Kart>
        ) : (
          <Dugme etiket="Şikâyet et" tur="ikinci" onPress={() => setSikayetAcik(true)} />
        )
      ) : null}
      {i.benim ? (
        i.aktif ? (
          <>
            {!i.satildiAt ? (
              <Kart>
                <Alan
                  etiket="Fiyatı güncelle (TL)"
                  value={yeniFiyat}
                  onChangeText={setYeniFiyat}
                  keyboardType="decimal-pad"
                  placeholder={String(i.fiyatTl)}
                />
                <Dugme
                  etiket="Yeni fiyatı kaydet"
                  mesgul={mesgul}
                  devreDisi={!sayi(yeniFiyat)}
                  onPress={() =>
                    void calistir(async () => {
                      const r = await api.fiyatGuncelle(i.id, sayi(yeniFiyat)!);
                      setYeniFiyat('');
                      setBilgi(
                        r.degisti
                          ? `Fiyat güncellendi. ${r.bildirilen} kişiye bildirim gitti.`
                          : 'Fiyat aynı.',
                      );
                      await yenile();
                    })
                  }
                />
                <Yazi soluk>Favoriye alanlara fiyat değişikliği bildirilir.</Yazi>
                <Dugme
                  etiket="Satıldı olarak işaretle"
                  tur="ikinci"
                  mesgul={mesgul}
                  onPress={() =>
                    void calistir(async () => {
                      await api.satildi(i.id);
                      await yenile();
                    })
                  }
                />
              </Kart>
            ) : null}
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
          </>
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
          <Yazi soluk>Telefon numaranız satıcıya gösterilmez.</Yazi>
        </Kart>
      )}
      {!i.benim ? <GuvenliAlisveris /> : null}
    </Sayfa>
  );
}
