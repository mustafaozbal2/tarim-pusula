import { colors, elevation, fontFamily, fontSize, MIN_TOUCH_TARGET, radius } from '@tarim/ui';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Text, TextInput } from './Metin';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ikon, type IkonAdi } from './Ikon';
import { Klavye } from './Klavye';

/**
 * Pusula Pazar ortak parçaları. Belirteçler Tarım Pusula'dan (@tarim/ui, docs/TASARIM_REFERANSI.md G50): beyaz kart,
 * çerçeve yok, yumuşak gölge, köşe 22, Manrope. Buğday sarısı pazarın imza rengidir (yalnız vurgu).
 */
export const r = colors;
export const yazi = fontFamily;

/** Sayfa: kaydırılan içerik, aşağı çekince yenileme, isteğe bağlı üst bant ve sabit alt eylem. */
export function Sayfa({
  children,
  yenile,
  ust,
  alt,
}: {
  children: ReactNode;
  yenile?: () => Promise<unknown>;
  ust?: ReactNode;
  alt?: ReactNode;
}) {
  const [cekiyor, setCekiyor] = useState(false);
  const { bottom } = useSafeAreaInsets();
  return (
    <Klavye>
      <View style={s.sayfa}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 28 + (alt ? 0 : bottom) }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            yenile && Platform.OS !== 'web' ? (
              <RefreshControl
                refreshing={cekiyor}
                colors={[r.forest]}
                tintColor={r.forest}
                onRefresh={() => {
                  setCekiyor(true);
                  void yenile().finally(() => setCekiyor(false));
                }}
              />
            ) : undefined
          }
        >
          {ust}
          <View style={s.sayfaIc}>{children}</View>
        </ScrollView>
        {alt ? <View style={[s.alt, { paddingBottom: 12 + bottom }]}>{alt}</View> : null}
      </View>
    </Klavye>
  );
}

export function Kart({
  children,
  onPress,
  etiket,
  stil,
}: {
  children: ReactNode;
  onPress?: () => void;
  /** Dokunulabilir kartın ekran okuyucu adı. */
  etiket?: string;
  stil?: ViewStyle;
}) {
  return onPress ? (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiket}
      style={({ pressed }) => [s.kart, stil, pressed && s.basili]}
    >
      {children}
    </Pressable>
  ) : (
    <View style={[s.kart, stil]}>{children}</View>
  );
}

/** Bölüm başlığı; sağında isteğe bağlı "Tümü" bağlantısı. */
export function Baslik({
  children,
  eylem,
}: {
  children: ReactNode;
  eylem?: { etiket: string; onPress: () => void };
}) {
  return (
    <View style={s.baslikSatir}>
      <Text style={s.baslik} accessibilityRole="header">
        {children}
      </Text>
      {eylem ? (
        <Pressable onPress={eylem.onPress} accessibilityRole="button" style={s.baslikEylem}>
          <Text style={{ fontFamily: yazi.bold, color: r.forest, fontSize: fontSize.small }}>
            {eylem.etiket}
          </Text>
          <Ikon ad="sag" boy={14} renk={r.forest} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function Yazi({
  children,
  soluk,
  kalin,
  satir,
}: {
  children: ReactNode;
  soluk?: boolean;
  kalin?: boolean;
  satir?: number;
}) {
  return (
    <Text
      numberOfLines={satir}
      style={[
        s.yazi,
        soluk && { color: r.textMuted, fontSize: fontSize.small },
        kalin && { fontFamily: yazi.bold },
      ]}
    >
      {children}
    </Text>
  );
}

/** Fiyat ve benzeri ana sayı. */
export function Sayi({ children, boy = 22 }: { children: ReactNode; boy?: number }) {
  return (
    <Text
      style={{
        fontFamily: yazi.extrabold,
        fontSize: boy,
        color: r.ink,
        fontVariant: ['tabular-nums'],
      }}
    >
      {children}
    </Text>
  );
}

const TON = {
  yesil: [r.pistachio, r.forest],
  bugday: [r.amberSoft, r.amberText],
  gri: ['#EDF0F0', r.textMuted],
  kirmizi: [r.brickSoft, r.brick],
} as const;

export function Rozet({
  children,
  ton = 'yesil',
}: {
  children: ReactNode;
  ton?: keyof typeof TON;
}) {
  return (
    <View style={[s.rozet, { backgroundColor: TON[ton][0] }]}>
      <Text
        numberOfLines={1}
        style={{ color: TON[ton][1], fontSize: fontSize.caption, fontFamily: yazi.bold }}
      >
        {children}
      </Text>
    </View>
  );
}

export function Dugme({
  etiket,
  onPress,
  tur = 'ana',
  mesgul,
  devreDisi,
  ikon,
  kisa,
}: {
  etiket: string;
  /** Dar yerde görünen kısa yazı; ekran okuyucu `etiket`i okur. */
  kisa?: string;
  onPress: () => void;
  tur?: 'ana' | 'ikinci' | 'yazi' | 'tehlike';
  mesgul?: boolean;
  devreDisi?: boolean;
  ikon?: IkonAdi;
}) {
  const kapali = mesgul || devreDisi;
  const renk = tur === 'ana' ? r.onForest : tur === 'tehlike' ? r.brick : r.forest;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiket}
      accessibilityState={{ disabled: !!kapali, busy: !!mesgul }}
      disabled={kapali}
      onPress={onPress}
      style={({ pressed }) => [
        s.dugme,
        tur === 'ana' && { backgroundColor: r.forest },
        tur === 'ikinci' && { backgroundColor: r.pistachio },
        tur === 'tehlike' && { backgroundColor: r.brickSoft },
        pressed && s.basili,
        kapali && { opacity: 0.5 },
      ]}
    >
      {mesgul ? (
        <ActivityIndicator color={renk} />
      ) : (
        <>
          {ikon ? <Ikon ad={ikon} boy={18} renk={renk} /> : null}
          <Text style={{ color: renk, fontFamily: yazi.bold, fontSize: fontSize.body }}>
            {kisa ?? etiket}
          </Text>
        </>
      )}
    </Pressable>
  );
}

/** Yan yana eşit genişlikte öğeler. */
export function Yanyana({ children }: { children: ReactNode[] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {children.map((c, i) =>
        c ? (
          <View key={i} style={{ flex: 1 }}>
            {c}
          </View>
        ) : null,
      )}
    </View>
  );
}

export function Alan({
  etiket,
  ipucu,
  ek,
  ...p
}: TextInputProps & { etiket: string; ipucu?: string; ek?: string }) {
  const [odak, setOdak] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.etiket}>{etiket}</Text>
      <View
        style={[
          s.girdi,
          p.multiline && { minHeight: 96, alignItems: 'flex-start' },
          odak && { borderColor: r.forest },
        ]}
      >
        <TextInput
          accessibilityLabel={etiket}
          placeholderTextColor="#6F8180"
          {...p}
          onFocus={(e) => {
            setOdak(true);
            p.onFocus?.(e);
          }}
          onBlur={(e) => {
            setOdak(false);
            p.onBlur?.(e);
          }}
          style={[s.girdiYazi, p.multiline && { textAlignVertical: 'top', minHeight: 88 }]}
        />
        {ek ? <Text style={s.ek}>{ek}</Text> : null}
      </View>
      {ipucu ? <Text style={s.ipucu}>{ipucu}</Text> : null}
    </View>
  );
}

/** Seçenek düğmeleri (tek seçim). `kaydir`: tek satırda yana kayan şerit. */
export function Secim<T extends string>({
  secenekler,
  deger,
  sec,
  kaydir,
}: {
  secenekler: readonly (readonly [T, string])[];
  deger: T | null;
  sec: (v: T) => void;
  kaydir?: boolean;
}) {
  const ic = secenekler.map(([v, ad]) => {
    const secili = v === deger;
    return (
      <Pressable
        key={v}
        accessibilityRole="button"
        accessibilityState={{ selected: secili }}
        onPress={() => sec(v)}
        style={({ pressed }) => [
          s.secim,
          secili && { backgroundColor: r.forest },
          pressed && s.basili,
        ]}
      >
        <Text
          style={{
            color: secili ? r.onForest : r.forest,
            fontFamily: yazi.semibold,
            fontSize: 14,
          }}
        >
          {ad}
        </Text>
      </Pressable>
    );
  });
  return kaydir ? (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -16 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
    >
      {ic}
    </ScrollView>
  ) : (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{ic}</View>
  );
}

/** İşaret kutusu (onay). */
export function Onay({
  deger,
  sec,
  children,
}: {
  deger: boolean;
  sec: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: deger }}
      onPress={() => sec(!deger)}
      style={s.onay}
    >
      <View style={[s.kutu, deger && { backgroundColor: r.forest, borderColor: r.forest }]}>
        {deger ? <Ikon ad="tamam" boy={16} renk="#FFFFFF" kalinlik={3} /> : null}
      </View>
      <Text style={[s.yazi, { flex: 1 }]}>{children}</Text>
    </Pressable>
  );
}

export function Not({ children, ton = 'hata' }: { children: ReactNode; ton?: 'hata' | 'bilgi' }) {
  const hata = ton === 'hata';
  return (
    <View
      accessibilityRole={hata ? 'alert' : undefined}
      style={[s.not, { backgroundColor: hata ? r.brickSoft : r.amberSoft }]}
    >
      <Text
        style={{
          color: hata ? r.brick : r.amberText,
          fontFamily: yazi.semibold,
          fontSize: 14,
          lineHeight: 20,
        }}
      >
        {children}
      </Text>
    </View>
  );
}

/** Boş liste: simge, ne olduğu, ne yapılacağı. */
export function Bos({
  ikon,
  baslik,
  children,
  eylem,
}: {
  ikon: IkonAdi;
  baslik: string;
  children?: ReactNode;
  eylem?: { etiket: string; onPress: () => void };
}) {
  return (
    <View style={s.bos}>
      <View style={s.bosDaire}>
        <Ikon ad={ikon} boy={30} renk={r.forest} />
      </View>
      <Text style={[s.baslik, { textAlign: 'center' }]}>{baslik}</Text>
      {children ? <Text style={s.bosYazi}>{children}</Text> : null}
      {eylem ? (
        <View style={{ marginTop: 6 }}>
          <Dugme etiket={eylem.etiket} onPress={eylem.onPress} />
        </View>
      ) : null}
    </View>
  );
}

/** Yükleme hatası: metin ve yeniden dene. */
export function Hata({ metin, yenile }: { metin: string; yenile: () => unknown }) {
  return (
    <View style={{ gap: 10 }}>
      <Not>{metin}</Not>
      <Dugme etiket="Yeniden dene" tur="ikinci" onPress={() => void yenile()} />
    </View>
  );
}

/** Veri yükleme: yükleniyor / hata / veri; `yenile` ile yeniden çekilir. Geç gelen eski yanıt yenisini ezmez. */
export function useVeri<T>(yukle: () => Promise<T>, bag: unknown[] = []) {
  const [veri, setVeri] = useState<T | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const sira = useRef({ istek: 0, gelen: 0 });
  // Bağımlılıklar çağırandan gelir (`bag`).
  const cek = useCallback(yukle, bag);
  const yenile = useCallback(async () => {
    const no = ++sira.current.istek;
    const yeniMi = () => no > sira.current.gelen;
    setYukleniyor(true);
    try {
      const v = await cek();
      if (!yeniMi()) return;
      sira.current.gelen = no;
      setVeri(v);
      setHata(null);
    } catch (e) {
      if (yeniMi()) setHata((e as Error).message);
    } finally {
      if (no === sira.current.istek) setYukleniyor(false);
    }
  }, [cek]);
  useEffect(() => {
    void yenile();
  }, [yenile]);
  return { veri, hata, yukleniyor, yenile };
}

/** Sayfaya geri dönünce yeniler. İlk açılışta `useVeri` zaten çektiği için ikinci istek atılmaz. */
export function useOdak(yenile: () => unknown) {
  const son = useRef(yenile);
  const ilk = useRef(true);
  useEffect(() => {
    son.current = yenile;
  });
  useFocusEffect(
    useCallback(() => {
      if (ilk.current) ilk.current = false;
      else void son.current();
    }, []),
  );
}

/** Yüklenirken içeriğin yerini tutan gri kartlar. */
export function Yukleniyor({ kart = 3 }: { kart?: number }) {
  const [o] = useState(() => new Animated.Value(0.45));
  // Zayıf ağda ya da sunucu uyanırken gri kart uzun sürer; ne olduğu yazıyla söylenir.
  const [yavas, setYavas] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setYavas(true), 5_000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(o, { toValue: 1, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(o, {
          toValue: 0.45,
          duration: 700,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]),
    );
    a.start();
    return () => a.stop();
  }, [o]);
  return (
    <View accessibilityLabel="Yükleniyor" style={{ gap: 14 }}>
      {yavas ? <Not ton="bilgi">Bağlantı yavaş. Biraz bekleyin, sayfa gelecek.</Not> : null}
      {Array.from({ length: kart }, (_, i) => (
        <Animated.View key={i} style={[s.kart, { opacity: o }]}>
          <View style={[s.iskelet, { width: '45%' }]} />
          <View style={[s.iskelet, { width: '80%', height: 20 }]} />
          <View style={[s.iskelet, { width: '60%' }]} />
        </Animated.View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  sayfa: { flex: 1, backgroundColor: r.background },
  sayfaIc: { padding: 16, gap: 14 },
  alt: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
    backgroundColor: r.surface,
    ...elevation.raised,
  },
  basili: { opacity: 0.8, transform: [{ scale: 0.985 }] },
  kart: {
    backgroundColor: r.surface,
    borderRadius: radius.card,
    padding: 16,
    gap: 8,
    ...elevation.card,
  },
  baslikSatir: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    minHeight: 28,
  },
  baslik: { fontSize: fontSize.title, fontFamily: yazi.extrabold, color: r.ink },
  baslikEylem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: MIN_TOUCH_TARGET,
    marginVertical: -8,
    paddingLeft: 12,
  },
  yazi: { fontSize: fontSize.body, lineHeight: 21, color: r.ink, fontFamily: yazi.medium },
  rozet: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  dugme: {
    minHeight: MIN_TOUCH_TARGET + 4,
    borderRadius: radius.row,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  etiket: { fontSize: fontSize.small, color: r.ink, fontFamily: yazi.bold },
  ipucu: { fontSize: fontSize.small, color: r.textMuted, fontFamily: yazi.medium, lineHeight: 18 },
  girdi: {
    minHeight: MIN_TOUCH_TARGET + 4,
    borderWidth: 1.5,
    borderColor: 'transparent',
    borderRadius: radius.row,
    backgroundColor: '#F0F4F4',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  girdiYazi: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    paddingVertical: 10,
    fontSize: fontSize.body,
    fontFamily: yazi.semibold,
    color: r.ink,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', minWidth: 0 } as object) : {}),
  },
  ek: { fontFamily: yazi.bold, color: r.textMuted, fontSize: 14, marginLeft: 6 },
  secim: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: '#E9F3F2',
    justifyContent: 'center',
  },
  onay: { flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: MIN_TOUCH_TARGET },
  kutu: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: r.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  not: { borderRadius: radius.row, padding: 12 },
  bos: { alignItems: 'center', paddingVertical: 22, paddingHorizontal: 12, gap: 8 },
  bosDaire: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: r.pistachio,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bosYazi: {
    textAlign: 'center',
    color: r.textMuted,
    fontFamily: yazi.medium,
    fontSize: 14,
    lineHeight: 20,
    maxWidth: 320,
  },
  iskelet: { height: 14, borderRadius: 7, backgroundColor: '#E4EAEA' },
});
