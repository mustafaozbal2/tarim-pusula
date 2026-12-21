import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontFamily, fontSize, spacing } from '@tarim/ui';

/**
 * Boş ekran yerine: ne işe yaradığı, nasıl çalıştığı ve (varsa) "Örnek" etiketli bir kart. Çiftçi ilk dakikada
 * boş sayfa değil, sayfanın ne vereceğini görür. Örnek kart gerçek veri gibi görünmesin diye açıkça etiketlidir.
 */
export interface BosOrnek {
  baslik: string;
  satirlar: string[];
}
export interface BosEylem {
  etiket: string;
  onPress: () => void;
  testID?: string;
}

export function BosDurum({
  baslik,
  metin,
  adimlar,
  ornek,
  eylemler,
  testID,
}: {
  baslik: string;
  metin?: string;
  adimlar?: string[];
  ornek?: BosOrnek;
  eylemler?: BosEylem[];
  testID?: string;
}) {
  return (
    <View style={s.kap} testID={testID}>
      <Text style={s.baslik} accessibilityRole="header">
        {baslik}
      </Text>
      {metin ? <Text style={s.metin}>{metin}</Text> : null}
      {adimlar?.length ? (
        <View style={s.adimlar}>
          {adimlar.map((a, i) => (
            <View key={i} style={s.adimSatir}>
              <View style={s.no}>
                <Text style={s.noYazi}>{i + 1}</Text>
              </View>
              <Text style={s.adimYazi}>{a}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {ornek ? (
        <View style={s.ornek} accessibilityLabel={`Örnek: ${ornek.baslik}`}>
          <View style={s.rozet}>
            <Text style={s.rozetYazi}>ÖRNEK</Text>
          </View>
          <Text style={s.ornekBaslik}>{ornek.baslik}</Text>
          {ornek.satirlar.map((x, i) => (
            <Text key={i} style={s.ornekSatir}>
              {x}
            </Text>
          ))}
        </View>
      ) : null}
      {eylemler?.map((e) => (
        <Pressable
          key={e.etiket}
          accessibilityRole="button"
          onPress={e.onPress}
          testID={e.testID}
          style={({ pressed }) => [s.eylem, pressed && { opacity: 0.8 }]}
        >
          <Text style={s.eylemYazi}>{e.etiket}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  kap: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 14,
    padding: spacing.lg,
    gap: spacing.md,
  },
  baslik: { fontFamily: fontFamily.extrabold, fontSize: fontSize.body + 2, color: colors.forest },
  metin: { fontFamily: fontFamily.medium, fontSize: fontSize.body, color: colors.textMuted },
  adimlar: { gap: spacing.sm },
  adimSatir: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  no: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.forest,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  noYazi: { color: '#FFFFFF', fontSize: 13, fontFamily: fontFamily.bold },
  adimYazi: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.body,
    color: colors.forest,
  },
  ornek: {
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.forest,
    backgroundColor: '#F3FAF8',
    padding: spacing.md,
    gap: 4,
  },
  rozet: {
    alignSelf: 'flex-start',
    backgroundColor: '#F2C14E',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  rozetYazi: { fontFamily: fontFamily.extrabold, fontSize: 12, color: '#3D2E00', letterSpacing: 1 },
  ornekBaslik: { fontFamily: fontFamily.extrabold, fontSize: fontSize.body, color: colors.forest },
  ornekSatir: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.body - 1,
    color: colors.textMuted,
  },
  eylem: {
    backgroundColor: colors.forest,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  eylemYazi: { color: '#FFFFFF', fontFamily: fontFamily.bold, fontSize: fontSize.body },
});
