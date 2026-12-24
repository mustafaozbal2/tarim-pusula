import { createPublicKey, verify, type JsonWebKey } from 'node:crypto';

/**
 * Google kimlik jetonu (RS256 JWT) doğrulaması. Google'ın istediği denetimler: imza (yayımlanan açık
 * anahtar), `aud` bizim istemci kimliğimiz, `iss` Google, süre dolmamış.
 * https://developers.google.com/identity/gsi/web/guides/verify-google-id-token
 */
export interface GoogleKimlik {
  sub: string;
  ad: string | null;
}
type Anahtar = JsonWebKey & { kid?: string };

const ANAHTAR_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const parca = (s: string) =>
  JSON.parse(Buffer.from(s, 'base64url').toString('utf8')) as Record<string, unknown>;

export class GoogleDogrulayici {
  private anahtarlar: Anahtar[] = [];
  private alindi = 0;

  constructor(
    private readonly clientId: string,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly simdi: () => number = Date.now,
  ) {}

  /** Google anahtarı günlük değiştirir: bilinmeyen `kid` gelince yenilenir, dakikada en çok bir kez. */
  private async anahtar(kid: string): Promise<Anahtar | undefined> {
    const bul = () => this.anahtarlar.find((k) => k.kid === kid);
    const yas = this.simdi() - this.alindi;
    if ((!bul() && yas > 60_000) || yas > 6 * 3_600_000) {
      const r = await this.fetchImpl(ANAHTAR_URL, { signal: AbortSignal.timeout(10_000) });
      if (!r.ok) throw new Error(`Google anahtarları alınamadı: ${r.status}`);
      this.anahtarlar = ((await r.json()) as { keys: Anahtar[] }).keys;
      this.alindi = this.simdi();
    }
    return bul();
  }

  /** Geçersiz jetonda null; Google'a ulaşılamazsa hata. */
  async dogrula(jeton: string): Promise<GoogleKimlik | null> {
    const [b, g, i, fazla] = jeton.split('.');
    if (!b || !g || !i || fazla !== undefined) return null;
    let baslik: Record<string, unknown>;
    let govde: Record<string, unknown>;
    try {
      baslik = parca(b);
      govde = parca(g);
    } catch {
      return null;
    }
    if (baslik['alg'] !== 'RS256' || typeof baslik['kid'] !== 'string') return null;
    const jwk = await this.anahtar(baslik['kid']);
    if (!jwk) return null;
    const imza = verify(
      'RSA-SHA256',
      Buffer.from(`${b}.${g}`),
      createPublicKey({ key: jwk, format: 'jwk' }),
      Buffer.from(i, 'base64url'),
    );
    const { iss, aud, exp, sub, name } = govde;
    if (
      !imza ||
      aud !== this.clientId ||
      (iss !== 'https://accounts.google.com' && iss !== 'accounts.google.com') ||
      typeof exp !== 'number' ||
      exp * 1000 <= this.simdi() ||
      typeof sub !== 'string' ||
      !sub
    )
      return null;
    return { sub, ad: typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : null };
  }
}
