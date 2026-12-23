import { colors, fontFamily, radius } from '@tarim/ui';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from './Metin';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apkDurumu } from './guncelleme';

const SITE = process.env['EXPO_PUBLIC_SITE_URL'] ?? 'https://tarimpusula.onrender.com';
/** Uygulama öne geldikçe en sık bu aralıkla bakılır. */
const ARALIK_MS = 60_000;

type Durum =
  | { k: 'yok' }
  | { k: 'ota' }
  | { k: 'apk'; son: string; adres: string; zorunlu: boolean }
  | { k: 'iniyor'; oran: number; zorunlu: boolean };

/* eslint-disable @typescript-eslint/no-require-imports -- yerel modüller web'de yok; yalnız telefonda yüklenir */
const updates = () => require('expo-updates') as typeof import('expo-updates');

/** APK'yı uygulama içinde indirir ve Android kurucusunu açar. Olmazsa tarayıcıda açılır (eski yol). */
async function apkKur(adres: string, ilerleme: (oran: number) => void): Promise<void> {
  try {
    const FS = require('expo-file-system/legacy') as typeof import('expo-file-system/legacy');
    const IL = require('expo-intent-launcher') as typeof import('expo-intent-launcher');
    const hedef = `${FS.cacheDirectory}pusula-pazar-guncelleme.apk`;
    await FS.deleteAsync(hedef, { idempotent: true });
    const d = FS.createDownloadResumable(adres, hedef, {}, (p) => {
      if (p.totalBytesExpectedToWrite > 0)
        ilerleme(p.totalBytesWritten / p.totalBytesExpectedToWrite);
    });
    const r = await d.downloadAsync();
    if (!r || r.status !== 200) throw new Error('indirilemedi');
    await IL.startActivityAsync('android.intent.action.VIEW', {
      data: await FS.getContentUriAsync(r.uri),
      type: 'application/vnd.android.package-archive',
      flags: 1 | 268435456, // FLAG_GRANT_READ_URI_PERMISSION | FLAG_ACTIVITY_NEW_TASK
    });
  } catch {
    await Linking.openURL(adres);
  }
}
/* eslint-enable @typescript-eslint/no-require-imports */

/**
 * Yeni sürüm varsa üstte "Güncelle" şeridi: tek dokunuşla OTA ise yeniden açar, APK ise indirip kurucuyu
 * açar. Açılışta ve uygulama her öne geldiğinde bakar; kimseyi bekletmez.
 */
export function GuncellemeSeridi() {
  const [d, setD] = useState<Durum>({ k: 'yok' });
  const son = useRef(0);
  const top = useSafeAreaInsets().top;
  const telefon = Platform.OS === 'android' && !__DEV__;

  useEffect(() => {
    if (!telefon) return;
    const bak = async () => {
      if (Date.now() - son.current < ARALIK_MS) return;
      son.current = Date.now();
      // 1) Yeni APK (yerel kod değişti) önceliklidir.
      try {
        const yuklu = updates().runtimeVersion ?? '0.0.0';
        const r = await fetch(`${SITE}/pazar-surum.json`, { cache: 'no-store' });
        const a = apkDurumu(yuklu, r.ok ? await r.json() : null);
        if (a.tur === 'var') return setD((x) => (x.k === 'iniyor' ? x : { k: 'apk', ...a }));
      } catch {
        // Ağ yok: sonra yine bakılır.
      }
      // 2) OTA: arka planda indir, hazırsa şerit.
      try {
        const U = updates();
        if (!U.isEnabled) return;
        if (!(await U.checkForUpdateAsync()).isAvailable) return;
        if ((await U.fetchUpdateAsync()).isNew) setD((x) => (x.k === 'yok' ? { k: 'ota' } : x));
      } catch {
        // Ağ yok.
      }
    };
    void bak();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void bak());
    return () => sub.remove();
  }, [telefon]);

  if (d.k === 'yok') return null;
  const zorunlu = (d.k === 'apk' || d.k === 'iniyor') && d.zorunlu;
  const guncelle = () => {
    if (d.k === 'ota') return void updates().reloadAsync();
    if (d.k !== 'apk') return;
    const z = d.zorunlu;
    setD({ k: 'iniyor', oran: 0, zorunlu: z });
    void apkKur(d.adres, (oran) => setD({ k: 'iniyor', oran, zorunlu: z })).then(() =>
      setD({ ...d }),
    );
  };

  return (
    <View
      style={[zorunlu ? s.ortu : s.serit, !zorunlu && { top: top + 8 }]}
      accessibilityLiveRegion="polite"
    >
      <Text style={s.yazi}>
        {d.k === 'iniyor'
          ? `Yeni sürüm iniyor %${Math.round(d.oran * 100)}`
          : d.k === 'apk'
            ? `Yeni sürüm hazır (${d.son})`
            : 'Yeni sürüm hazır'}
      </Text>
      {d.k === 'iniyor' ? (
        <ActivityIndicator color={colors.onForest} />
      ) : (
        <>
          {!zorunlu ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setD({ k: 'yok' })}
              style={s.sonra}
            >
              <Text style={s.sonraYazi}>Sonra</Text>
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" onPress={guncelle} style={s.dugme}>
            <Text style={s.dugmeYazi}>Güncelle</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  serit: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 1000,
    elevation: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingLeft: 14,
    paddingRight: 8,
    borderRadius: radius.row,
    backgroundColor: colors.forest,
  },
  ortu: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    elevation: 1000,
    backgroundColor: colors.forest,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 28,
  },
  yazi: {
    flexShrink: 1,
    flexGrow: 1,
    fontFamily: fontFamily.bold,
    fontSize: 15,
    color: colors.onForest,
  },
  sonra: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' },
  sonraYazi: { fontFamily: fontFamily.semibold, fontSize: 14, color: '#CFE7E5' },
  dugme: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: colors.wheat,
    justifyContent: 'center',
  },
  dugmeYazi: { fontFamily: fontFamily.extrabold, fontSize: 15, color: '#2A1E00' },
});
