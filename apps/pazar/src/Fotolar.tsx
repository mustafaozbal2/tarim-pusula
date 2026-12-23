import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Text } from './Metin';
import { sigdir } from './foto';
import { Ikon } from './Ikon';
import { Not, r, yazi } from './ui';

export interface SecilenFoto {
  uri: string;
  veri: string;
  mime: string;
}

/** Galeriden bir fotoğraf seçtirir ve sunucu sınırına (600 KB) sığdırır. Vazgeçilirse null. */
async function fotoAl(): Promise<SecilenFoto | null> {
  let uri: string | null = null;
  const x = await sigdir(async (kalite) => {
    const s = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: kalite,
      base64: true,
    });
    if (s.canceled || !s.assets[0]?.base64) return null;
    uri = s.assets[0].uri;
    return s.assets[0].base64;
  });
  if (x === 'buyuk') throw new Error('Fotoğraf çok büyük; daha küçük bir fotoğraf seçin');
  return x && uri ? { uri, veri: x.veri, mime: x.mime } : null;
}

/** Üç fotoğraf yeri: boş yere dokununca eklenir, doluda çarpı siler. İlki kapaktır. */
export function FotoYerleri({
  dolu,
  ekle,
  sil,
  mesgul,
}: {
  /** Her yer için çizilecek içerik; null ise boş. */
  dolu: (React.ReactNode | null)[];
  ekle: (sira: number, f: SecilenFoto) => Promise<void> | void;
  sil: (sira: number) => Promise<void> | void;
  mesgul?: boolean;
}) {
  const [hata, setHata] = useState<string | null>(null);
  const [calisiyor, setCalisiyor] = useState(false);
  const yap = async (fn: () => Promise<void>) => {
    setHata(null);
    setCalisiyor(true);
    try {
      await fn();
    } catch (e) {
      setHata((e as Error).message || 'Fotoğraf seçilemedi. Galeri iznini kontrol edin.');
    } finally {
      setCalisiyor(false);
    }
  };
  const kapali = mesgul || calisiyor;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {[0, 1, 2].map((sira) =>
          dolu[sira] ? (
            <View key={sira} style={s.yer}>
              {dolu[sira]}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${sira + 1}. fotoğrafı sil`}
                disabled={kapali}
                onPress={() => void yap(async () => sil(sira))}
                hitSlop={8}
                style={s.sil}
              >
                <Ikon ad="kapat" boy={16} renk="#FFFFFF" kalinlik={2.6} />
              </Pressable>
              {sira === 0 ? <Text style={s.kapak}>Kapak</Text> : null}
            </View>
          ) : (
            <Pressable
              key={sira}
              accessibilityRole="button"
              accessibilityLabel={`${sira + 1}. fotoğrafı ekle`}
              disabled={kapali}
              onPress={() =>
                void yap(async () => {
                  const f = await fotoAl();
                  if (f) await ekle(sira, f);
                })
              }
              style={[s.yer, s.bos, kapali && { opacity: 0.5 }]}
            >
              <Ikon ad="kamera" boy={26} renk={r.forest} />
              <Text style={s.ekle}>{sira === 0 ? 'Kapak' : 'Ekle'}</Text>
            </Pressable>
          ),
        )}
      </View>
      {hata ? <Not>{hata}</Not> : null}
    </View>
  );
}

export const SecilenResim = ({ f, sira }: { f: SecilenFoto; sira: number }) => (
  <Image
    source={{ uri: f.uri }}
    style={{ width: '100%', height: '100%' }}
    accessibilityLabel={`Seçilen fotoğraf ${sira + 1}`}
  />
);

const s = StyleSheet.create({
  yer: { flex: 1, height: 100, borderRadius: 16, overflow: 'hidden', backgroundColor: '#F0F4F4' },
  bos: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#9FC4C1',
  },
  ekle: { fontFamily: yazi.bold, fontSize: 12, color: r.forest },
  sil: {
    position: 'absolute',
    right: 6,
    top: 6,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(18,48,47,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kapak: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: 'rgba(18,48,47,0.75)',
    color: '#FFFFFF',
    fontFamily: yazi.bold,
    fontSize: 11,
  },
});
