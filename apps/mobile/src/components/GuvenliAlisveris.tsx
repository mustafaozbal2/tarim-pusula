import { StyleSheet, Text, View } from 'react-native';
import { colors, fontFamily, radius } from '@tarim/ui';
import { Acilir } from '../design/Hareket';

/**
 * Güvenli alışveriş notu (G44): Arazime Bakan ve Arazi Kiralama ekranlarının altında. Tarım Pusula yalnız
 * tanıştırır; para, iş ve sözleşme taraflar arasındadır (sorumluluğun kimde olduğu açıkça yazılı kalsın).
 */
export function GuvenliAlisveris({ tur }: { tur: 'hizmet' | 'kiralama' }) {
  return (
    <View style={s.kutu} testID="guvenli-alisveris">
      <Text style={s.baslik}>Kapora ya da ön ödeme gönderme</Text>
      <Acilir baslik="Güvenli anlaşma" style={{ backgroundColor: 'rgba(90,61,0,0.07)' }}>
        <Text style={s.yazi}>
          {tur === 'kiralama'
            ? 'Araziyi yerinde görün; tapu ve sahiplik bilgisini kontrol edin, anlaşmayı yazılı yapın.'
            : 'İşi ve ücreti önceden konuşun; iş bitince ödeyin.'}
        </Text>
        <Text style={s.yazi}>Şüpheli bir kişi ya da ilan görürseniz bize bildirin.</Text>
        <Text style={s.yazi}>
          Tarım Pusula yalnız tanıştırır; ödemeye, işe ve sözleşmeye taraf değildir.
        </Text>
      </Acilir>
    </View>
  );
}

const s = StyleSheet.create({
  kutu: { borderRadius: radius.card, padding: 14, backgroundColor: colors.amberSoft, gap: 8 },
  baslik: { fontFamily: fontFamily.extrabold, fontSize: 15, color: colors.amberText },
  yazi: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 20, color: colors.textMuted },
});
