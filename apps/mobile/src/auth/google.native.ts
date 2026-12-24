import {
  GoogleSignin,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { tr } from '../i18n/tr';

/** Google Cloud "web" istemci kimliği (gizli değildir); sunucudaki GOOGLE_CLIENT_ID ile aynı olmalı. */
const ISTEMCI = process.env['EXPO_PUBLIC_GOOGLE_CLIENT_ID'];

/** İstemci kimliği derlemeye girmediyse düğme hiç görünmez. */
export const GOOGLE_ACIK: boolean = !!ISTEMCI;

export async function googleJetonu(): Promise<string | null> {
  GoogleSignin.configure({ webClientId: ISTEMCI });
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Önceki seçim hatırlanmasın: ortak telefonda her seferinde hesap sorulur.
    await GoogleSignin.signOut();
    const r = await GoogleSignin.signIn();
    if (r.type !== 'success') return null;
    if (!r.data.idToken) throw new Error(tr.auth.googleHata);
    return r.data.idToken;
  } catch (e) {
    if (isErrorWithCode(e)) {
      if (e.code === statusCodes.SIGN_IN_CANCELLED || e.code === statusCodes.IN_PROGRESS)
        return null;
      throw new Error(tr.auth.googleHata, { cause: e });
    }
    throw e;
  }
}
