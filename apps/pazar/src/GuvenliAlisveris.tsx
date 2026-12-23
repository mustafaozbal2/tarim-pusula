import { View } from 'react-native';
import { Ikon } from './Ikon';
import { Kart, r, Yazi } from './ui';

/** Güvenli alışveriş notu (G44): sorumluluğun kimde olduğu her ilanda yazılı kalır. */
export function GuvenliAlisveris() {
  return (
    <Kart stil={{ backgroundColor: r.amberSoft }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Ikon ad="kalkan" renk={r.amberText} />
        <View style={{ flex: 1, gap: 2 }}>
          <Yazi kalin>Kapora göndermeyin</Yazi>
          <Yazi soluk>
            Ürünü yerinde görün, sonra ödeyin. Şüpheli ilanı şikâyet edin. Pusula Pazar yalnız
            tanıştırır; ödemeye, ürüne ve teslimata taraf değildir.
          </Yazi>
        </View>
      </View>
    </Kart>
  );
}
