import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { elevation, fontFamily } from '@tarim/ui';
import { ApiError } from '../api/client';
import { GOOGLE_ACIK, googleJetonu } from '../auth/google';
import { tr } from '../i18n/tr';
import { api, setSessionKind, setToken } from '../session';

/** Yeni kullanıcı KVKK onayına gidince hesabı ikinci kez seçmesin diye bir kez kullanılır. */
let bekleyenJeton: string | null = null;

export async function googleIleGir(onay?: { kvkk: true; davetKodu?: string }): Promise<boolean> {
  const idToken = (onay && bekleyenJeton) || (await googleJetonu());
  bekleyenJeton = null;
  if (!idToken) return true;
  try {
    const r = await api.google({ idToken, ...onay });
    await setSessionKind('ciftci');
    await setToken(r.token);
    return true;
  } catch (e) {
    // 404: bu Google hesabı ilk kez geliyor, önce KVKK onayı gerekir.
    if (onay || !(e instanceof ApiError) || e.status !== 404) throw e;
    bekleyenJeton = idToken;
    return false;
  }
}

/** Google'ın marka kuralına uygun düğme: beyaz zemin, dört renkli G. Google kapalıysa görünmez. */
export function GoogleDugme({
  run,
  busy,
  onPress,
  testID,
}: {
  run: (fn: () => Promise<void>) => Promise<void>;
  busy: boolean;
  /** Verilmezse giriş yapar; hesap yeniyse KVKK onayına götürür. */
  onPress?: () => void;
  testID: string;
}) {
  const router = useRouter();
  if (!GOOGLE_ACIK) return null;
  const gir = () =>
    void run(async () => {
      if (!(await googleIleGir())) router.push('/giris/kayit?google=1');
    });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr.auth.google}
      accessibilityState={{ busy }}
      testID={testID}
      onPress={busy ? undefined : (onPress ?? gir)}
      style={({ pressed }) => [styles.btn, pressed && { opacity: 0.85 }, busy && { opacity: 0.6 }]}
    >
      <Svg width={22} height={22} viewBox="0 0 48 48">
        <Path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <Path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <Path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <Path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </Svg>
      <Text style={styles.label}>{tr.auth.google}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 54,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#747775',
    ...elevation.card,
  },
  label: { fontFamily: fontFamily.bold, fontSize: 17, color: '#1F1F1F' },
});
