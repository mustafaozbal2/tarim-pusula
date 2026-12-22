import { Fragment, Children, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, elevation, fontFamily, fontSize, radius, Yayli } from '@tarim/ui';
import { IMAGE_FILES, type ImageName } from '../assets';
import { Icon, type IconName } from './Icon';

type GorunumRef = Ref<ComponentRef<typeof View>>;

/** İkon: images/ görseli ya da çizgi ikon, yumuşak köşeli açık zeminde. */
export function IkonDaire({
  image,
  icon,
  size = 44,
  tint = colors.forest,
  zemin = colors.pistachio,
}: {
  image?: ImageName;
  icon?: IconName;
  size?: number;
  tint?: string;
  zemin?: string;
}) {
  return (
    <View
      style={[
        styles.ikon,
        { width: size, height: size, borderRadius: size * 0.32, backgroundColor: zemin },
      ]}
    >
      {image ? (
        <Image
          source={IMAGE_FILES[image] as number}
          style={{ width: size * 0.7, height: size * 0.7 }}
          resizeMode="contain"
        />
      ) : icon ? (
        <Icon name={icon} size={size * 0.52} color={tint} />
      ) : null}
    </View>
  );
}

/** Beyaz gruplu liste: satırlar tek kartta, ince çizgiyle ayrılır (telefon ayarları düzeni). */
export function Liste({
  children,
  testID,
  ikonsuz,
}: {
  children: ReactNode;
  testID?: string;
  /** Satırlarda ikon yok: ayraç yazı hizasından başlar. */
  ikonsuz?: boolean;
}) {
  const c = Children.toArray(children);
  return (
    <View style={styles.liste} testID={testID}>
      {c.map((x, i) => (
        <Fragment key={(x as { key?: string }).key ?? i}>
          {i > 0 ? <View style={[styles.cizgi, ikonsuz && { marginLeft: 16 }]} /> : null}
          {x}
        </Fragment>
      ))}
    </View>
  );
}

/** Liste satırı: ikon, ad, sağda değer ya da ok. `alt` yalnız gerçekten bilgi veren kısa metin içindir. */
export function ListeSatiri({
  title,
  alt,
  deger,
  sag,
  image,
  icon,
  onPress,
  tone = 'normal',
  testID,
  ref,
}: {
  title: string;
  alt?: string;
  /** Sağda soluk değer (ör. "3 kayıt"). */
  deger?: string;
  /** Sağda özel öğe (anahtar gibi); ok çizilmez. */
  sag?: ReactNode;
  image?: ImageName;
  icon?: IconName;
  onPress?: () => void;
  tone?: 'normal' | 'danger';
  testID?: string;
  ref?: GorunumRef;
}) {
  const kirmizi = tone === 'danger';
  const ic = (
    <>
      {image || icon ? (
        <IkonDaire
          image={image}
          icon={icon}
          size={38}
          tint={kirmizi ? colors.brick : undefined}
          zemin={kirmizi ? colors.brickSoft : undefined}
        />
      ) : null}
      <View style={styles.satirYazi}>
        <Text style={[styles.satirBaslik, kirmizi && { color: colors.brick }]}>{title}</Text>
        {alt ? <Text style={styles.satirAlt}>{alt}</Text> : null}
      </View>
      {deger ? <Text style={styles.deger}>{deger}</Text> : null}
      {sag ?? (onPress ? <Icon name="chevronRight" size={18} color="#9DB3B1" /> : null)}
    </>
  );
  if (!onPress)
    return (
      <View ref={ref} testID={testID} style={styles.satir}>
        {ic}
      </View>
    );
  return (
    <Yayli
      ref={ref}
      olcek={0.985}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={[title, alt, deger].filter(Boolean).join('. ')}
      onPress={onPress}
      style={styles.satir}
    >
      {ic}
    </Yayli>
  );
}

/** Büyük ikonlu seçenek: resim + ad. Açıklama yalnız ekran okuyucuya okunur, ekranı doldurmaz. */
export function IkonKart({
  title,
  hint,
  image,
  icon,
  onPress,
  testID,
  wide,
  tone = 'normal',
  ref,
}: {
  title: string;
  hint?: string;
  image?: ImageName;
  icon?: IconName;
  onPress: () => void;
  testID?: string;
  /** Tam genişlik (yan yana iki yerine tek). */
  wide?: boolean;
  tone?: 'normal' | 'danger';
  ref?: GorunumRef;
}) {
  const kirmizi = tone === 'danger';
  return (
    <Yayli
      ref={ref}
      olcek={0.955}
      accessibilityRole="button"
      accessibilityLabel={hint ? `${title}. ${hint}` : title}
      testID={testID}
      onPress={onPress}
      style={[styles.tile, wide ? styles.tileWide : styles.tileHalf]}
    >
      <IkonDaire
        image={image}
        icon={icon}
        size={wide ? 44 : 50}
        tint={kirmizi ? colors.brick : undefined}
        zemin={kirmizi ? colors.brickSoft : undefined}
      />
      <Text style={[styles.tileTitle, wide && { flex: 1 }, kirmizi && { color: colors.brick }]}>
        {title}
      </Text>
      {wide ? <Icon name="chevronRight" size={18} color="#9DB3B1" /> : null}
    </Yayli>
  );
}

/** İkonlu kartların ızgarası (iki sütun). */
export function KartIzgara({
  children,
  testID,
  ref,
}: {
  children: ReactNode;
  testID?: string;
  ref?: GorunumRef;
}) {
  return (
    <View ref={ref} style={styles.grid} testID={testID}>
      {children}
    </View>
  );
}

/** Bölüm: kalın başlık ve altında içeriği. */
export function Bolum({
  title,
  children,
  style,
  ref,
}: {
  title: string;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  ref?: Ref<ComponentRef<typeof View>>;
}) {
  return (
    <View ref={ref} style={[styles.section, style]}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  ikon: { alignItems: 'center', justifyContent: 'center' },
  liste: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    paddingVertical: 4,
    ...elevation.card,
  },
  cizgi: { height: StyleSheet.hairlineWidth, backgroundColor: '#CFDEDC', marginLeft: 66 },
  satir: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  satirYazi: { flex: 1, gap: 1 },
  satirBaslik: { fontFamily: fontFamily.bold, fontSize: fontSize.row, color: colors.ink },
  satirAlt: { fontFamily: fontFamily.medium, fontSize: fontSize.small, color: colors.textMuted },
  deger: { fontFamily: fontFamily.semibold, fontSize: 14, color: colors.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 16,
    gap: 14,
    ...elevation.card,
  },
  // İki sütun: satırda iki kart, tek kalan yarım genişlikte kalır.
  tileHalf: { flexBasis: '46%', flexGrow: 1, maxWidth: '49%', minHeight: 122 },
  tileWide: { width: '100%', flexDirection: 'row', alignItems: 'center' },
  tileTitle: {
    fontFamily: fontFamily.extrabold,
    fontSize: fontSize.row,
    lineHeight: 20,
    color: colors.ink,
  },
  section: { gap: 10 },
  sectionTitle: {
    marginTop: 6,
    fontFamily: fontFamily.extrabold,
    fontSize: 20,
    letterSpacing: -0.4,
    color: colors.ink,
  },
});
