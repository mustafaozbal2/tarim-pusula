import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from 'react-native';
import { useOlcek } from './ayar';

/** Yazı boyutu ayarına uyan Text ve TextInput. Uygulamada react-native'inki yerine bunlar kullanılır. */
function buyut(style: TextProps['style'], olcek: number): TextStyle | null {
  if (olcek === 1) return null;
  const s = StyleSheet.flatten(style) ?? {};
  return {
    fontSize: (s.fontSize ?? 14) * olcek,
    ...(s.lineHeight ? { lineHeight: s.lineHeight * olcek } : {}),
  };
}
export function Text(p: TextProps) {
  return <RNText {...p} style={[p.style, buyut(p.style, useOlcek())]} />;
}
export function TextInput(p: TextInputProps) {
  return <RNTextInput {...p} style={[p.style, buyut(p.style, useOlcek())]} />;
}
