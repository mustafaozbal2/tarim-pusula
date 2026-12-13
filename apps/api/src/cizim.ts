import { Controller, Get, Inject, NotFoundException, Param, Res } from '@nestjs/common';
import { Public } from './auth/access';
import { DataService } from './data.service';

/**
 * Çizim motoru: kendi görseli olmayan her duyuruya içeriğine özgü bir resim çizer (Cloudflare Workers AI,
 * ücretsiz günlük kota) ve veritabanında saklar; her duyuru yalnız BİR kez çizilir. CLOUDFLARE_ACCOUNT_ID /
 * CLOUDFLARE_API_TOKEN yoksa ya da çizim olmazsa 404: uygulama hazır fotoğrafa düşer.
 * Model ve üslup scripts/ciz.py ile aynıdır.
 */
const CEVIRMEN = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const RESSAM = '@cf/black-forest-labs/flux-1-schnell';
const TARIF =
  'You turn a Turkish farming headline into ONE short English description of a picture that shows exactly that topic. ' +
  'Name the concrete crop, animal, tool or activity. Answer with the description only, max 35 words, no text or letters in the picture.';
const USLUP =
  '. Detailed flat vector illustration, warm natural colors, Anatolian farm, single clear subject in the center, no text, no letters, no watermark';

export async function cloudflareCiz(
  baslik: string,
  env: NodeJS.ProcessEnv = process.env,
  al: typeof fetch = fetch,
): Promise<Buffer | null> {
  const hesap = env['CLOUDFLARE_ACCOUNT_ID']?.trim();
  const jeton = env['CLOUDFLARE_API_TOKEN']?.trim();
  if (!hesap || !jeton) return null;
  const cagir = async (model: string, govde: unknown) => {
    const r = await al(`https://api.cloudflare.com/client/v4/accounts/${hesap}/ai/run/${model}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${jeton}`, 'content-type': 'application/json' },
      body: JSON.stringify(govde),
      signal: AbortSignal.timeout(60_000),
    });
    if (!r.ok) throw new Error(`cizim ${r.status}`);
    return ((await r.json()) as { result: Record<string, string> }).result;
  };
  const tarif = await cagir(CEVIRMEN, {
    messages: [
      { role: 'system', content: TARIF },
      { role: 'user', content: baslik },
    ],
    max_tokens: 80,
  });
  const resim = await cagir(RESSAM, { prompt: tarif['response']!.trim() + USLUP, steps: 4 });
  return Buffer.from(resim['image']!, 'base64');
}

interface Yanit {
  setHeader(ad: string, deger: string): void;
  end(veri: Buffer): void;
}

@Controller('cizim')
export class CizimController {
  /** Aynı resim iki kez çizilmesin; başarısız deneme 1 saat yinelenmez (kota korunur). */
  private readonly bekleyen = new Map<string, Promise<Buffer | null>>();
  private readonly hata = new Map<string, number>();

  constructor(@Inject(DataService) private readonly data: DataService) {}

  /** Herkese açık (resim etiketi kimlik başlığı taşımaz); yalnız kayıtlı duyuruların başlığı çizilir. */
  @Get('duyuru/:dosya')
  @Public()
  async duyuru(@Param('dosya') dosya: string, @Res() res: Yanit): Promise<void> {
    const id = /^([0-9a-f-]{36})\.jpg$/.exec(dosya)?.[1];
    const jpg = id ? await this.bul(id) : null;
    if (!jpg) throw new NotFoundException('Resim yok');
    res.setHeader('content-type', 'image/jpeg');
    res.setHeader('cache-control', 'public, max-age=604800');
    res.end(jpg);
  }

  private async bul(id: string): Promise<Buffer | null> {
    const anahtar = `duyuru:${id}`;
    const [kayit] = await this.data.system((q) =>
      q.query<{ jpg: Uint8Array }>('SELECT jpg FROM cizimler WHERE anahtar = $1', [anahtar]),
    );
    if (kayit) return Buffer.from(kayit.jpg);
    if (Date.now() - (this.hata.get(anahtar) ?? 0) < 3_600_000) return null;
    let is = this.bekleyen.get(anahtar);
    if (!is) {
      is = this.ciz(anahtar, id).finally(() => this.bekleyen.delete(anahtar));
      this.bekleyen.set(anahtar, is);
    }
    return is;
  }

  private async ciz(anahtar: string, id: string): Promise<Buffer | null> {
    const [a] = await this.data.system((q) =>
      q.query<{ title: string }>('SELECT title FROM announcements WHERE id = $1', [id]),
    );
    if (!a) return null;
    const jpg = await cloudflareCiz(a.title).catch(() => null);
    if (!jpg) {
      this.hata.set(anahtar, Date.now());
      return null;
    }
    await this.data.system((q) =>
      q.query('INSERT INTO cizimler(anahtar, jpg) VALUES ($1, $2) ON CONFLICT DO NOTHING', [
        anahtar,
        jpg,
      ]),
    );
    return jpg;
  }
}
