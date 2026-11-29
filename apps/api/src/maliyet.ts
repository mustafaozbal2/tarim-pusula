import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  MALIYET_KATEGORILERI,
  halKarsilastir,
  maliyetKategorisi,
  maliyetOzeti,
  sestenMaliyet,
  type MaliyetKaydi,
} from '@tarim/agro-core';
import { z } from 'zod';
import { Me, parse } from './auth/access';
import { trToday } from './controllers.g4';
import { DataService } from './data.service';
import type { Principal, Queryable } from './db/db';
import { CLOCK } from './weather/tokens';

/**
 * Çiftçi Maliyet Defteri (G37): tarla ve sezon başına gider/gelir, kâr-zarar, kilo maliyeti (başa baş fiyatı),
 * hal fiyatıyla karşılaştırma ve sesle kayıt taslağı. Kayıtlar yalnız sahibine görünür (RLS). Hal fiyatı gerçek
 * bültenden gelir; bulunamazsa karşılaştırma gösterilmez (uydurma fiyat yok).
 */

const uuid = z.string().uuid();
const sezon = z.string().regex(/^\d{4}$/);
const tarih = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const kayitSema = z
  .object({
    fieldId: uuid.nullish(),
    sezon: sezon.optional(),
    tur: z.enum(['gider', 'gelir']),
    kategori: z.string().refine((k) => !!maliyetKategorisi(k), 'bilinmeyen kategori'),
    tutar: z.number().positive().max(99_999_999),
    miktar: z.number().positive().max(99_999_999).nullish(),
    birim: z.enum(['kg', 'ton']).nullish(),
    aciklama: z.string().trim().max(200).nullish(),
    tarih: tarih.optional(),
  })
  .refine((k) => maliyetKategorisi(k.kategori)!.tur === k.tur, {
    message: 'kategori türle uyuşmuyor',
    path: ['kategori'],
  });

const listeSema = z.object({
  sezon: sezon.optional(),
  field: z.union([uuid, z.literal('genel')]).optional(),
});
const sesSema = z.object({ metin: z.string().trim().min(2).max(500) });
const verimSema = z.object({
  fieldId: uuid,
  sezon,
  verimKg: z.number().positive().max(99_999_999),
});

interface Tarla {
  id: string;
  name: string;
  area: number | null;
  cropId: string | null;
  cropName: string | null;
  province: string | null;
}

interface Satir {
  id: string;
  fieldId: string | null;
  sezon: string;
  tur: 'gider' | 'gelir';
  kategori: string;
  tutar: number;
  miktar: number | null;
  birim: 'kg' | 'ton' | null;
  aciklama: string | null;
  tarih: string;
}

/** Ürünün en güncel hal fiyatı (TL/kg, ortalama); tarlanın ilindeki hal tercih edilir. Kayıt yoksa null. */
export async function sonHalFiyati(
  q: Queryable,
  cropId: string,
  il: string | null,
  bugun: string,
): Promise<{
  fiyat: number;
  tarih: string;
  yer: string;
  kaynak: string;
  kaynakUrl: string;
} | null> {
  const r = await q.query<{
    fiyat: number;
    tarih: string;
    yer: string;
    kaynak: string;
    url: string;
  }>(
    `SELECT ((p.price_min + p.price_max) / 2)::float8 AS fiyat, p.price_date::text AS tarih, pl.name AS yer,
       s.name AS kaynak, p.source_url AS url
     FROM market_prices p
     JOIN market_places pl ON pl.id = p.place_id
     JOIN market_sources s ON s.id = p.source_id
     WHERE p.crop_id = $1 AND p.source_url IS NOT NULL AND p.price_date > ($3::date - 30) AND p.price_date <= $3::date
     ORDER BY (lower(pl.province) = lower(coalesce($2::text, ''))) DESC, p.price_date DESC
     LIMIT 1`,
    [cropId, il, bugun],
  );
  const x = r[0];
  return x
    ? {
        fiyat: Math.round(x.fiyat * 100) / 100,
        tarih: x.tarih,
        yer: x.yer,
        kaynak: x.kaynak,
        kaynakUrl: x.url,
      }
    : null;
}

@Controller('maliyet')
export class MaliyetController {
  constructor(
    @Inject(DataService) private readonly data: DataService,
    @Inject(CLOCK) private readonly now: () => Date,
  ) {}

  @Get('kategoriler')
  kategoriler() {
    return MALIYET_KATEGORILERI.map(({ kod, ad, tur }) => ({ kod, ad, tur }));
  }

  /**
   * Sezon defteri: kayıtlar + özet. `field` verilirse o tarla ("genel" = tarlasız kayıtlar), verilmezse tüm
   * tarlalar. Tek tarlada alan, beklenen verim ve hal karşılaştırması da döner.
   */
  @Get()
  async liste(@Me() me: Principal, @Query() sorgu: unknown) {
    const g = parse(listeSema, sorgu);
    const bugun = trToday(this.now());
    const yil = g.sezon ?? bugun.slice(0, 4);
    return this.data.run(me, 'maliyet.liste', async (q) => {
      const kayitlar = await q.query<Satir>(
        `SELECT id, field_id AS "fieldId", sezon, tur, kategori, tutar::float8 AS tutar, miktar, birim, aciklama,
           tarih::text AS tarih
         FROM maliyet_kayitlari
         WHERE user_id = $1 AND sezon = $2
           AND ($3::text IS NULL OR ($3 = 'genel' AND field_id IS NULL) OR field_id::text = $3)
         ORDER BY tarih DESC, created_at DESC`,
        [me.userId, yil, g.field ?? null],
      );
      const sezonlar = (
        await q.query<{ s: string }>(
          `SELECT DISTINCT sezon AS s FROM maliyet_kayitlari WHERE user_id = $1 ORDER BY 1 DESC`,
          [me.userId],
        )
      ).map((r) => r.s);
      let tarla = null as Tarla | null;
      let verimKg: number | null = null;
      if (g.field && g.field !== 'genel') {
        tarla =
          (
            await q.query<Tarla>(
              `SELECT f.id, f.name, f.area_decare AS area, f.crop_id AS "cropId", c.name_tr AS "cropName", f.province
               FROM fields f LEFT JOIN crops c ON c.id = f.crop_id WHERE f.id = $1`,
              [g.field],
            )
          )[0] ?? null;
        if (!tarla) throw new NotFoundException();
        verimKg =
          (
            await q.query<{ v: number }>(
              `SELECT verim_kg AS v FROM maliyet_verim WHERE field_id = $1 AND sezon = $2`,
              [g.field, yil],
            )
          )[0]?.v ?? null;
      }
      const ozet = maliyetOzeti(kayitlar as MaliyetKaydi[], tarla?.area ?? null, verimKg);
      const hal = tarla?.cropId ? await sonHalFiyati(q, tarla.cropId, tarla.province, bugun) : null;
      return {
        sezon: yil,
        sezonlar: sezonlar.includes(yil) ? sezonlar : [yil, ...sezonlar],
        tarla,
        verimKg,
        kayitlar,
        ozet,
        hal: hal
          ? {
              ...hal,
              karsilastirma: ozet.kiloMaliyeti
                ? halKarsilastir(ozet.kiloMaliyeti, hal.fiyat)
                : null,
            }
          : null,
      };
    });
  }

  /** Tüm tarlaların sezon özeti (ana ekran kartları). */
  @Get('tarlalar')
  async tarlalar(@Me() me: Principal, @Query() sorgu: unknown) {
    const g = parse(listeSema, sorgu);
    const yil = g.sezon ?? trToday(this.now()).slice(0, 4);
    return this.data.run(me, 'maliyet.tarlalar', async (q) => {
      const kayitlar = await q.query<Satir>(
        `SELECT field_id AS "fieldId", tur, kategori, tutar::float8 AS tutar, miktar, birim
         FROM maliyet_kayitlari WHERE user_id = $1 AND sezon = $2`,
        [me.userId, yil],
      );
      const tarlalar = await q.query<{
        id: string;
        name: string;
        area: number | null;
        cropName: string | null;
      }>(
        `SELECT f.id, f.name, f.area_decare AS area, c.name_tr AS "cropName"
         FROM fields f LEFT JOIN crops c ON c.id = f.crop_id WHERE f.owner_id = $1 ORDER BY f.created_at`,
        [me.userId],
      );
      const ozetle = (id: string | null, alan: number | null) => {
        const o = maliyetOzeti(kayitlar.filter((k) => k.fieldId === id) as MaliyetKaydi[], alan);
        return {
          toplamGider: o.toplamGider,
          toplamGelir: o.toplamGelir,
          net: o.net,
          kayit: kayitlar.filter((k) => k.fieldId === id).length,
        };
      };
      return {
        sezon: yil,
        genel: maliyetOzeti(kayitlar as MaliyetKaydi[]),
        tarlalar: tarlalar.map((t) => ({ ...t, ...ozetle(t.id, t.area) })),
        tarlasiz: ozetle(null, null),
      };
    });
  }

  @Post()
  @HttpCode(201)
  async ekle(@Me() me: Principal, @Body() body: unknown) {
    const g = parse(kayitSema, body);
    const gun = g.tarih ?? trToday(this.now());
    const yil = g.sezon ?? gun.slice(0, 4);
    const satisMi = g.kategori === 'urun-satisi';
    return this.data.run(me, 'maliyet.ekle', async (q) => {
      const r = await q.query<{ id: string }>(
        `INSERT INTO maliyet_kayitlari(user_id, field_id, sezon, tur, kategori, tutar, miktar, birim, aciklama, tarih)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
        [
          me.userId,
          g.fieldId ?? null,
          yil,
          g.tur,
          g.kategori,
          g.tutar,
          satisMi ? (g.miktar ?? null) : null,
          satisMi && g.miktar ? (g.birim ?? 'kg') : null,
          g.aciklama ?? null,
          gun,
        ],
      );
      return { id: r[0]!.id };
    });
  }

  @Delete(':id')
  @HttpCode(204)
  async sil(@Me() me: Principal, @Param('id') id: string) {
    const kimlik = parse(uuid, id);
    const n = await this.data.run(me, 'maliyet.sil', (q) =>
      q.query(`DELETE FROM maliyet_kayitlari WHERE id = $1 RETURNING 1`, [kimlik]),
    );
    if (!n.length) throw new NotFoundException();
  }

  /** Sesle kayıt: konuşma metninden taslak. KAYDETMEZ; çiftçi ekranda görüp onaylar. */
  @Post('sesten')
  @HttpCode(200)
  sesten(@Body() body: unknown) {
    const g = parse(sesSema, body);
    const t = sestenMaliyet(g.metin);
    const gun = new Date(`${trToday(this.now())}T12:00:00Z`);
    gun.setUTCDate(gun.getUTCDate() + t.gunFarki);
    return { ...t, tarih: gun.toISOString().slice(0, 10) };
  }

  /** Sezonun beklenen verimi (hasattan önce kilo maliyeti için). */
  @Put('verim')
  async verim(@Me() me: Principal, @Body() body: unknown) {
    const g = parse(verimSema, body);
    await this.data.run(me, 'maliyet.verim', (q) =>
      q.query(
        `INSERT INTO maliyet_verim(user_id, field_id, sezon, verim_kg) VALUES ($1,$2,$3,$4)
         ON CONFLICT (field_id, sezon) DO UPDATE SET verim_kg = EXCLUDED.verim_kg`,
        [me.userId, g.fieldId, g.sezon, g.verimKg],
      ),
    );
    return { ok: true };
  }
}
