import { base32Decode, hotp, totpStep } from './auth/totp';

type Call = (
  method: string,
  path: string,
  token?: string,
  body?: unknown,
) => Promise<{ status: number; body: any }>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Testlerde yönetici oturumunun ikinci adımını (TOTP) kurar ve geçer: yönetici uçları MFA ister. */
export async function mfaGec(call: Call, token: string, now = new Date()): Promise<void> {
  const e = await call('POST', '/panel/mfa/enroll', token);
  const v = await call('POST', '/panel/mfa/verify', token, {
    code: hotp(base32Decode(e.body.secret), totpStep(now)),
  });
  if (v.status >= 300) throw new Error(`MFA geçilemedi: ${v.status}`);
}
