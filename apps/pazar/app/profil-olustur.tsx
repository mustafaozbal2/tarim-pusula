import { useRouter } from 'expo-router';
import { useState } from 'react';
import { api, type Rol } from '../src/api';
import { useOturum } from '../src/oturum';
import { Alan, Dugme, Kart, Not, Sayfa, Secim, Yazi } from '../src/ui';

const ROLLER = [
  ['ciftci', 'Çiftçiyim'],
  ['esnaf', 'Esnafım (manav, market, restoran)'],
  ['bayi', 'Bayiyim (makine, ekipman, sulama)'],
] as const;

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
    <Sayfa>
      <Kart>
        <Yazi kalin>Hesap türü</Yazi>
        <Secim secenekler={ROLLER} deger={rol} sec={setRol} />
        {oneri && !mevcut ? (
          <Yazi soluk>Tarım Pusula'daki tarlanızdan il ve ilçeyi doldurduk.</Yazi>
        ) : null}
      </Kart>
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
        <Alan etiket="İl" value={il} onChangeText={setIl} placeholder="Ör. İzmir" />
        <Alan etiket="İlçe" value={ilce} onChangeText={setIlce} placeholder="Ör. Bergama" />
        <Yazi soluk>Talepler bu bölgedeki ürün yetiştiren çiftçilere gösterilir.</Yazi>
      </Kart>
      <Secim
        secenekler={[['evet', 'Pazar aydınlatma metnini okudum, onaylıyorum']] as const}
        deger={kvkk ? 'evet' : null}
        sec={() => setKvkk((v) => !v)}
      />
      <Yazi soluk>
        Pusula Pazar alıcı ile satıcıyı buluşturur; ödemeye ve ürün kalitesine aracılık etmez.
        Anlaşma ve teslimat taraflar arasındadır. Sorun yaşarsanız karşı tarafı puanlayın.
      </Yazi>
      {hata ? <Not>{hata}</Not> : null}
      <Dugme etiket="Kaydet" mesgul={mesgul} onPress={() => void kaydet()} />
    </Sayfa>
  );
}
