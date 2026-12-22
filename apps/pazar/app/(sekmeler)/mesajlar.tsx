import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api, type SohbetOzet } from '../../src/api';
import { zaman } from '../../src/bicim';
import { Harf } from '../../src/Harf';
import { useOturum } from '../../src/oturum';
import { Bos, Hata, r, Rozet, Sayfa, useVeri, yazi, Yukleniyor } from '../../src/ui';
import { Ust } from '../../src/Ust';

export default function Mesajlar() {
  const router = useRouter();
  const { okunmamisYenile } = useOturum();
  const { veri, hata, yenile } = useVeri(() => api.sohbetler());
  const hepsi = useCallback(
    () => Promise.all([yenile(), okunmamisYenile()]),
    [yenile, okunmamisYenile],
  );
  useFocusEffect(useCallback(() => void hepsi(), [hepsi]));
  return (
    <Sayfa yenile={hepsi} ust={<Ust baslik="Mesajlar" />}>
      {hata ? <Hata metin={hata} yenile={yenile} /> : null}
      {!veri && !hata ? <Yukleniyor /> : null}
      {veri?.length ? (
        <View style={s.liste}>
          {veri.map((x, i) => (
            <Satir key={x.id} x={x} ilk={i === 0} onPress={() => router.push(`/sohbet/${x.id}`)} />
          ))}
        </View>
      ) : veri ? (
        <Bos
          ikon="mesaj"
          baslik="Henüz mesajınız yok"
          eylem={{ etiket: 'İlanlara bak', onPress: () => router.push('/ilanlar') }}
        >
          Bir talebe teklif verin ya da bir ilana yazın; konuşma burada görünür.
        </Bos>
      ) : null}
    </Sayfa>
  );
}

function Satir({ x, ilk, onPress }: { x: SohbetOzet; ilk: boolean; onPress: () => void }) {
  const yeni = x.okunmamis > 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${x.karsiAd}, ${x.konu}${yeni ? `, ${x.okunmamis} yeni mesaj` : ''}`}
      onPress={onPress}
      style={({ pressed }) => [
        s.satir,
        !ilk && s.cizgi,
        pressed && { backgroundColor: r.pistachio },
      ]}
    >
      <Harf ad={x.karsiAd} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={s.ust}>
          <Text style={s.ad} numberOfLines={1}>
            {x.karsiAd}
          </Text>
          <Text style={[s.saat, yeni && { color: r.forest, fontFamily: yazi.bold }]}>
            {zaman(x.sonMesajAt)}
          </Text>
        </View>
        <Text style={s.konu} numberOfLines={1}>
          {x.konu} · {x.benimRolum === 'alici' ? 'alıyorsunuz' : 'satıyorsunuz'}
        </Text>
        <View style={s.ust}>
          <Text style={[s.son, yeni && { color: r.ink, fontFamily: yazi.bold }]} numberOfLines={1}>
            {x.sonMesaj ?? 'Henüz mesaj yazılmadı'}
          </Text>
          {yeni ? (
            <View style={s.sayi}>
              <Text style={s.sayiYazi}>{x.okunmamis}</Text>
            </View>
          ) : x.anlasildi ? (
            <Rozet>Anlaşıldı</Rozet>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  liste: { backgroundColor: r.surface, borderRadius: 22, overflow: 'hidden' },
  satir: { flexDirection: 'row', gap: 12, padding: 14, alignItems: 'center' },
  cizgi: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: r.border },
  ust: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ad: { flex: 1, fontFamily: yazi.bold, fontSize: 15, color: r.ink },
  saat: { fontFamily: yazi.medium, fontSize: 12, color: r.textMuted },
  konu: { fontFamily: yazi.semibold, fontSize: 12, color: r.forest },
  son: { flex: 1, fontFamily: yazi.medium, fontSize: 14, color: r.textMuted },
  sayi: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: r.brick,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sayiYazi: { color: '#FFFFFF', fontFamily: yazi.extrabold, fontSize: 12 },
});
