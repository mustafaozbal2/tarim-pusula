import { Children, isValidElement, type ComponentRef, type ReactNode, type Ref } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, elevation, fontFamily, fontSize, radius, Yayli } from '@tarim/ui';
import { Icon, type IconName } from './Icon';
import { Kabuk, type BantBilgisi, type Kahraman } from './Kabuk';
import { UstBant } from './UstBant';

/** Akış sayfası: içindeki `FlowHeader` sayfanın sabit üst bandı olur, kalanı içeriktir. */
export function FlowScreen({
  children,
  footer,
  kahraman,
}: {
  children: ReactNode;
  footer?: ReactNode;
  kahraman?: Kahraman;
}) {
  const parcalar = Children.toArray(children);
  const baslik = parcalar.find((c) => isValidElement(c) && c.type === FlowHeader);
  return (
    <Kabuk
      bant={isValidElement<BantBilgisi>(baslik) ? baslik.props : undefined}
      footer={footer}
      kahraman={kahraman}
    >
      {parcalar.filter((c) => c !== baslik)}
    </Kabuk>
  );
}

/** Sayfanın üst bandı. `FlowScreen` içinde doğrudan çocuk olmalı; harita gibi tam ekran sayfada kendi çizilir. */
export function FlowHeader(props: BantBilgisi) {
  return <UstBant {...props} />;
}

type Tone = 'primary' | 'outline' | 'soft';

/** Prototipteki büyük seçim satırı: ikon + başlık + açıklama (en az 92 px). */
export function ChoiceRow(props: {
  title: string;
  hint: string;
  icon: IconName;
  tone: Tone;
  onPress: () => void;
  testID?: string;
  ref?: Ref<ComponentRef<typeof View>>;
}) {
  const dark = props.tone === 'primary';
  const soft = props.tone === 'soft';
  const fg = dark ? '#FFFFFF' : soft ? colors.pistachioText : colors.forest;
  return (
    <Yayli
      ref={props.ref}
      testID={props.testID}
      accessibilityRole="button"
      accessibilityLabel={props.title}
      onPress={props.onPress}
      style={[
        styles.choice,
        dark && { backgroundColor: colors.forest },
        soft && { backgroundColor: colors.pistachio },
      ]}
    >
      <View style={[styles.choiceIcon, dark && styles.choiceIconDark]}>
        <Icon name={props.icon} size={30} color={dark ? '#FFFFFF' : fg} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.choiceTitle, { color: fg }]}>{props.title}</Text>
        <Text
          style={[
            styles.choiceHint,
            { color: dark ? '#CFE0D6' : soft ? '#2F4B24' : colors.textMuted },
          ]}
        >
          {props.hint}
        </Text>
      </View>
    </Yayli>
  );
}

/** Kısa bilgi/uyarı kutusu; renk tek başına anlam taşımaz, yazı her zaman var. */
export function Notice({
  children,
  tone = 'info',
}: {
  children: ReactNode;
  tone?: 'info' | 'warn';
}) {
  return (
    <View style={[styles.notice, tone === 'warn' && { backgroundColor: colors.amberSoft }]}>
      <Text style={[styles.noticeText, tone === 'warn' && { color: colors.amberText }]}>
        {children}
      </Text>
    </View>
  );
}

export const titleStyle = {
  fontFamily: fontFamily.extrabold,
  fontSize: 26,
  letterSpacing: -0.5,
  color: colors.ink,
  lineHeight: 34,
} as const;
export const subtitleStyle = {
  fontFamily: fontFamily.semibold,
  fontSize: fontSize.body,
  color: colors.textMuted,
} as const;

const styles = StyleSheet.create({
  choice: {
    minHeight: 84,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    ...elevation.card,
  },
  choiceIcon: {
    width: 52,
    height: 52,
    borderRadius: 17,
    backgroundColor: colors.pistachio,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceIconDark: { backgroundColor: 'rgba(255,255,255,0.16)' },
  choiceTitle: { fontFamily: fontFamily.extrabold, fontSize: 17 },
  choiceHint: { fontFamily: fontFamily.semibold, fontSize: fontSize.small, marginTop: 2 },
  notice: {
    backgroundColor: colors.pistachio,
    borderRadius: radius.row,
    padding: 14,
  },
  noticeText: {
    fontFamily: fontFamily.bold,
    fontSize: fontSize.small,
    color: colors.pistachioText,
  },
});
