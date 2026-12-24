import {
  BadRequestException,
  Body,
  Controller,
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
import { kiralikSema } from '@tarim/schemas';
import { z } from 'zod';
import { Me, parse } from '../auth/access';
import { PLACES } from '../controllers.g2';
import { trToday } from '../controllers.g4';
import { DataService } from '../data.service';
import { engelSql } from '../engel/engel.controller';
import type { Principal, Queryable } from '../db/db';
import type { Places } from '../places';
import { CLOCK } from '../weather/tokens';

/** Kişi başına en çok bu kadar yayında arazi ilanı. */
export const KIRALIK_AZAMI = 10;
/** Bir kişi günde en çok bu kadar arazi sahibini arayabilir (toplu numara toplama olmasın). */
export const KIRALIK_ILETISIM_GUNLUK = 30;

const uuid = z.string().uuid();
const sayi = z.coerce.number().nonnegative().max(999_999_999).optional();
const listeSema = z.object({
  lat: z.coerce.number().min(35).max(43).optional(),
  lon: z.coerce.number().min(25).max(45).optional(),
  tur: z.enum(['kira', 'ortakcilik']).optional(),
  il: z.string().trim().min(2).max(40).optional(),
  dekarMin: sayi,
  dekarMax: sayi,
  fiyatMax: sayi,
  yaricapKm: z.coerce.number().int().min(1).max(2000).optional(),
  sulu: z.enum(['evet', 'hayir']).optional(),
  q: z.string().trim().max(60).optional(),
});

interface Satir {
  id: string;
  ilanNo: number;
  sahipId: string;
  ad: string;
  telefon: string;
  tur: 'kira' | 'ortakcilik';
  dekar: number;
  fiyatTlYil: number | null;
  sahipPay: number | null;
  sureYil: number;
  sulu: boolean | null;
  urun: string | null;
  aciklama: string | null;
  lat: number;
  lon: number;
  il: string | null;
  ilce: string | null;
  koy: string | null;
  adres: string | null;
  aktif: boolean;
  kiralandiAt: string | null;
  goruntulenme: number;
  createdAt: string;
  fieldId: string | null;
}

const SUTUN = `id, ilan_no::int AS "ilanNo", sahip_id AS "sahipId", ad, telefon, tur, dekar,
  fiyat_tl_yil::float8 AS "fiyatTlYil", sahip_pay AS "sahipPay", sure_yil AS "sureYil", sulu, urun, aciklama,
  lat, lon, il, ilce, koy, adres, aktif, kiralandi_at AS "kiralandiAt", goruntulenme, created_at AS "createdAt",
  field_id AS "fieldId"`;

/** Herkese gösterilen biçim: tam konum yok (yalnız köy/ilçe/il ve uzaklık). */
function disa(s: Satir, ref: { lat: number; lon: number } | null, benimId: string) {
  const { lat, lon, sahipId, fieldId, ...r } = s;
  return {
    ...r,
    benim: sahipId === benimId,
    yer: [...new Set([s.koy, s.ilce, s.il].filter(Boolean))].join(', ') || null,
    mesafeKm: ref ? Math.round(haversineKm(ref.lat, ref.lon, lat, lon) * 10) / 10 : null,
    ...(sahipId === benimId ? { fieldId, lat, lon } : {}),
  };
}

/**
 * Arazi Kiralama (G44, rakip incelemesinden; Mustafa 15.12.2026). Arazi sahibi arazisini kiraya ya da
 * ortakçılığa açar; arazisinin dekarı ve yeri kayıtlı araziden otomatik gelir, sahibi değiştirebilir.
 * Kiralamak isteyen kendi arazisinin ya da telefonunun yerinden başlayarak yakından uzağa sıralı görür.
 * Tarım Pusula yalnız tanıştırır; para ve sözleşme taraflar arasındadır (ekranda güvenli alışveriş notu).
 * KVKK: telefonu sahibi kendisi yazar ve ilanda görünmesini kabul eder; tam konum gösterilmez.
 */
@Controller('kiralama')
export class KiralamaController {
  constructor(
    @Inject(DataService) private readonly data: DataService,
    @Inject(CLOCK) private readonly now: () => Date,
    @Optional() @Inject(PLACES) private readonly places?: Places,
  ) {}

  @Get('benim')
  async benim(@Me() me: Principal) {
    return this.data.system(async (q) => {
      const rows = await q.query<Satir & { arayan: number }>(
        `SELECT ${SUTUN}, (SELECT count(*)::int FROM arazi_kiralik_iletisim i WHERE i.kiralik_id = k.id) AS arayan
           FROM arazi_kiralik k WHERE sahip_id = $1 ORDER BY created_at DESC`,
        [me.userId],
      );
      return rows.map((r) => ({ ...disa(r, null, me.userId), arayanSayisi: r.arayan }));
    });
  }

  private async kaydet(q: Queryable, me: Principal, body: unknown, id: string | null) {
    const b = parse(kiralikSema, body);
    let fieldId: string | null = null;
    if (b.fieldId) {
      const [f] = await q.query<{ id: string }>(
        'SELECT id FROM fields WHERE id = $1 AND owner_id = $2',
        [b.fieldId, me.userId],
      );
      if (!f) throw new BadRequestException('Bu arazi sizin değil');
      fieldId = f.id;
    }
    const yer = this.places?.nearest(b.lat, b.lon);
    const deger = [
      me.userId,
      fieldId,
      b.ad,
      b.telefon,
      b.tur,
      b.dekar,
      b.tur === 'kira' ? b.fiyatTlYil : (b.fiyatTlYil ?? null),
      b.tur === 'ortakcilik' ? b.sahipPay : null,
      b.sureYil,
      b.sulu ?? null,
      b.urun ?? null,
      b.aciklama ?? null,
      b.lat,
      b.lon,
      yer?.province ?? null,
      yer?.district ?? null,
      yer?.name ?? null,
      b.adres ?? null,
      b.aktif,
    ];
    if (id) {
      const [r] = await q.query<{ id: string }>(
        `UPDATE arazi_kiralik SET field_id=$2, ad=$3, telefon=$4, tur=$5, dekar=$6, fiyat_tl_yil=$7, sahip_pay=$8,
           sure_yil=$9, sulu=$10, urun=$11, aciklama=$12, lat=$13, lon=$14, il=$15, ilce=$16, koy=$17, adres=$18,
           aktif=$19, updated_at=now()
         WHERE id = $20 AND sahip_id = $1 RETURNING id`,
        [...deger, id],
      );
      if (!r) throw new NotFoundException('İlan bulunamadı');
      return r.id;
    }
    await q.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [me.userId]);
    const [{ n }] = (await q.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM arazi_kiralik WHERE sahip_id = $1 AND aktif',
      [me.userId],
    )) as [{ n: number }];
    if (n >= KIRALIK_AZAMI)
      throw new BadRequestException('En çok 10 arazi ilanı yayında olabilir; eskisini kaldırın');
    const [r] = await q.query<{ id: string }>(
      `INSERT INTO arazi_kiralik(sahip_id, field_id, ad, telefon, tur, dekar, fiyat_tl_yil, sahip_pay, sure_yil,
         sulu, urun, aciklama, lat, lon, il, ilce, koy, adres, aktif)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING id`,
      deger,
    );
    return r!.id;
  }

  @Post()
  @HttpCode(201)
  async olustur(@Me() me: Principal, @Body() body: unknown) {
    const id = await this.data.system((q) => this.kaydet(q, me, body, null));
    return this.tek(me, id);
  }

  @Put(':id')
  async guncelle(@Me() me: Principal, @Param('id') id: string, @Body() body: unknown) {
    const kid = parse(uuid, id);
    await this.data.system((q) => this.kaydet(q, me, body, kid));
    return this.tek(me, kid);
  }

  @Post(':id/kaldir')
  @HttpCode(200)
  async kaldir(@Me() me: Principal, @Param('id') id: string) {
    const kid = parse(uuid, id);
    const [r] = await this.data.system((q) =>
      q.query<{ id: string }>(
        'UPDATE arazi_kiralik SET aktif = false, updated_at = now() WHERE id = $1 AND sahip_id = $2 RETURNING id',
        [kid, me.userId],
      ),
    );
    if (!r) throw new NotFoundException('İlan bulunamadı');
    return { id: kid, aktif: false };
  }

  @Post(':id/kiralandi')
  @HttpCode(200)
  async kiralandi(@Me() me: Principal, @Param('id') id: string) {
    const kid = parse(uuid, id);
    const [r] = await this.data.system((q) =>
      q.query<{ id: string }>(
        `UPDATE arazi_kiralik SET kiralandi_at = now(), aktif = false, updated_at = now()
         WHERE id = $1 AND sahip_id = $2 RETURNING id`,
        [kid, me.userId],
      ),
    );
    if (!r) throw new NotFoundException('İlan bulunamadı');
    return { id: kid, kiralandi: true };
  }

  /** Kiralık araziler: konum verilirse yakından uzağa (yarıçapla sınırlanabilir), verilmezse en yeni. */
  @Get()
  async liste(@Me() me: Principal, @Query() query: unknown) {
    const f = parse(listeSema, query);
    const ref = f.lat !== undefined && f.lon !== undefined ? { lat: f.lat, lon: f.lon } : null;
    const kelime = f.q ? f.q.replace(/[%_\\]/g, (m) => '\\' + m) : null;
    const rows = await this.data.system((q) =>
      q.query<Satir>(
        `SELECT ${SUTUN} FROM arazi_kiralik
         WHERE aktif AND kiralandi_at IS NULL AND NOT ${engelSql('$8::uuid', 'sahip_id')}
           AND ($1::text IS NULL OR tur = $1)
           AND ($2::text IS NULL OR lower(il) = lower($2))
           AND ($3::float8 IS NULL OR dekar >= $3)
           AND ($4::float8 IS NULL OR dekar <= $4)
           AND ($5::numeric IS NULL OR (tur = 'kira' AND fiyat_tl_yil <= $5))
           AND ($6::boolean IS NULL OR sulu = $6)
           AND ($7::text IS NULL OR urun ILIKE '%' || $7 || '%' OR aciklama ILIKE '%' || $7 || '%'
                OR ilce ILIKE '%' || $7 || '%' OR koy ILIKE '%' || $7 || '%' OR ilan_no::text = $7)
         ORDER BY created_at DESC LIMIT 1000`,
        [
          f.tur ?? null,
          f.il ?? null,
          f.dekarMin ?? null,
          f.dekarMax ?? null,
          f.fiyatMax ?? null,
          f.sulu ? f.sulu === 'evet' : null,
          kelime,
          me.userId,
        ],
      ),
    );
    let liste = rows.map((r) => disa(r, ref, me.userId));
    if (ref) {
      liste = liste
        .filter((r) => f.yaricapKm === undefined || (r.mesafeKm ?? 0) <= f.yaricapKm)
        .sort((a, b) => (a.mesafeKm ?? 0) - (b.mesafeKm ?? 0));
    }
    return liste.slice(0, 100);
  }

  private async tek(me: Principal, id: string) {
    return this.data.system(async (q) => {
      const [r] = await q.query<Satir>(
        `SELECT ${SUTUN} FROM arazi_kiralik WHERE id = $1 AND NOT ${engelSql('$2::uuid', 'sahip_id')}`,
        [id, me.userId],
      );
      if (!r || (!r.aktif && r.sahipId !== me.userId))
        throw new NotFoundException('İlan bulunamadı');
      return disa(r, null, me.userId);
    });
  }

  /** Ayrıntı: görüntülenme kişi başına günde bir sayılır, sahibin bakışı sayılmaz. */
  @Get(':id')
  async ayrinti(@Me() me: Principal, @Param('id') id: string, @Query() query: unknown) {
    const kid = parse(uuid, id);
    const f = parse(listeSema.pick({ lat: true, lon: true }), query);
    await this.data.system((q) =>
      q.query(
        `WITH y AS (
           INSERT INTO goruntulenmeler(tur, hedef, bakan, gun)
           SELECT 'kiralik', k.id, $2, $3::date FROM arazi_kiralik k WHERE k.id = $1 AND k.sahip_id <> $2 AND k.aktif
             AND NOT ${engelSql('$2::uuid', 'k.sahip_id')}
           ON CONFLICT DO NOTHING RETURNING hedef)
         UPDATE arazi_kiralik SET goruntulenme = goruntulenme + 1 WHERE id IN (SELECT hedef FROM y)`,
        [kid, me.userId, trToday(this.now())],
      ),
    );
    const r = await this.tek(me, kid);
    if (f.lat !== undefined && f.lon !== undefined) {
      const [k] = await this.data.system((q) =>
        q.query<{ lat: number; lon: number }>('SELECT lat, lon FROM arazi_kiralik WHERE id = $1', [
          kid,
        ]),
      );
      return { ...r, mesafeKm: Math.round(haversineKm(f.lat, f.lon, k!.lat, k!.lon) * 10) / 10 };
    }
    return r;
  }

  /** "Ara" ve "WhatsApp'tan yaz": iletişim kaydı (sahip kaç kişinin aradığını görür); günlük sınır. */
  @Post(':id/iletisim')
  @HttpCode(201)
  async iletisim(@Me() me: Principal, @Param('id') id: string) {
    const kid = parse(uuid, id);
    return this.data.system(async (q) => {
      const [k] = await q.query<{ telefon: string; sahipId: string }>(
        `SELECT telefon, sahip_id AS "sahipId" FROM arazi_kiralik
          WHERE id = $1 AND aktif AND NOT ${engelSql('$2::uuid', 'sahip_id')}`,
        [kid, me.userId],
      );
      if (!k) throw new NotFoundException('Bu arazi artık kiralık değil');
      if (k.sahipId === me.userId) throw new BadRequestException('Kendi ilanınız');
      const [n] = await q.query<{ n: number }>(
        'SELECT count(*)::int AS n FROM arazi_kiralik_iletisim WHERE isteyen = $1 AND created_at > $2',
        [me.userId, new Date(this.now().getTime() - 86_400_000)],
      );
      if ((n?.n ?? 0) >= KIRALIK_ILETISIM_GUNLUK)
        throw new HttpException(
          'Bugün çok fazla kişiyle iletişime geçtin. Yarın yeniden dene.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      await q.query('INSERT INTO arazi_kiralik_iletisim(isteyen, kiralik_id) VALUES ($1,$2)', [
        me.userId,
        kid,
      ]);
      return { telefon: k.telefon };
    });
  }
}

/** KVKK taşınabilirlik: kendi arazi ilanları ve açtığı iletişim kayıtları. */
export async function kiralamaDisaAktar(q: Queryable, userId: string) {
  return {
    ilanlarim: await q.query(
      `SELECT ${SUTUN} FROM arazi_kiralik WHERE sahip_id = $1 ORDER BY created_at`,
      [userId],
    ),
    iletisimlerim: await q.query(
      `SELECT kiralik_id AS "kiralikId", created_at AS "createdAt" FROM arazi_kiralik_iletisim
       WHERE isteyen = $1 ORDER BY created_at`,
      [userId],
    ),
  };
}
