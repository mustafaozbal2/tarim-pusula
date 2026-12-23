import { View } from 'react-native';
import { Ikon } from './Ikon';
import { Text } from './Metin';
import { RISK_YAZISI, riskler } from './risk';
import { r, yazi } from './ui';

/** Karşı tarafın yazısında risk belirtisi varsa altına kısa, sakin hatırlatma. Kişiyi suçlamaz, bir şey engellemez. */
export function RiskNotu({ metin }: { metin: string }) {
  const l = riskler(metin);
  if (!l.length) return null;
  return (
    <View
      testID="risk-notu"
      style={{
        flexDirection: 'row',
        gap: 8,
        alignSelf: 'flex-start',
        maxWidth: '92%',
        backgroundColor: r.amberSoft,
        borderRadius: 14,
        padding: 10,
      }}
    >
      <Ikon ad="kalkan" boy={18} renk={r.amberText} />
      <Text
        style={{
          flex: 1,
          fontFamily: yazi.semibold,
          fontSize: 13,
          lineHeight: 18,
          color: r.amberText,
        }}
      >
        {l
          .slice(0, 2)
          .map((x) => RISK_YAZISI[x])
          .join(' ')}
      </Text>
    </View>
  );
}
