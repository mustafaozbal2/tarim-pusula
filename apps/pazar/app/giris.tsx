import { colors } from '@tarim/ui';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../src/api';
import { telefon } from '../src/bicim';
import { useOturum } from '../src/oturum';
import { Alan, Dugme, Kart, Not, Sayfa, Secim, Yazi } from '../src/ui';

/** Giriş: Tarım Pusula hesabıyla (telefon + şifre). Hesabı olmayan esnaf/bayi burada SMS ile kayıt olur. */
export default function Giris() {
  const { girisYapildi } = useOturum();
  const [kip, setKip] = useState<'giris' | 'kayit'>('giris');
  const [tel, setTel] = useState('');
  const [sifre, setSifre] = useState('');
  const [ad, setAd] = useState('');
  const [kod, setKod] = useState('');
  const [kodGitti, setKodGitti] = useState(false);
  const [kvkk, setKvkk] = useState(false);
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
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <Sayfa>
        <View style={{ alignItems: 'center', paddingVertical: 24, gap: 6 }}>
          <Text style={{ fontSize: 30, fontWeight: '800', color: colors.forest }}>
            Pusula Pazar
          </Text>
          <Yazi soluk>Çiftçi, esnaf ve bayi aynı pazarda</Yazi>
        </View>
        <Secim
          secenekler={[
            ['giris', 'Giriş yap'],
            ['kayit', 'Yeni hesap'],
          ]}
          deger={kip}
          sec={(k) => {
            setKip(k);
            setHata(null);
          }}
        />
        <Kart>
          {kip === 'giris' ? (
            <Yazi soluk>Tarım Pusula hesabınız varsa aynı telefon ve şifreyle girin.</Yazi>
          ) : null}
          <Alan
            etiket="Telefon"
            value={tel}
            onChangeText={setTel}
            placeholder="05XX XXX XX XX"
            keyboardType="phone-pad"
            autoComplete="tel"
          />
          {kip === 'kayit' ? (
            <>
              <Alan etiket="Adınız (isteğe bağlı)" value={ad} onChangeText={setAd} />
              {kodGitti ? (
                <Alan
                  etiket="SMS kodu"
                  value={kod}
                  onChangeText={setKod}
                  keyboardType="number-pad"
                />
              ) : null}
            </>
          ) : null}
          <Alan
            etiket={kip === 'kayit' ? 'Yeni şifre (en az 8 karakter)' : 'Şifre'}
            value={sifre}
            onChangeText={setSifre}
            secureTextEntry
            autoComplete="password"
          />
          {kip === 'kayit' ? (
            <Secim
              secenekler={[['evet', 'Aydınlatma metnini okudum, onaylıyorum']] as const}
              deger={kvkk ? 'evet' : null}
              sec={() => setKvkk((v) => !v)}
            />
          ) : null}
          {hata ? <Not>{hata}</Not> : null}
          {kip === 'giris' ? (
            <Dugme etiket="Giriş yap" mesgul={mesgul} onPress={() => void giris()} />
          ) : kodGitti ? (
            <Dugme etiket="Hesabı oluştur" mesgul={mesgul} onPress={() => void kayit()} />
          ) : (
            <Dugme etiket="SMS kodu gönder" mesgul={mesgul} onPress={() => void kodIste()} />
          )}
        </Kart>
        <Yazi soluk>
          Telefon numaranız diğer kullanıcılara gösterilmez. Alıcı ve satıcı uygulama içinden
          mesajlaşır.
        </Yazi>
      </Sayfa>
    </SafeAreaView>
  );
}
