/** Web'de Google düğmesi yoktur (yerel Android kitaplığı; bkz. google.native.ts). */
export const GOOGLE_ACIK: boolean = false;
/** Google hesap seçicisini açar; kimlik jetonunu verir. Kullanıcı vazgeçerse null. */
export async function googleJetonu(): Promise<string | null> {
  return null;
}
