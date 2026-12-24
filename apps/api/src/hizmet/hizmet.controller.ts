import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Inject,
  NotFoundException,
  Optional,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { haversineKm } from '@tarim/agro-core';
import { HIZMET_ISLERI, hizmetKartiSema, hizmetPuanSema, type HizmetIsi } from '@tarim/schemas';
import { z } from 'zod';
import { Me, parse } from '../auth/access';
import { PLACES } from '../controllers.g2';
import { DataService } from '../data.service';
import { engelSql } from '../engel/engel.controller';
import type { Principal, Queryable } from '../db/db';
import type { Places } from '../places';
import { trToday } from '../controllers.g4';
import { CLOCK } from '../weather/tokens';

/** Yakındakiler listesinde en çok bu kadar kişi gösterilir. */
export const YAKIN_EN_COK = 10;
/** Bir kişi günde en çok bu kadar iletişim kaydı açabilir (toplu numara toplama olmasın). */
export const ILETISIM_GUNLUK = 30;

interface KartSatiri {
  userId: string;
  ad: string;
  telefon: string;
  isler: string[];
  ekipman: Record<string, unknown>;
  aciklama: string | null;
  lat: number;
  lon: number;
  il: string | null;
  ilce: string | null;
  koy: string | null;
  yaricapKm: number;
  aktif: boolean;
  updatedAt: string;
  goruntulenme: number;
}

const KART_SUTUN = `user_id AS "userId", ad, telefon, isler, ekipman, aciklama, lat, lon, il, ilce, koy,
  yaricap_km AS "yaricapKm", aktif, updated_at AS "updatedAt", goruntulenme`;

/** Ekranda gösterilen puan özeti: ortalama (1 ondalık) ve sayı. */
export function puanOzeti(puanlar: number[]): { ortalama: number | null; sayi: number } {
  if (puanlar.length === 0) return { ortalama: null, sayi: 0 };
  const o = puanlar.reduce((a, b) => a + b, 0) / puanlar.length;
  return { ortalama: Math.round(o * 10) / 10, sayi: puanlar.length };
}

/**
 * Arazinin yakınındaki hizmet verenler: kart aktif, kendisi değil, istenen işi yapıyor ve arazi kartın
 * hizmet yarıçapı içinde. Sıra: önce uzaklık (1 km'lik dilimler), aynı dilimde puanı yüksek olan.
 */
export function yakindakiler<
  T extends { lat: number; lon: number; isler: string[]; yaricapKm: number; puan: number | null },
>(kartlar: T[], arazi: { lat: number; lon: number }, is?: string): (T & { mesafeKm: number })[] {
  return kartlar
    .map((k) => ({ ...k, mesafeKm: haversineKm(arazi.lat, arazi.lon, k.lat, k.lon) }))
    .filter((k) => k.mesafeKm <= k.yaricapKm && (!is || k.isler.includes(is)))
    .sort(
      (a, b) => Math.floor(a.mesafeKm) - Math.floor(b.mesafeKm) || (b.puan ?? 0) - (a.puan ?? 0),
    )
    .slice(0, YAKIN_EN_COK)
    .map((k) => ({ ...k, mesafeKm: Math.round(k.mesafeKm * 10) / 10 }));
}

const yakinSema = z.object({
  fieldId: z.string().uuid(),
  is: z.enum(Object.keys(HIZMET_ISLERI) as [HizmetIsi, ...HizmetIsi[]]).optional(),
});
const iletisimSema = z.object({
  fieldId: z.string().uuid().nullish(),
  is: z.string().max(30).nullish(),
});

/**
 * "Arazime Bakan" (hocalar onayladı, 15.12.2026). Hizmet veren çiftçi kartını açar (işler, traktör ve
 * aletler, hizmet yarıçapı, telefon); arazi sahibi arazisinin yakınındakileri görür, arar, puanlar.
 * KVKK: telefon yalnız sahibinin açtığı kartta görünür; arazi sahibinin konumu hizmet verene gösterilmez;
 * yorumlarda puanlayanın adı yoktur. Puan yalnız daha önce "Ara" ile iletişim kaydı açan kişiden kabul edilir.
 */
@Controller('hizmet')
export class HizmetController {
  constructor(
    @Inject(DataService) private readonly data: DataService,
    @Inject(CLOCK) private readonly now: () => Date,
    @Optional() @Inject(PLACES) private readonly places?: Places,
  ) {}

  private async puanlar(q: Queryable, kimler: string[]) {
    if (kimler.length === 0)
      return new Map<string, { puan: number; yorum: string | null; tarih: string }[]>();
    const rows = await q.query<{
      hizmetUser: string;
      puan: number;
      yorum: string | null;
      tarih: string;
    }>(
      `SELECT hizmet_user AS "hizmetUser", puan, yorum, updated_at AS "tarih"
         FROM hizmet_puanlari WHERE hizmet_user = ANY($1::uuid[]) ORDER BY updated_at DESC`,
      [kimler],
    );
    const m = new Map<string, { puan: number; yorum: string | null; tarih: string }[]>();
    for (const r of rows) {
      const l = m.get(r.hizmetUser) ?? [];
      l.push({ puan: r.puan, yorum: r.yorum, tarih: new Date(r.tarih).toISOString() });
      m.set(r.hizmetUser, l);
    }
    return m;
  }

  @Get('benim')
  async benim(@Me() me: Principal) {
    return this.data.system(async (q) => {
      const [kart] = await q.query<KartSatiri>(
        `SELECT ${KART_SUTUN} FROM hizmet_kartlari WHERE user_id = $1`,
        [me.userId],
      );
      const p = (await this.puanlar(q, [me.userId])).get(me.userId) ?? [];
      const [is] = await q.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM hizmet_iletisim WHERE hizmet_user = $1`,
        [me.userId],
      );
      return {
        kart: kart ? { ...kart, updatedAt: new Date(kart.updatedAt).toISOString() } : null,
        puan: puanOzeti(p.map((x) => x.puan)),
        yorumlar: p.filter((x) => x.yorum).slice(0, 10),
        arayanSayisi: is?.n ?? 0,
      };
    });
  }

  @Put('benim')
  async kaydet(@Me() me: Principal, @Body() body: unknown) {
    const b = parse(hizmetKartiSema, body);
    const yer = this.places?.nearest(b.lat, b.lon);
    await this.data.system((q) =>
      q.query(
        `INSERT INTO hizmet_kartlari(user_id, ad, telefon, isler, ekipman, aciklama, lat, lon, il, ilce, koy, yaricap_km, aktif)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         ON CONFLICT (user_id) DO UPDATE SET ad = EXCLUDED.ad, telefon = EXCLUDED.telefon, isler = EXCLUDED.isler,
           ekipman = EXCLUDED.ekipman, aciklama = EXCLUDED.aciklama, lat = EXCLUDED.lat, lon = EXCLUDED.lon,
           il = EXCLUDED.il, ilce = EXCLUDED.ilce, koy = EXCLUDED.koy, yaricap_km = EXCLUDED.yaricap_km,
           aktif = EXCLUDED.aktif, updated_at = now()`,
        [
          me.userId,
          b.ad,
          b.telefon,
          [...new Set(b.isler)],
          JSON.stringify({ ...b.ekipman, aletler: [...new Set(b.ekipman.aletler)] }),
          b.aciklama ?? null,
          b.lat,
          b.lon,
          yer?.province ?? null,
          yer?.district ?? null,
          yer?.name ?? null,
          b.yaricapKm,
          b.aktif,
        ],
      ),
    );
    return this.benim(me);
  }

  @Delete('benim')
  @HttpCode(204)
  async sil(@Me() me: Principal) {
    await this.data.system((q) =>
      q.query('DELETE FROM hizmet_kartlari WHERE user_id = $1', [me.userId]),
    );
  }

  /** Arazinin yakınındaki hizmet verenler. Arazi RLS altında okunur: başkasının arazisi 403. */
  @Get('yakin')
  async yakin(@Me() me: Principal, @Query() query: unknown) {
    const { fieldId, is } = parse(yakinSema, query);
    const arazi = await this.data.runOne(me, 'hizmet.yakin', fieldId, async (q) => {
      const [f] = await q.query<{ lat: number | null; lon: number | null; name: string }>(
        'SELECT lat, lon, name FROM fields WHERE id = $1',
        [fieldId],
      );
      return f;
    });
    if (arazi.lat === null || arazi.lon === null)
      throw new BadRequestException('Arazinin konumu yok. Arazini haritada işaretle.');
    const { lat, lon } = arazi as { lat: number; lon: number };
    return this.data.system(async (q) => {
      // Kaba kutu (≈ 50 km) veritabanında, kesin uzaklık ve yarıçap kodda.
      const adaylar = await q.query<KartSatiri>(
        `SELECT ${KART_SUTUN} FROM hizmet_kartlari
          WHERE aktif AND user_id <> $1 AND lat BETWEEN $2 - 0.5 AND $2 + 0.5 AND lon BETWEEN $3 - 0.65 AND $3 + 0.65
            AND NOT ${engelSql('$1::uuid', 'user_id')}
          LIMIT 500`,
        [me.userId, lat, lon],
      );
      const puan = await this.puanlar(
        q,
        adaylar.map((a) => a.userId),
      );
      const benimPuanlarim = await q.query<{ hizmetUser: string; puan: number }>(
        `SELECT hizmet_user AS "hizmetUser", puan FROM hizmet_puanlari WHERE puanlayan = $1`,
        [me.userId],
      );
      const benim = new Map(benimPuanlarim.map((r) => [r.hizmetUser, r.puan]));
      const liste = yakindakiler(
        adaylar.map((a) => {
          const p = puan.get(a.userId) ?? [];
          return { ...a, puan: puanOzeti(p.map((x) => x.puan)).ortalama, _p: p };
        }),
        { lat, lon },
        is,
      );
      // Görüntülenme (G44): listede çıkan her kart, bakan kişi başına günde bir sayılır.
      const sayac = new Map(
        (liste.length
          ? await q.query<{ userId: string; n: number }>(
              `WITH y AS (
                 INSERT INTO goruntulenmeler(tur, hedef, bakan, gun)
                 SELECT 'hizmet', u, $2, $3::date FROM unnest($1::uuid[]) u
                 ON CONFLICT DO NOTHING RETURNING hedef)
               UPDATE hizmet_kartlari SET goruntulenme = goruntulenme + 1 WHERE user_id IN (SELECT hedef FROM y)
               RETURNING user_id AS "userId", goruntulenme AS n`,
              [liste.map((k) => k.userId), me.userId, trToday(this.now())],
            )
          : []
        ).map((r) => [r.userId, r.n]),
      );
      return {
        fieldId,
        fieldName: arazi.name,
        kisiler: liste.map((k) => ({
          userId: k.userId,
          ad: k.ad,
          telefon: k.telefon,
          isler: k.isler,
          ekipman: k.ekipman,
          aciklama: k.aciklama,
          yer: [...new Set([k.koy, k.ilce, k.il].filter(Boolean))].join(', ') || null,
          mesafeKm: k.mesafeKm,
          puan: puanOzeti(k._p.map((x) => x.puan)),
          yorumlar: k._p.filter((x) => x.yorum).slice(0, 3),
          benimPuanim: benim.get(k.userId) ?? null,
          goruntulenme: sayac.get(k.userId) ?? k.goruntulenme,
        })),
      };
    });
  }

  /** "Ara" düğmesi: iletişim kaydı (puan verebilmek için gerekir; hizmet veren kaç kişinin aradığını görür). */
  @Post(':userId/iletisim')
  @HttpCode(201)
  async iletisim(@Me() me: Principal, @Param('userId') userId: string, @Body() body: unknown) {
    if (!z.string().uuid().safeParse(userId).success)
      throw new NotFoundException('Kişi bulunamadı');
    if (userId === me.userId) throw new BadRequestException('Kendini arayamazsın');
    const b = parse(iletisimSema, body ?? {});
    return this.data.system(async (q) => {
      const [kart] = await q.query<{ telefon: string }>(
        `SELECT telefon FROM hizmet_kartlari
          WHERE user_id = $1 AND aktif AND NOT ${engelSql('$2::uuid', 'user_id')}`,
        [userId, me.userId],
      );
      if (!kart) throw new NotFoundException('Bu kişi şu an hizmet vermiyor');
      const [n] = await q.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM hizmet_iletisim WHERE isteyen = $1 AND created_at > $2`,
        [me.userId, new Date(this.now().getTime() - 86_400_000)],
      );
      if ((n?.n ?? 0) >= ILETISIM_GUNLUK)
        throw new HttpException(
          'Bugün çok fazla kişiyle iletişime geçtin. Yarın yeniden dene.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      // Arazi verilmişse sahiplik denetlenir (başkasının arazisi kayda yazılmaz).
      let fieldId: string | null = null;
      if (b.fieldId) {
        const [f] = await q.query<{ id: string }>(
          'SELECT id FROM fields WHERE id = $1 AND owner_id = $2',
          [b.fieldId, me.userId],
        );
        fieldId = f?.id ?? null;
      }
      await q.query(
        'INSERT INTO hizmet_iletisim(isteyen, hizmet_user, field_id, is_turu) VALUES ($1,$2,$3,$4)',
        [me.userId, userId, fieldId, b.is ?? null],
      );
      return { telefon: kart.telefon };
    });
  }

  /** İş sonrası puan (1-5) ve kısa yorum. Yalnız daha önce iletişim kurmuş kişi puanlar; yeniden puanlarsa güncellenir. */
  @Post(':userId/puan')
  async puanla(@Me() me: Principal, @Param('userId') userId: string, @Body() body: unknown) {
    if (!z.string().uuid().safeParse(userId).success)
      throw new NotFoundException('Kişi bulunamadı');
    if (userId === me.userId) throw new ForbiddenException('Kendini puanlayamazsın');
    const b = parse(hizmetPuanSema, body);
    return this.data.system(async (q) => {
      const [ilet] = await q.query(
        `SELECT 1 FROM hizmet_iletisim WHERE isteyen = $1 AND hizmet_user = $2
           AND NOT ${engelSql('$1::uuid', '$2::uuid')} LIMIT 1`,
        [me.userId, userId],
      );
      if (!ilet)
        throw new ForbiddenException('Puan vermek için önce bu kişiyle iletişime geçmelisin');
      await q.query(
        `INSERT INTO hizmet_puanlari(puanlayan, hizmet_user, puan, yorum) VALUES ($1,$2,$3,$4)
         ON CONFLICT (puanlayan, hizmet_user) DO UPDATE SET puan = EXCLUDED.puan, yorum = EXCLUDED.yorum, updated_at = now()`,
        [me.userId, userId, b.puan, b.yorum ?? null],
      );
      const p = (await this.puanlar(q, [userId])).get(userId) ?? [];
      return puanOzeti(p.map((x) => x.puan));
    });
  }
}
