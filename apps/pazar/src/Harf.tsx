import { View } from 'react-native';
import { Text } from './Metin';
import { r, yazi } from './ui';

/** Karşı tarafın baş harfi. */
export function Harf({ ad, boy = 46 }: { ad: string; boy?: number }) {
  return (
    <View
      style={{
        width: boy,
        height: boy,
        borderRadius: boy / 2,
        backgroundColor: r.pistachio,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontFamily: yazi.extrabold, fontSize: boy * 0.4, color: r.forest }}>
        {(ad.trim()[0] ?? '?').toLocaleUpperCase('tr')}
      </Text>
    </View>
  );
}
