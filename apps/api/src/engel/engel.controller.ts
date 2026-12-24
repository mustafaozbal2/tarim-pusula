import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { z } from 'zod';
import { Me, parse } from '../auth/access';
import { DataService } from '../data.service';
import type { Principal } from '../db/db';

/** İki kişiden biri ötekini engellemiş mi (SQL; `a` ve `b` kullanıcı kimliği ifadeleri). */
export const engelSql = (a: string, b: string) =>
  `EXISTS (SELECT 1 FROM pazar_engeller e WHERE (e.engelleyen = ${a} AND e.engellenen = ${b})
     OR (e.engelleyen = ${b} AND e.engellenen = ${a}))`;

const uuid = z.string().uuid();
const engelSema = z.object({ hedefTur: z.enum(['hizmet', 'kiralik']), hedefId: uuid });

/**
 * Kişi engelleme (Google Play kullanıcı içeriği kuralı). Tek liste (`pazar_engeller`) Arazi Kiralama,
 * Arazime Bakan ve Pusula Pazar'da geçerlidir ve iki yönde çalışır. Engellenen kişiye bildirilmez.
 */
@Controller('engel')
export class EngelController {
  constructor(@Inject(DataService) private readonly data: DataService) {}

  /** Ad yalnız kişinin kendi ilanında ya da kartında yazdığı addır; hesap adı gösterilmez. */
  @Get()
  liste(@Me() me: Principal) {
    return this.data.system((q) =>
      q.query<{ userId: string; ad: string; createdAt: string }>(
        `SELECT e.engellenen AS "userId", e.created_at AS "createdAt",
           coalesce((SELECT ad FROM hizmet_kartlari WHERE user_id = e.engellenen),
             (SELECT ad FROM arazi_kiralik WHERE sahip_id = e.engellenen ORDER BY created_at DESC LIMIT 1),
             'Adı görünmeyen kişi') AS ad
         FROM pazar_engeller e WHERE e.engelleyen = $1 ORDER BY e.created_at DESC`,
        [me.userId],
      ),
    );
  }

  /** Karttan ya da ilandan engelle: ilan sahibinin kimliği uygulamaya verilmez, burada bulunur. */
  @Post()
  @HttpCode(200)
  async engelle(@Me() me: Principal, @Body() body: unknown) {
    const b = parse(engelSema, body);
    await this.data.system(async (q) => {
      const [h] = await q.query<{ u: string }>(
        b.hedefTur === 'hizmet'
          ? 'SELECT user_id AS u FROM hizmet_kartlari WHERE user_id = $1'
          : 'SELECT sahip_id AS u FROM arazi_kiralik WHERE id = $1',
        [b.hedefId],
      );
      if (!h) throw new NotFoundException('Kişi bulunamadı');
      if (h.u === me.userId) throw new BadRequestException('Kendini engelleyemezsin');
      await q.query(
        'INSERT INTO pazar_engeller(engelleyen, engellenen) VALUES ($1,$2) ON CONFLICT DO NOTHING',
        [me.userId, h.u],
      );
    });
    return { engelledim: true };
  }

  @Delete(':userId')
  async kaldir(@Me() me: Principal, @Param('userId') userId: string) {
    const kisi = parse(uuid, userId);
    await this.data.system((q) =>
      q.query('DELETE FROM pazar_engeller WHERE engelleyen = $1 AND engellenen = $2', [
        me.userId,
        kisi,
      ]),
    );
    return { engelledim: false };
  }
}
