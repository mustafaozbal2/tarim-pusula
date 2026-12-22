import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

/**
 * Klavye açılınca alttaki yazı kutusu ve düğme görünür kalır (Android kenardan kenara: pencere küçülmez). Üstteki
 * başlığın boyu sayfadan sayfaya değiştiği için kabın ekrandaki yeri ölçülür.
 */
export function Klavye({ children }: { children: ReactNode }) {
  const kap = useRef<ComponentRef<typeof View>>(null);
  const [y, setY] = useState(0);
  if (Platform.OS === 'web') return <View style={{ flex: 1 }}>{children}</View>;
  return (
    <View
      ref={kap}
      style={{ flex: 1 }}
      onLayout={() => kap.current?.measureInWindow((_x, ust) => setY(ust))}
    >
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={y}>
        {children}
      </KeyboardAvoidingView>
    </View>
  );
}
