import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { api, type Rol } from '../src/api';
import { useOturum } from '../src/oturum';
import { Ikon, type IkonAdi } from '../src/Ikon';
import { ac } from '../src/iletisim';
import { YerSec } from '../src/Sec';
import { Alan, Baslik, Dugme, Kart, Not, Onay, r, Sayfa, Yazi } from '../src/ui';

const SITE = process.env['EXPO_PUBLIC_SITE_URL'] ?? 'https://tarimpusula.onrender.com';

const ROLLER: readonly (readonly [Rol, IkonAdi, string, string])[] = [
  ['ciftci', 'mahsul', 'Çiftçiyim', 'Ürünümü ve ekipmanımı satarım'],
  ['esnaf', 'magaza', 'Esnafım', 'Manav, market, restoran: çiftçiden ürün alırım'],
  ['bayi', 'traktor', 'Bayiyim', 'Makine, ekipman, sulama malzemesi satarım'],
];

/** Pazar profili: hesap türü, işletme bilgisi (esnaf/bayi), il/ilçe, KVKK onayı. Ayarlardan da açılır. */
export default function ProfilOlustur() {
  const { profil, profilYenile } = useOturum();
  const router = useRouter();
  const mevcut = profil?.profil;
  const oneri = profil?.oneri;
  const [rol, setRol] = useState<Rol | null>(mevcut?.rol ?? oneri?.rol ?? null);
  const [isletme, setIsletme] = useState(mevcut?.isletmeAdi ?? '');
  const [vergi, setVergi] = useState(mevcut?.vergiNo ?? '');
  const [il, setIl] = useState(mevcut?.province ?? oneri?.province ?? '');
  const [ilce, setIlce] = useState(mevcut?.district ?? oneri?.district ?? '');
  const [kvkk, setKvkk] = useState(!!mevcut);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const kaydet = async () => {
    setHata(null);
    if (!rol) return setHata('Hesap türünü seçin');
    if (!il) return setHata('İlinizi seçin');
    if (rol !== 'ciftci' && isletme.trim().length < 2) return setHata('İşletme adını yazın');
    if (rol !== 'ciftci' && vergi.replace(/\D/g, '').length !== 10)
      return setHata('Vergi numarası 10 haneli olmalı');
    if (!kvkk) return setHata('Devam etmek için aydınlatma metnini onaylayın');
    setMesgul(true);
    try {
      await api.profilKaydet({
        rol,
        isletmeAdi: isletme.trim() || null,
        vergiNo: rol === 'ciftci' ? null : vergi.replace(/\D/g, '') || null,
        province: il.trim(),
        district: ilce.trim() || null,
        kvkk: true,
      });
      await profilYenile();
      router.replace('/');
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
      <Baslik>Pazarda ne yapacaksınız?</Baslik>
      {ROLLER.map(([k, ikon, ad, alt]) => (
        <Pressable
          key={k}
          accessibilityRole="radio"
          accessibilityLabel={ad}
          accessibilityState={{ checked: rol === k }}
          onPress={() => setRol(k)}
          style={[s.rol, rol === k && { borderColor: r.forest }]}
        >
          <View style={[s.daire, rol === k && { backgroundColor: r.forest }]}>
            <Ikon ad={ikon} boy={24} renk={rol === k ? '#FFFFFF' : r.forest} />
          </View>
          <View style={{ flex: 1 }}>
            <Yazi kalin>{ad}</Yazi>
            <Yazi soluk>{alt}</Yazi>
          </View>
          {rol === k ? <Ikon ad="tamam" renk={r.forest} kalinlik={3} /> : null}
        </Pressable>
      ))}
      {rol && rol !== 'ciftci' ? (
        <Kart>
          <Alan
            etiket="İşletme adı (vergi levhasındaki gibi)"
            value={isletme}
            onChangeText={setIsletme}
          />
          <Alan
            etiket="Vergi kimlik numarası (10 hane)"
            value={vergi}
            onChangeText={setVergi}
            keyboardType="number-pad"
            maxLength={10}
          />
          <Not ton="bilgi">
            İşletme hesapları yönetici onayından sonra açılır. Vergi numaranız diğer kullanıcılara
            gösterilmez.
          </Not>
        </Kart>
      ) : rol === 'ciftci' ? (
        <Kart>
          <Alan
            etiket="Görünen ad (isteğe bağlı)"
            value={isletme}
            onChangeText={setIsletme}
            placeholder="Ör. Yılmaz Çiftliği"
          />
        </Kart>
      ) : null}
      <Kart>
        <YerSec
          il={il}
          ilce={ilce}
          degisti={(yeniIl, yeniIlce) => {
            setIl(yeniIl);
            setIlce(yeniIlce);
          }}
        />
        <Yazi soluk>
          {oneri && !mevcut ? "Tarım Pusula'daki tarlanızdan doldurduk. " : ''}
          Talep ve ürünler bu bölgeye göre eşleşir.
        </Yazi>
      </Kart>
      <Kart>
        <Onay deger={kvkk} sec={setKvkk}>
          Pazar aydınlatma metnini okudum, onaylıyorum
        </Onay>
        <Dugme
          etiket="Aydınlatma metnini aç"
          tur="yazi"
          onPress={() => ac(`${SITE}/gizlilik.html#pazar`)}
        />
        <Yazi soluk>
          Pusula Pazar alıcı ile satıcıyı buluşturur; ödemeye ve ürün kalitesine aracılık etmez.
          Anlaşma ve teslimat taraflar arasındadır.
        </Yazi>
      </Kart>
    </Sayfa>
  );
}

const s = StyleSheet.create({
  rol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 20,
    backgroundColor: r.surface,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  daire: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: r.pistachio,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
