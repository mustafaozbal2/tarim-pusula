import { StyleSheet, Text, View } from 'react-native';
import { colors, fontFamily, fontSize } from '@tarim/ui';

/**
 * Güvenli alışveriş notu (G44): Arazime Bakan ve Arazi Kiralama ekranlarının altında. Tarım Pusula yalnız
 * tanıştırır; para, iş ve sözleşme taraflar arasındadır (sorumluluğun kimde olduğu açıkça yazılı kalsın).
 */
export function GuvenliAlisveris({ tur }: { tur: 'hizmet' | 'kiralama' }) {
  return (
    <View style={s.kutu} testID="guvenli-alisveris">
      <Text style={s.baslik}>Güvenli anlaşma</Text>
      <Text style={s.yazi}>Kapora ya da ön ödeme göndermeyin.</Text>
      <Text style={s.yazi}>
        {tur === 'kiralama'
          ? 'Araziyi yerinde görün; tapu ve sahiplik bilgisini kontrol edin, anlaşmayı yazılı yapın.'
          : 'İşi ve ücreti önceden konuşun; iş bitince ödeyin.'}
      </Text>
      <Text style={s.yazi}>Şüpheli bir kişi ya da ilan görürseniz bize bildirin.</Text>
      <Text style={s.yazi}>
        Tarım Pusula yalnız tanıştırır; ödemeye, işe ve sözleşmeye taraf değildir.
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  kutu: { borderRadius: 12, padding: 12, backgroundColor: '#FFF8E6', gap: 3, marginTop: 6 },
  baslik: { fontFamily: fontFamily.extrabold, fontSize: fontSize.small, color: colors.forest },
  yazi: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.textMuted },
});
