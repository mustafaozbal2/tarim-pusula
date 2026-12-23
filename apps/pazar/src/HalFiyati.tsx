import { elevation, radius } from '@tarim/ui';
import { View } from 'react-native';
import { Text } from './Metin';
import { api } from './api';
import { bugunTr, gun, tl } from './bicim';
import { Ikon } from './Ikon';
import { r, useVeri, yazi } from './ui';

/**
 * Ürünün hal ve borsadaki son fiyatları: pazarlıkta dayanak. Kaynağın yazdığı aralık olduğu gibi gösterilir, yorum
 * ya da öneri fiyat üretilmez. Fiyat yoksa hiçbir şey çizilmez.
 */
export function HalFiyatlari({
  urunId,
  baslik,
}: {
  urunId: string;
  /** Verilirse kendi beyaz kartı olarak, ürün adıyla çizilir. */
  baslik?: string;
}) {
  const { veri } = useVeri(() => api.urunFiyat(urunId).catch(() => []), [urunId]);
  if (!veri?.length) return null;
  return (
    <View
      testID="hal-fiyati"
      style={
        baslik
          ? {
              backgroundColor: r.surface,
              borderRadius: radius.card,
              padding: 16,
              gap: 8,
              ...elevation.card,
            }
          : { backgroundColor: '#F3F8F7', borderRadius: 14, padding: 12, gap: 6 }
      }
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ikon ad="terazi" boy={16} renk={r.forest} />
        <Text style={{ fontFamily: yazi.bold, fontSize: 13, color: r.forest }}>
          {baslik ? `${baslik}: hal ve borsa fiyatı` : 'Hal ve borsa fiyatı'} (toptan, kg)
        </Text>
      </View>
      {veri.map((f) => (
        <View
          key={f.yer}
          style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: yazi.semibold, fontSize: 13, color: r.ink }}>{f.yer}</Text>
            <Text style={{ fontFamily: yazi.medium, fontSize: 12, color: r.textMuted }}>
              {f.urunAdi} · {gun(f.tarih, bugunTr())}
            </Text>
          </View>
          <Text
            style={{
              fontFamily: yazi.extrabold,
              fontSize: 14,
              color: r.ink,
              fontVariant: ['tabular-nums'],
            }}
          >
            {f.enAz === f.enCok ? tl(f.enAz) : `${tl(f.enAz).replace(' TL', '')}-${tl(f.enCok)}`}
          </Text>
        </View>
      ))}
    </View>
  );
}
