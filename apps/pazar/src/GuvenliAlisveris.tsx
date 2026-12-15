import { View } from 'react-native';
import { Yazi } from './ui';

/**
 * Güvenli alışveriş notu (G44). Tarım Pusula yalnız tanıştırır; para, ürün ve sözleşme taraflar
 * arasındadır. Not her ilanın altında görünür (sorumluluğun kimde olduğu açıkça yazılı kalsın).
 */
export function GuvenliAlisveris() {
  return (
    <View
      style={{ borderRadius: 12, padding: 12, backgroundColor: '#FFF8E6', gap: 4 }}
      accessibilityRole="summary"
    >
      <Yazi kalin>Güvenli alışveriş</Yazi>
      <Yazi soluk>Kapora ya da ön ödeme göndermeyin. Ürünü yerinde görün, sonra ödeyin.</Yazi>
      <Yazi soluk>Şüpheli bir ilan görürseniz "Şikâyet et" ile bildirin.</Yazi>
      <Yazi soluk>
        Pusula Pazar yalnız alıcıyla satıcıyı tanıştırır; ödemeye, ürüne ve teslimata taraf
        değildir.
      </Yazi>
    </View>
  );
}
