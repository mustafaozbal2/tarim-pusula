import { colors, elevation, fontSize, MIN_TOUCH_TARGET, radius } from '@tarim/ui';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

/** Pusula Pazar ortak parçaları: Tarım Pusula belirteçleri (@tarim/ui), buğday vurgusu pazarın imzası. */

export const r = colors;

export function Sayfa({ children, yenile }: { children: ReactNode; yenile?: () => void }) {
  return (
    <ScrollView
      style={s.sayfa}
      contentContainerStyle={s.sayfaIc}
      keyboardShouldPersistTaps="handled"
    >
      {children}
      {yenile ? <Dugme etiket="Yenile" tur="yazi" onPress={yenile} /> : null}
    </ScrollView>
  );
}

export function Kart({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  return onPress ? (
    <Pressable onPress={onPress} style={({ pressed }) => [s.kart, pressed && { opacity: 0.85 }]}>
      {children}
    </Pressable>
  ) : (
    <View style={s.kart}>{children}</View>
  );
}

export function Baslik({ children }: { children: ReactNode }) {
  return <Text style={s.baslik}>{children}</Text>;
}
export function Yazi({
  children,
  soluk,
  kalin,
}: {
  children: ReactNode;
  soluk?: boolean;
  kalin?: boolean;
}) {
  return (
    <Text
      style={[
        s.yazi,
        soluk && { color: r.textMuted, fontSize: fontSize.small },
        kalin && { fontWeight: '700' },
      ]}
    >
      {children}
    </Text>
  );
}

export function Rozet({
  children,
  ton = 'yesil',
}: {
  children: ReactNode;
  ton?: 'yesil' | 'bugday' | 'gri' | 'kirmizi';
}) {
  const bg = { yesil: r.pistachio, bugday: r.amberSoft, gri: '#E6E8E8', kirmizi: r.brickSoft }[ton];
  const fg = { yesil: r.forest, bugday: r.amberText, gri: r.textMuted, kirmizi: r.brick }[ton];
  return (
    <View style={[s.rozet, { backgroundColor: bg }]}>
      <Text style={{ color: fg, fontSize: fontSize.caption, fontWeight: '700' }}>{children}</Text>
    </View>
  );
}

export function Dugme({
  etiket,
  onPress,
  tur = 'ana',
  mesgul,
  devreDisi,
}: {
  etiket: string;
  onPress: () => void;
  tur?: 'ana' | 'ikinci' | 'yazi' | 'tehlike';
  mesgul?: boolean;
  devreDisi?: boolean;
}) {
  const kapali = mesgul || devreDisi;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={kapali}
      onPress={onPress}
      style={({ pressed }) => [
        s.dugme,
        tur === 'ana' && { backgroundColor: r.forest },
        tur === 'ikinci' && { backgroundColor: r.surface, borderWidth: 1.5, borderColor: r.forest },
        tur === 'tehlike' && { backgroundColor: r.surface, borderWidth: 1.5, borderColor: r.brick },
        tur === 'yazi' && { backgroundColor: 'transparent' },
        (pressed || kapali) && { opacity: 0.6 },
      ]}
    >
      {mesgul ? (
        <ActivityIndicator color={tur === 'ana' ? r.onForest : r.forest} />
      ) : (
        <Text
          style={{
            color: tur === 'ana' ? r.onForest : tur === 'tehlike' ? r.brick : r.forest,
            fontWeight: '700',
            fontSize: fontSize.body,
          }}
        >
          {etiket}
        </Text>
      )}
    </Pressable>
  );
}

export function Alan({ etiket, ...p }: TextInputProps & { etiket: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={s.etiket}>{etiket}</Text>
      <TextInput
        placeholderTextColor="#8A9A99"
        style={[s.girdi, p.multiline && { minHeight: 90, textAlignVertical: 'top' }]}
        {...p}
      />
    </View>
  );
}

/** Seçenek düğmeleri (tek seçim). */
export function Secim<T extends string>({
  secenekler,
  deger,
  sec,
}: {
  secenekler: readonly (readonly [T, string])[];
  deger: T | null;
  sec: (v: T) => void;
}) {
  return (
    <View style={s.secimSatir}>
      {secenekler.map(([v, ad]) => (
        <Pressable
          key={v}
          accessibilityRole="button"
          accessibilityState={{ selected: v === deger }}
          onPress={() => sec(v)}
          style={[s.secim, v === deger && { backgroundColor: r.forest, borderColor: r.forest }]}
        >
          <Text style={{ color: v === deger ? r.onForest : r.forest, fontWeight: '600' }}>
            {ad}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Not({ children, ton = 'hata' }: { children: ReactNode; ton?: 'hata' | 'bilgi' }) {
  return (
    <View
      style={[
        s.not,
        ton === 'hata' ? { backgroundColor: r.brickSoft } : { backgroundColor: r.amberSoft },
      ]}
    >
      <Text style={{ color: ton === 'hata' ? r.brick : r.amberText }}>{children}</Text>
    </View>
  );
}

export function Bos({ children }: { children: ReactNode }) {
  return <Text style={s.bos}>{children}</Text>;
}

/** Veri yükleme: yükleniyor / hata / veri; `yenile` ile yeniden çekilir. */
export function useVeri<T>(yukle: () => Promise<T>, bag: unknown[] = []) {
  const [veri, setVeri] = useState<T | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  // Bağımlılıklar çağırandan gelir (`bag`).
  const cek = useCallback(yukle, bag);
  const yenile = useCallback(async () => {
    setYukleniyor(true);
    try {
      setVeri(await cek());
      setHata(null);
    } catch (e) {
      setHata((e as Error).message);
    } finally {
      setYukleniyor(false);
    }
  }, [cek]);
  useEffect(() => {
    void yenile();
  }, [yenile]);
  return { veri, hata, yukleniyor, yenile };
}

export function Yukleniyor() {
  return <ActivityIndicator style={{ marginTop: 40 }} color={r.forest} size="large" />;
}

const s = StyleSheet.create({
  sayfa: { flex: 1, backgroundColor: r.background },
  sayfaIc: { padding: 14, gap: 12, paddingBottom: 40 },
  kart: {
    backgroundColor: r.surface,
    borderRadius: radius.card,
    padding: 14,
    gap: 6,
    ...elevation.card,
  },
  baslik: { fontSize: fontSize.title, fontWeight: '800', color: '#1E2B2A' },
  yazi: { fontSize: fontSize.body, color: '#1E2B2A' },
  rozet: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  dugme: {
    minHeight: MIN_TOUCH_TARGET + 4,
    borderRadius: radius.row,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  etiket: { fontSize: fontSize.small, color: r.textMuted, fontWeight: '600' },
  girdi: {
    minHeight: MIN_TOUCH_TARGET + 4,
    borderWidth: 1,
    borderColor: r.border,
    borderRadius: radius.row,
    backgroundColor: r.surface,
    paddingHorizontal: 12,
    fontSize: fontSize.body,
    color: '#1E2B2A',
  },
  secimSatir: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  secim: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: r.border,
    backgroundColor: r.surface,
    justifyContent: 'center',
  },
  not: { borderRadius: radius.row, padding: 12 },
  bos: { textAlign: 'center', color: r.textMuted, marginTop: 30, fontSize: fontSize.body },
});
