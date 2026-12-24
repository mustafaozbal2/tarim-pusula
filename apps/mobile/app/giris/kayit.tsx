import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { passwordProblem } from '../../src/auth/password';
import { Alan, GirisDugme, GirisNot, GirisZemin, Onay, useIslem } from '../../src/components/Giris';
import { GoogleDugme, googleIleGir } from '../../src/components/GoogleDugme';
import { YasalBaglantilar } from '../../src/components/KuralOnayi';
import { SunucuKarti } from '../../src/components/SunucuKarti';
import { TekrarGonder } from '../../src/components/TekrarGonder';
import { tr } from '../../src/i18n/tr';
import { api, setSessionKind, setToken } from '../../src/session';

const t = tr.auth;

/** Çiftçi kaydı: ad, telefon, şifre, KVKK onayı; telefon SMS koduyla doğrulanır. */
export default function CiftciKayit() {
  // Google ile ilk kez gelen: yalnız KVKK onayı istenir.
  const googleIlk = !!useLocalSearchParams<{ google?: string }>().google;
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [kvkk, setKvkk] = useState(false);
  const [davetKodu, setDavetKodu] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const { busy, error, noServer, run, setError } = useIslem();

  const sendCode = () => {
    const problem = passwordProblem(password, again);
    if (problem) return setError(problem);
    if (!kvkk) return setError(t.kvkkMissing);
    void run(async () => {
      await api.requestOtp(phone);
      setSent(true);
    });
  };
  const google = () => {
    if (!kvkk) return setError(t.kvkkMissing);
    void run(async () => {
      await googleIleGir({ kvkk: true, davetKodu: davetKodu.trim() || undefined });
    });
  };
  const finish = () =>
    void run(async () => {
      const r = await api.register({
        phone,
        code,
        password,
        name: name.trim() || undefined,
        davetKodu: davetKodu.trim() || undefined,
        kvkk: true,
      });
      await setSessionKind('ciftci');
      await setToken(r.token);
    });

  return (
    <GirisZemin back title={t.registerTitle} testID="giris-kayit-ekran">
      {!sent ? (
        <>
          {googleIlk ? (
            <GirisNot tone="bilgi">{t.googleIlk}</GirisNot>
          ) : (
            <>
              <Alan
                label={t.name}
                value={name}
                onChangeText={setName}
                autoComplete="name"
                testID="kayit-ad"
              />
              <Alan
                label={t.phone}
                value={phone}
                onChangeText={setPhone}
                placeholder="05XX XXX XX XX"
                keyboardType="phone-pad"
                autoComplete="tel"
                testID="kayit-telefon"
              />
              <Alan
                label={t.passwordNew}
                value={password}
                onChangeText={setPassword}
                secret
                autoComplete="new-password"
                hint={t.passwordHint}
                testID="kayit-sifre"
              />
              <Alan
                label={t.passwordAgain}
                value={again}
                onChangeText={setAgain}
                secret
                autoComplete="new-password"
                testID="kayit-sifre2"
              />
            </>
          )}
          <Alan
            label={t.inviteCode}
            value={davetKodu}
            onChangeText={(v) => setDavetKodu(v.toUpperCase())}
            testID="kayit-davet"
          />
          <Onay checked={kvkk} onChange={setKvkk} testID="kayit-kvkk">
            {t.kvkk}
          </Onay>
          <YasalBaglantilar />
        </>
      ) : (
        <>
          <GirisNot tone="bilgi">{t.codeSent}</GirisNot>
          <Alan
            label={t.code}
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            testID="kayit-kod"
          />
        </>
      )}
      {error ? <GirisNot>{error}</GirisNot> : null}
      {noServer ? <SunucuKarti /> : null}
      {sent ? (
        <>
          <GirisDugme label={t.finish} busy={busy} testID="kayit-bitir" onPress={finish} />
          <TekrarGonder
            busy={busy}
            onPress={() =>
              run(async () => {
                await api.requestOtp(phone);
              })
            }
          />
        </>
      ) : (
        <>
          {googleIlk ? null : (
            <GirisDugme
              label={t.sendCode}
              busy={busy}
              testID="kayit-kod-gonder"
              onPress={sendCode}
            />
          )}
          <GoogleDugme run={run} busy={busy} testID="kayit-google" onPress={google} />
        </>
      )}
    </GirisZemin>
  );
}
