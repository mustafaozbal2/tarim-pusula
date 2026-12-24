import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontFamily, fontSize } from '@tarim/ui';
import { Onay } from './Giris';
import { SITE_ADRESI } from '../home/cizim';
import { api } from '../session';
import { kuralKabulEdildi, KURAL_AMAC, KURAL_SURUMU } from '../yasal/kural';

const ac = (sayfa: string) => void Linking.openURL(`${SITE_ADRESI}/${sayfa}`).catch(() => {});

/** Gizlilik politikası ve kullanım kuralları bağlantıları (Google Play: uygulama içinden açılmalı). */
export function YasalBaglantilar() {
  return (
    <View style={s.baglantilar}>
      <Pressable
        accessibilityRole="link"
        onPress={() => ac('gizlilik.html')}
        hitSlop={8}
        testID="yasal-gizlilik"
      >
        <Text style={s.bag}>Gizlilik politikası</Text>
      </Pressable>
      <Pressable
        accessibilityRole="link"
        onPress={() => ac('kurallar.html')}
        hitSlop={8}
        testID="yasal-kurallar"
      >
        <Text style={s.bag}>Kullanım kuralları</Text>
      </Pressable>
    </View>
  );
}

/**
 * İlan, kart ya da yorumdan önce kuralların kabulü (Google Play kullanıcı içeriği kuralı). Kutuya
 * dokunmak kabuldür ve sunucuya yazılır; bir kez kabul eden, kurallar değişene kadar yeniden görmez.
 */
export function KuralOnayi({ onDurum }: { onDurum: (kabul: boolean) => void }) {
  const [kabul, setKabul] = useState<boolean | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState(false);
  useEffect(() => {
    let acik = true;
    void api
      .rizalar()
      .then(kuralKabulEdildi)
      .catch(() => false)
      .then((k) => {
        if (!acik) return;
        setKabul(k);
        onDurum(k);
      });
    return () => {
      acik = false;
    };
  }, []);
  const kabulEt = async () => {
    if (kabul || mesgul) return;
    setMesgul(true);
    setHata(false);
    try {
      await api.rizaVer({ purpose: KURAL_AMAC, granted: true, policyVersion: KURAL_SURUMU });
      setKabul(true);
      onDurum(true);
    } catch {
      setHata(true);
    } finally {
      setMesgul(false);
    }
  };
  if (kabul === null) return null;
  return (
    <View style={{ gap: 6 }}>
      <Onay checked={kabul} onChange={() => void kabulEt()} testID="kural-kabul">
        {kabul
          ? 'Kullanım kurallarını kabul ettin.'
          : 'Kullanım kurallarını okudum, kabul ediyorum.'}
      </Onay>
      <Pressable accessibilityRole="link" onPress={() => ac('kurallar.html')} hitSlop={6}>
        <Text style={s.bag}>Kuralları oku</Text>
      </Pressable>
      {hata ? (
        <Text style={s.hata}>Kaydedilemedi. İnternetini kontrol edip yeniden dokun.</Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  baglantilar: { flexDirection: 'row', justifyContent: 'center', gap: 18, paddingVertical: 6 },
  bag: {
    fontFamily: fontFamily.bold,
    fontSize: 13,
    color: colors.forest,
    textDecorationLine: 'underline',
  },
  hata: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.brick },
});
