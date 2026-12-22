import { Linking, StyleSheet, Text } from 'react-native';
import { colors, fontFamily } from '@tarim/ui';
import KAYNAKLAR from '../assets/haber/KAYNAKLAR.json';
import { FlowHeader, FlowScreen } from '../src/components/FlowParts';
import { Liste, ListeSatiri } from '../src/components/Gorsel';

interface Kayit {
  dosya: string;
  baslik: string;
  yazar: string;
  lisans: string;
  sayfa: string;
}

/** Dosya adını okunur başlığa çevirir: ön ek, uzantı, alt çizgi. */
const okunur = (b: string) =>
  b
    .replace(/^File:/, '')
    .replace(/\.(jpe?g|png|webp|tiff?)$/i, '')
    .replace(/_/g, ' ')
    .replace(/<[^>]*>/g, '')
    .trim();

/** Play ve lisans koşulu: haber görsellerinin yazarı, lisansı ve kaynağı. */
export default function GorselKaynaklari() {
  const liste = Object.values(KAYNAKLAR as Record<string, Kayit>);
  return (
    <FlowScreen>
      <FlowHeader title="Görsel kaynakları" />
      <Liste ikonsuz>
        {liste.map((k) => (
          <ListeSatiri
            key={k.dosya}
            title={okunur(k.baslik)}
            alt={`${okunur(k.yazar).split('\n')[0]!.slice(0, 80)} · ${k.lisans}`}
            onPress={() => void Linking.openURL(k.sayfa)}
          />
        ))}
      </Liste>
      <Text style={styles.muted}>
        Fotoğraflar: Wikimedia Commons. Hava: Open-Meteo ve MET Norway (CC BY 4.0). Yazı tipi:
        Manrope (SIL OFL).
      </Text>
    </FlowScreen>
  );
}

const styles = StyleSheet.create({
  muted: { fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 19, color: colors.textMuted },
});
