import { elevation } from '@tarim/ui';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from './Metin';
import type { Ilan } from './api';
import { gunTr, kg, tl } from './bicim';
import { Ikon } from './Ikon';
import { IlanFoto } from './IlanFoto';
import { r, Rozet, yazi } from './ui';

/** Fiyat yazısı: ürün ilanında kilo fiyatı. */
export const ilanFiyati = (i: { fiyatTl: number; miktarKg: number | null }) =>
  i.miktarKg ? `${tl(i.fiyatTl)}/kg` : tl(i.fiyatTl);

export const yer = (i: { province: string; district: string | null }) =>
  i.district ? `${i.district}, ${i.province}` : i.province;

/** İlan kartı: fotoğraf, fiyat, başlık, yer. İki sütunlu ızgarada ve yana kayan şeritte kullanılır. */
export function IlanKarti({ i, genislik }: { i: Ilan; genislik?: number }) {
  const router = useRouter();
  const durum = i.satildi
    ? 'Satıldı'
    : i.aktif === false
      ? 'Yayından kalktı'
      : i.suresiDoldu
        ? 'Süresi doldu'
        : null;
  return (
    <Pressable
      onPress={() => router.push(`/ilan/${i.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${i.baslik}, ${ilanFiyati(i)}, ${yer(i)}${durum ? `, ${durum}` : ''}`}
      testID="ilan-karti"
      style={({ pressed }) => [
        s.kart,
        genislik ? { width: genislik } : { flex: 1 },
        pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] },
      ]}
    >
      <View style={durum ? { opacity: 0.55 } : undefined}>
        <IlanFoto
          ilanId={i.id}
          sira={i.kapakFoto}
          kategori={i.kategori}
          yukseklik={118}
          aciklama={`${i.baslik} fotoğrafı`}
        />
      </View>
      <View style={s.ustRozet}>
        {durum ? (
          <Rozet ton="kirmizi">{durum}</Rozet>
        ) : i.neden ? (
          <Rozet ton="bugday">{i.neden}</Rozet>
        ) : i.benim ? (
          <Rozet>Sizin ilanınız</Rozet>
        ) : null}
      </View>
      {i.favoride ? (
        <View style={s.kalp}>
          <Ikon ad="kalp-dolu" boy={16} renk={r.brick} />
        </View>
      ) : null}
      <View style={s.ic}>
        <Text style={s.fiyat} numberOfLines={1}>
          {ilanFiyati(i)}
        </Text>
        <Text style={s.baslik} numberOfLines={2}>
          {i.baslik}
        </Text>
        <Text style={s.alt} numberOfLines={1}>
          {i.miktarKg ? kg(i.miktarKg) : i.durumUrun === 'sifir' ? 'Sıfır' : 'İkinci el'}
          {i.sahipRol === 'bayi' ? ' · Bayi' : ''} · {gunTr(i.createdAt)}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Ikon ad="konum" boy={13} renk={r.textMuted} />
          <Text style={[s.alt, { flex: 1 }]} numberOfLines={1}>
            {yer(i)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

/** İki sütunlu ilan ızgarası. */
export function IlanIzgara({ ilanlar }: { ilanlar: Ilan[] }) {
  const satirlar: Ilan[][] = [];
  for (let n = 0; n < ilanlar.length; n += 2) satirlar.push(ilanlar.slice(n, n + 2));
  return (
    <View style={{ gap: 12 }}>
      {satirlar.map((x) => (
        <View key={x[0]!.id} style={{ flexDirection: 'row', gap: 12 }}>
          {x.map((i) => (
            <IlanKarti key={i.id} i={i} />
          ))}
          {x.length === 1 ? <View style={{ flex: 1 }} /> : null}
        </View>
      ))}
    </View>
  );
}

/** Yana kayan ilan şeridi. */
export function IlanSeridi({ ilanlar }: { ilanlar: Ilan[] }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -16 }}
      contentContainerStyle={{ gap: 12, paddingHorizontal: 16, paddingBottom: 8 }}
    >
      {ilanlar.map((i) => (
        <IlanKarti key={i.id} i={i} genislik={184} />
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  kart: { backgroundColor: r.surface, borderRadius: 18, overflow: 'hidden', ...elevation.card },
  ustRozet: { position: 'absolute', left: 8, top: 8, right: 8 },
  kalp: {
    position: 'absolute',
    right: 8,
    top: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ic: { padding: 11, gap: 3 },
  fiyat: { fontFamily: yazi.extrabold, fontSize: 16, color: r.forest },
  baslik: {
    fontFamily: yazi.semibold,
    fontSize: 14,
    lineHeight: 19,
    minHeight: 38,
    color: r.ink,
  },
  alt: { fontFamily: yazi.medium, fontSize: 12, color: r.textMuted },
});
