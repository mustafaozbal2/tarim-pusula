import { useState } from 'react';
import { Image, View } from 'react-native';
import { api } from '../src/api';
import { telefon } from '../src/bicim';
import { ac } from '../src/iletisim';
import { useYaziBoyutu, yaziBoyutuYaz } from '../src/ayar';
import { useOturum } from '../src/oturum';
import { Alan, Dugme, Kart, Not, Onay, Sayfa, Secim, Yazi } from '../src/ui';
import { Ust } from '../src/Ust';

const SITE = process.env['EXPO_PUBLIC_SITE_URL'] ?? 'https://tarimpusula.onrender.com';

/** Giriş: Tarım Pusula hesabıyla (telefon + şifre). Hesabı olmayan esnaf/bayi burada SMS ile kayıt olur. */
export default function Giris() {
  const { girisYapildi } = useOturum();
  const yaziBoyutu = useYaziBoyutu();
  const [kip, setKip] = useState<'giris' | 'kayit' | 'sifre'>('giris');
  const [tel, setTel] = useState('');
  const [sifre, setSifre] = useState('');
  const [ad, setAd] = useState('');
  const [kod, setKod] = useState('');
  const [kodGitti, setKodGitti] = useState(false);
  const [kvkk, setKvkk] = useState(false);
  const [sifre2, setSifre2] = useState('');
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  const calistir = async (fn: () => Promise<void>) => {
    setHata(null);
    setMesgul(true);
    try {
      await fn();
    } catch (e) {
      setHata((e as Error).message);
    } finally {
      setMesgul(false);
    }
  };
  const telNo = () => {
    const t = telefon(tel);
    if (!t) throw new Error('Telefon numarasını 05XX XXX XX XX biçiminde yazın');
    return t;
  };

  const giris = () =>
    calistir(async () => {
      const r = await api.giris(telNo(), sifre);
      if (r.mfaRequired)
        throw new Error('Yetkili hesapları pazara giremez; çiftçi ya da işletme hesabı kullanın');
      await girisYapildi(r.token);
    });
  const kodIste = () =>
    calistir(async () => {
      await api.otpIste(telNo());
      setKodGitti(true);
    });
  // Şifre yenileme: telefona gelen kodla; sunucu hesap kilidini de açar ve eski oturumları kapatır.
  const yenile = () =>
    calistir(async () => {
      if (sifre.length < 8) throw new Error('Şifre en az 8 karakter olmalı');
      if (sifre !== sifre2) throw new Error('İki şifre aynı değil');
      const r = await api.sifreYenile({ phone: telNo(), code: kod.trim(), password: sifre });
      await girisYapildi(r.token);
    });
  const kayit = () =>
    calistir(async () => {
      if (sifre.length < 8) throw new Error('Şifre en az 8 karakter olmalı');
      if (!kvkk) throw new Error('Devam etmek için aydınlatma metnini onaylayın');
      const r = await api.kayit({
        phone: telNo(),
        code: kod.trim(),
        password: sifre,
        name: ad.trim() || undefined,
        kvkk: true,
      });
      await girisYapildi(r.token);
    });

  return (
    <Sayfa
      ust={
        <Ust
          baslik="Pusula Pazar"
          alt="Çiftçi, esnaf ve bayi aynı pazarda"
          sag={
            <Image
              // eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro görseli durağan require ile paketler
              source={require('../assets/splash.png')}
              style={{ width: 84, height: 84 }}
              accessibilityLabel="Pusula Pazar amblemi"
            />
          }
        />
      }
    >
      <Secim
        secenekler={[
          ['giris', 'Giriş yap'],
          ['kayit', 'Yeni hesap'],
        ]}
        deger={kip === 'sifre' ? 'giris' : kip}
        sec={(k) => {
          setKip(k);
          setHata(null);
          setKodGitti(false);
          setKod('');
        }}
      />
      <Kart>
        {kip === 'giris' ? (
          <Yazi soluk>Tarım Pusula hesabınız varsa aynı telefon ve şifreyle girin.</Yazi>
        ) : kip === 'sifre' ? (
          <Yazi soluk>
            {kodGitti
              ? 'Telefonunuza gelen kodu ve yeni şifrenizi yazın. Tarım Pusula şifreniz de değişir.'
              : 'Telefon numaranızı yazın, şifre yenileme kodu SMS ile gelsin.'}
          </Yazi>
        ) : null}
        <Alan
          etiket="Telefon"
          value={tel}
          onChangeText={setTel}
          placeholder="05XX XXX XX XX"
          keyboardType="phone-pad"
          autoComplete="tel"
        />
        {kip !== 'giris' ? (
          <>
            {kip === 'kayit' ? (
              <Alan etiket="Adınız (isteğe bağlı)" value={ad} onChangeText={setAd} />
            ) : null}
            {kodGitti ? (
              <Alan etiket="SMS kodu" value={kod} onChangeText={setKod} keyboardType="number-pad" />
            ) : null}
          </>
        ) : null}
        {kip !== 'sifre' || kodGitti ? (
          <Alan
            etiket={kip === 'giris' ? 'Şifre' : 'Yeni şifre (en az 8 karakter)'}
            value={sifre}
            onChangeText={setSifre}
            secureTextEntry
            autoComplete={kip === 'giris' ? 'password' : 'new-password'}
          />
        ) : null}
        {kip === 'sifre' && kodGitti ? (
          <Alan
            etiket="Yeni şifre (tekrar)"
            value={sifre2}
            onChangeText={setSifre2}
            secureTextEntry
            autoComplete="new-password"
          />
        ) : null}
        {kip === 'kayit' ? (
          <View>
            <Onay deger={kvkk} sec={setKvkk}>
              Aydınlatma metnini okudum, onaylıyorum
            </Onay>
            <Dugme
              etiket="Aydınlatma metnini aç"
              tur="yazi"
              onPress={() => ac(`${SITE}/gizlilik.html`)}
            />
          </View>
        ) : null}
        {hata ? <Not>{hata}</Not> : null}
        {kip === 'giris' ? (
          <>
            <Dugme etiket="Giriş yap" mesgul={mesgul} onPress={() => void giris()} />
            <Dugme
              etiket="Şifremi unuttum"
              tur="yazi"
              onPress={() => {
                setKip('sifre');
                setHata(null);
                setKodGitti(false);
                setKod('');
                setSifre('');
              }}
            />
          </>
        ) : kip === 'sifre' && kodGitti ? (
          <Dugme etiket="Şifreyi yenile ve gir" mesgul={mesgul} onPress={() => void yenile()} />
        ) : kodGitti ? (
          <Dugme etiket="Hesabı oluştur" mesgul={mesgul} onPress={() => void kayit()} />
        ) : (
          <Dugme etiket="SMS kodu gönder" mesgul={mesgul} onPress={() => void kodIste()} />
        )}
      </Kart>
      <Dugme
        etiket={yaziBoyutu === 'large' ? 'Yazıyı küçült' : 'Yazıyı büyüt'}
        tur="yazi"
        onPress={() => yaziBoyutuYaz(yaziBoyutu === 'large' ? 'normal' : 'large')}
      />
      <Yazi soluk>
        Telefon numaranız diğer kullanıcılara gösterilmez. Alıcı ve satıcı uygulama içinden
        mesajlaşır.
      </Yazi>
    </Sayfa>
  );
}
