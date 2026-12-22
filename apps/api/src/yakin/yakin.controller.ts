import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import { Me, parse } from '../auth/access';
import { DataService } from '../data.service';
import type { Principal, Queryable } from '../db/db';
import { MARKET_FETCH } from '../market/collector';
import { CLOCK } from '../weather/tokens';
import { FIYAT_KAYNAKLARI, YakitFiyatlari, fiyatBul, type FiyatMarkasi } from './fiyat';
import { YakinYerler, enYakin } from './yerler';

export const YAKIN_YERLER = Symbol('YAKIN_YERLER');

const ISTASYON_KM = 40;
const ISTASYON_EN_COK = 60;
const BAYI_KM = 150;
const BAYI_EN_COK = 30;
/** Bundan eski kart bildirimi sayılmaz: istasyonun anlaşması değişmiş olabilir. */
const KART_GUN = 365;

/** Konum ~100 metreye yuvarlanır ve saklanmaz (KVKK veri minimizasyonu). */
const derece = (min: number, max: number) =>
  z.coerce
    .number()
    .min(min)
    .max(max)
    .transform((n) => Math.round(n * 1000) / 1000);
const konumSema = z.object({ lat: derece(35, 43), lon: derece(25, 46) });
const bayiSema = konumSema.extend({ satis: z.enum(['ilac', 'gubre', 'tohum']).optional() });
const kartSema = z.object({ gecti: z.boolean() });

const fiyatliMi = (m: string | null): m is FiyatMarkasi => m !== null && m in FIYAT_KAYNAKLARI;

/**
 * "Mazot ve benzin" ile "İlaç ve gübre" (hocalar onayladı, 22.12.2026; KARARLAR G51). Bulunulan konuma en yakın
 * istasyonlar, dağıtım şirketinin o ilçe için yayınladığı fiyat, çiftçilerin kart bildirimi; en yakın tarım bayileri.
 */
@Controller('yakin')
export class YakinController {
  private readonly fiyatlar: YakitFiyatlari;
  private readonly istasyonIdleri: Set<string>;

  constructor(
    @Inject(DataService) private readonly data: DataService,
    @Inject(CLOCK) now: () => Date,
    @Inject(MARKET_FETCH) fetchFn: typeof fetch,
    @Inject(YAKIN_YERLER) private readonly yerler: YakinYerler,
  ) {
    this.fiyatlar = new YakitFiyatlari(fetchFn, now);
    this.istasyonIdleri = new Set(yerler.istasyonlar.map((i) => i.id));
  }

  private async kartlar(q: Queryable, me: Principal, idler: string[]) {
    const rows = await q.query<{
      id: string;
      gecti: number;
      gecmedi: number;
      benim: boolean | null;
    }>(
      `SELECT istasyon_id AS id, count(*) FILTER (WHERE gecti)::int AS gecti,
              count(*) FILTER (WHERE NOT gecti)::int AS gecmedi,
              bool_or(gecti) FILTER (WHERE user_id = $2) AS benim
         FROM yakit_kart_bildirimleri
        WHERE istasyon_id = ANY($1::text[]) AND updated_at > now() - make_interval(days => ${KART_GUN})
        GROUP BY istasyon_id`,
      [idler, me.userId],
    );
    return new Map(rows.map(({ id, ...k }) => [id, k]));
  }

  @Get('akaryakit')
  async akaryakit(@Me() me: Principal, @Query() query: unknown) {
    const { lat, lon } = parse(konumSema, query);
    const yakin = enYakin(this.yerler.istasyonlar, lat, lon, ISTASYON_KM, ISTASYON_EN_COK);

    const istenen = new Map<string, { marka: FiyatMarkasi; il: string }>();
    for (const i of yakin)
      if (fiyatliMi(i.marka)) istenen.set(`${i.marka}|${i.il}`, { marka: i.marka, il: i.il });
    const [kart, sonuc] = await Promise.all([
      this.data.system((q) =>
        this.kartlar(
          q,
          me,
          yakin.map((i) => i.id),
        ),
      ),
      Promise.all(
        [...istenen].map(async ([k, v]) => [k, await this.fiyatlar.al(v.marka, v.il)] as const),
      ),
    ]);
    const fiyat = new Map(sonuc);

    return {
      istasyonlar: yakin.map((i) => {
        const f = fiyat.get(`${i.marka}|${i.il}`);
        const b = f ? fiyatBul(f.satirlar, i.il, i.ilce) : null;
        return {
          ...i,
          fiyat: b ? { ...b, alindi: f!.alindi.toISOString() } : null,
          kart: kart.get(i.id) ?? { gecti: 0, gecmedi: 0, benim: null },
        };
      }),
      fiyatKaynaklari: [...new Set([...istenen.values()].map((v) => v.marka))].map((m) => ({
        marka: m,
        ...FIYAT_KAYNAKLARI[m],
        ulasildi: [...istenen].some(([k, v]) => v.marka === m && fiyat.get(k)),
      })),
      kunye: this.yerler.kunye,
    };
  }

  private istasyonVar(id: string) {
    if (!this.istasyonIdleri.has(id)) throw new NotFoundException('İstasyon bulunamadı');
  }

  @Put('akaryakit/:id/kart')
  async kartBildir(@Me() me: Principal, @Param('id') id: string, @Body() body: unknown) {
    this.istasyonVar(id);
    const { gecti } = parse(kartSema, body);
    return this.data.system(async (q) => {
      await q.query(
        `INSERT INTO yakit_kart_bildirimleri(user_id, istasyon_id, gecti) VALUES ($1, $2, $3)
         ON CONFLICT (user_id, istasyon_id) DO UPDATE SET gecti = EXCLUDED.gecti, updated_at = now()`,
        [me.userId, id, gecti],
      );
      return (await this.kartlar(q, me, [id])).get(id)!;
    });
  }

  @Delete('akaryakit/:id/kart')
  @HttpCode(204)
  async kartGeriAl(@Me() me: Principal, @Param('id') id: string) {
    this.istasyonVar(id);
    await this.data.system((q) =>
      q.query('DELETE FROM yakit_kart_bildirimleri WHERE user_id = $1 AND istasyon_id = $2', [
        me.userId,
        id,
      ]),
    );
  }

  /** En yakın tarım bayileri. Ne sattığı bilinmeyenler süzgeçte de listelenir (arayıp sorulur). */
  @Get('bayi')
  bayi(@Query() query: unknown) {
    const { lat, lon, satis } = parse(bayiSema, query);
    const uygun = satis
      ? this.yerler.bayiler.filter((b) => b.satis.length === 0 || b.satis.includes(satis))
      : this.yerler.bayiler;
    return {
      bayiler: enYakin(uygun, lat, lon, BAYI_KM, BAYI_EN_COK),
      kunye: this.yerler.kunye,
    };
  }
}
