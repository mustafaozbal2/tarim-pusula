import { hedefRef } from '../src/tanitim/hedef';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Share, StyleSheet, Text, TextInput } from 'react-native';
import { Button, Card, colors, fontFamily, fontSize, spacing } from '@tarim/ui';
import { NetworkError } from '../src/api/client';
import { Liste, ListeSatiri } from '../src/components/Gorsel';
import { Iskelet } from '../src/components/Yukleme';
import { Acilir } from '../src/design/Hareket';
import { FlowHeader, FlowScreen, Notice } from '../src/components/FlowParts';
import { tr } from '../src/i18n/tr';
import { api, setToken } from '../src/session';
import {
  categoryNames,
  exportFileName,
  exportText,
  shareStatusText,
  type WalletDto,
} from '../src/wallet/model';

const t = tr.wallet;

/** Web'de dosya olarak indirir; cihazda paylaşım penceresini açar. */
async function deliver(name: string, text: string): Promise<void> {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  await Share.share({ title: name, message: text });
}

export default function WalletScreen() {
  const [wallet, setWallet] = useState<WalletDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const [silAcik, setSilAcik] = useState(false);
  const [silOnay, setSilOnay] = useState('');

  const load = useCallback(async () => {
    try {
      setWallet(await api.wallet());
      setError(null);
    } catch (e) {
      setError(e instanceof NetworkError ? t.offline : t.error);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const download = async () => {
    if (busy) return;
    setBusy(true);
    setInfo(null);
    try {
      const data = await api.exportData();
      await deliver(exportFileName(new Date()), exportText(data));
      setInfo(t.downloaded);
    } catch (e) {
      setError(e instanceof NetworkError ? t.offline : t.error);
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (id: string) => {
    try {
      await api.revokeShare(id);
      await load();
    } catch {
      setError(t.error);
    }
  };

  const hesabiSil = async () => {
    if (busy || silOnay.trim().toUpperCase() !== 'SIL') return;
    setBusy(true);
    try {
      await api.deleteAccount();
      await setToken(null);
      router.replace('/giris');
    } catch (e) {
      setError(e instanceof NetworkError ? t.offline : t.error);
      setBusy(false);
    }
  };

  const now = Date.now();
  return (
    <FlowScreen footer={<Button label={t.download} onPress={() => void download()} />}>
      <FlowHeader title={t.title} />
      {error ? <Notice tone="warn">{error}</Notice> : null}
      {info ? <Notice>{info}</Notice> : null}

      {!wallet && !error ? <Iskelet rows={3} /> : null}
      {wallet ? (
        <Liste>
          {wallet.categories.map((c) => (
            <ListeSatiri key={c.key} title={c.label} deger={`${c.count} ${t.records}`} />
          ))}
        </Liste>
      ) : null}

      {wallet ? (
        <>
          <Text style={styles.section}>Paylaştıklarım</Text>
          {wallet.given.length + wallet.received.length === 0 ? (
            <Text style={styles.muted}>{t.noShares}</Text>
          ) : null}
          {wallet.given.map((s) => (
            <Card key={s.id} style={{ gap: spacing.sm }}>
              <Text style={styles.name}>{s.purpose}</Text>
              <Text style={styles.muted}>{categoryNames(s.categories, wallet.categories)}</Text>
              <Text style={styles.muted}>{shareStatusText(s, now)}</Text>
              {s.active ? (
                <Button label={t.revoke} variant="danger" onPress={() => void revoke(s.id)} />
              ) : null}
            </Card>
          ))}
          {wallet.received.length > 0 ? (
            <Text style={styles.section}>{t.receivedTitle}</Text>
          ) : null}
          {wallet.received.map((s) => (
            <Card key={s.id}>
              <Text style={styles.name}>{s.purpose}</Text>
              <Text style={styles.muted}>{shareStatusText(s, now)}</Text>
            </Card>
          ))}
          <Acilir baslik={t.shareId}>
            <Text style={styles.muted}>{t.shareIdHint}</Text>
            <Text selectable style={styles.name}>
              {wallet.shareId}
            </Text>
          </Acilir>
        </>
      ) : null}

      <Card style={{ gap: 12 }} ref={hedefRef('cuzdan.sil')} testID="hesap-sil-kart">
        {silAcik ? (
          <>
            <Text style={styles.muted}>
              Telefon numaran, arazilerin, soruların, notların ve cihazların kalıcı olarak silinir.
              Geri alınamaz. İstersen önce verilerini indir.
            </Text>
            <Text style={styles.name}>Onaylamak için kutuya SIL yaz</Text>
            <TextInput
              testID="hesap-sil-onay"
              value={silOnay}
              onChangeText={setSilOnay}
              autoCapitalize="characters"
              autoCorrect={false}
              style={styles.sil}
              accessibilityLabel="Silme onayı"
            />
            <Button
              testID="hesap-sil-gonder"
              label="Hesabımı ve tüm verilerimi sil"
              variant="danger"
              onPress={() => void hesabiSil()}
            />
            <Button label="Vazgeç" variant="secondary" onPress={() => setSilAcik(false)} />
          </>
        ) : (
          <Button
            testID="hesap-sil-ac"
            label="Hesabımı sil"
            variant="danger"
            onPress={() => setSilAcik(true)}
          />
        )}
      </Card>
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fontFamily.extrabold, fontSize: 20, color: colors.ink },
  section: { fontFamily: fontFamily.extrabold, fontSize: 17, color: colors.ink, marginTop: 8 },
  row: { gap: 2 },
  name: { fontFamily: fontFamily.extrabold, fontSize: 16, color: colors.ink },
  muted: { fontFamily: fontFamily.semibold, fontSize: fontSize.small, color: colors.textMuted },
  sil: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    minHeight: 44,
    paddingHorizontal: 12,
    fontFamily: fontFamily.bold,
    fontSize: fontSize.body,
    color: colors.forest,
  },
});
