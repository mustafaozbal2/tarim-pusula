import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';
import { api } from '../../src/api';
import { Bos, Kart, Not, Rozet, Sayfa, useVeri, Yazi, Yukleniyor } from '../../src/ui';

export default function Mesajlar() {
  const router = useRouter();
  const { veri, hata, yukleniyor, yenile } = useVeri(() => api.sohbetler());
  useFocusEffect(useCallback(() => void yenile(), [yenile]));
  if (!veri && yukleniyor) return <Yukleniyor />;
  return (
    <Sayfa yenile={() => void yenile()}>
      {hata ? <Not>{hata}</Not> : null}
      {veri?.length ? (
        veri.map((s) => (
          <Kart key={s.id} onPress={() => router.push(`/sohbet/${s.id}`)}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Yazi kalin>{s.karsiAd}</Yazi>
              {s.okunmamis ? (
                <Rozet ton="kirmizi">{s.okunmamis} yeni</Rozet>
              ) : s.anlasildi ? (
                <Rozet>Anlaşıldı</Rozet>
              ) : null}
            </View>
            <Yazi soluk>
              {s.konu} · {s.benimRolum === 'alici' ? 'alıyorsunuz' : 'satıyorsunuz'}
            </Yazi>
            {s.sonMesaj ? (
              <Yazi>{s.sonMesaj.length > 80 ? s.sonMesaj.slice(0, 77) + '...' : s.sonMesaj}</Yazi>
            ) : null}
          </Kart>
        ))
      ) : (
        <Bos>Henüz mesajınız yok. Bir talebe teklif verin ya da bir ilana yazın.</Bos>
      )}
    </Sayfa>
  );
}
