import { colors, fontFamily, fontSize, MIN_TOUCH_TARGET, radius } from '@tarim/ui';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from './Metin';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from './api';
import { katla } from './bicim';
import { Ikon } from './Ikon';
import { useVeri } from './ui';

export interface Secenek {
  id: string;
  ad: string;
}

/**
 * Aramalı liste seçici (il, ilçe, ürün). Elle yazım hatası eşleşmeyi bozmasın diye değer yalnız listeden gelir.
 * `bosEtiket` verilirse listenin başında "hepsi" seçeneği olur (değer null).
 */
export function ListeSec({
  etiket,
  yerTutucu,
  deger,
  secenekler,
  sec,
  bosEtiket,
  devreDisi,
}: {
  etiket: string;
  yerTutucu: string;
  /** Seçili öğenin adı. */
  deger: string | null;
  secenekler: Secenek[] | null;
  sec: (v: Secenek | null) => void;
  bosEtiket?: string;
  devreDisi?: boolean;
}) {
  const [acik, setAcik] = useState(false);
  const [ara, setAra] = useState('');
  const { top, bottom } = useSafeAreaInsets();
  const liste = useMemo(() => {
    const k = katla(ara);
    const l = (secenekler ?? []).filter((x) => !k || katla(x.ad).includes(k));
    // Yazılanla başlayanlar önce.
    return k
      ? l.sort((a, b) => Number(katla(b.ad).startsWith(k)) - Number(katla(a.ad).startsWith(k)))
      : l;
  }, [ara, secenekler]);
  const kapat = () => {
    setAcik(false);
    setAra('');
  };
  const satirlar: (Secenek | null)[] = bosEtiket && !ara ? [null, ...liste] : liste;
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.etiket}>{etiket}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${etiket}: ${deger ?? yerTutucu}`}
        disabled={devreDisi}
        onPress={() => setAcik(true)}
        style={[s.kutu, devreDisi && { opacity: 0.5 }]}
      >
        <Text style={[s.deger, !deger && { color: '#6F8180' }]} numberOfLines={1}>
          {deger ?? yerTutucu}
        </Text>
        <View style={{ transform: [{ rotate: '90deg' }] }}>
          <Ikon ad="sag" boy={16} renk={colors.textMuted} />
        </View>
      </Pressable>
      <Modal visible={acik} animationType="slide" onRequestClose={kapat}>
        <View style={[s.modal, { paddingTop: top + 8 }]}>
          <View style={s.ust}>
            <Text style={s.baslik}>{etiket}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kapat"
              onPress={kapat}
              style={s.kapat}
            >
              <Ikon ad="kapat" renk={colors.ink} />
            </Pressable>
          </View>
          <View style={[s.kutu, { marginHorizontal: 16, marginBottom: 8 }]}>
            <Ikon ad="ara" boy={18} renk={colors.textMuted} />
            <TextInput
              autoFocus
              value={ara}
              onChangeText={setAra}
              accessibilityLabel={`${etiket} ara`}
              placeholder="Yazarak ara"
              placeholderTextColor="#6F8180"
              style={[s.deger, { minHeight: MIN_TOUCH_TARGET }]}
            />
          </View>
          <FlatList
            data={satirlar}
            keyExtractor={(x) => x?.id ?? ''}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: bottom + 24 }}
            initialNumToRender={20}
            ListEmptyComponent={
              <Text style={s.yok}>{secenekler ? 'Bulunamadı' : 'Liste yükleniyor'}</Text>
            }
            renderItem={({ item }) => {
              const secili = item ? item.ad === deger : !deger;
              return (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    sec(item);
                    kapat();
                  }}
                  style={({ pressed }) => [
                    s.satir,
                    pressed && { backgroundColor: colors.pistachio },
                  ]}
                >
                  <Text
                    style={[
                      s.deger,
                      secili && { color: colors.forest, fontFamily: fontFamily.bold },
                    ]}
                  >
                    {item?.ad ?? bosEtiket}
                  </Text>
                  {secili ? <Ikon ad="tamam" boy={18} renk={colors.forest} /> : null}
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

const adlar = (l: string[]) =>
  [...l].sort((a, b) => a.localeCompare(b, 'tr')).map((ad) => ({ id: ad, ad }));

/** İl ve ilçe seçici. `hepsi`: süzgeçte "Tüm iller / Tüm ilçeler" seçeneği. */
export function YerSec({
  il,
  ilce,
  degisti,
  hepsi,
}: {
  il: string;
  ilce: string;
  degisti: (il: string, ilce: string) => void;
  hepsi?: boolean;
}) {
  const iller = useVeri(() => api.iller().then(adlar));
  const ilceler = useVeri(async () => (il ? adlar(await api.ilceler(il)) : []), [il]);
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ flex: 1 }}>
        <ListeSec
          etiket="İl"
          yerTutucu={hepsi ? 'Tüm iller' : 'İl seçin'}
          bosEtiket={hepsi ? 'Tüm iller' : undefined}
          deger={il || null}
          secenekler={iller.veri}
          sec={(v) => degisti(v?.ad ?? '', '')}
        />
      </View>
      <View style={{ flex: 1 }}>
        <ListeSec
          etiket="İlçe"
          yerTutucu={hepsi ? 'Tüm ilçeler' : 'İlçe seçin'}
          bosEtiket={hepsi ? 'Tüm ilçeler' : undefined}
          devreDisi={!il}
          deger={ilce || null}
          secenekler={ilceler.veri}
          sec={(v) => degisti(il, v?.ad ?? '')}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  etiket: { fontSize: fontSize.small, color: colors.ink, fontFamily: fontFamily.bold },
  kutu: {
    minHeight: MIN_TOUCH_TARGET + 4,
    borderRadius: radius.row,
    backgroundColor: '#F0F4F4',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deger: { flex: 1, fontFamily: fontFamily.semibold, fontSize: fontSize.body, color: colors.ink },
  modal: { flex: 1, backgroundColor: colors.surface },
  ust: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 16,
    paddingRight: 6,
  },
  baslik: { fontFamily: fontFamily.extrabold, fontSize: 20, color: colors.ink },
  kapat: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  satir: {
    minHeight: 50,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  yok: {
    padding: 24,
    textAlign: 'center',
    fontFamily: fontFamily.medium,
    color: colors.textMuted,
  },
});
