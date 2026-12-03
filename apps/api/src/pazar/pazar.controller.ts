import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import type { NotificationQueue } from '@tarim/workers';
import { z } from 'zod';
import { Me, parse, RequireMfa, Roles } from '../auth/access';
import { trToday } from '../controllers.g4';
import { DataService } from '../data.service';
import type { Principal, Queryable } from '../db/db';
import { CLOCK, NOTIFY_QUEUE } from '../weather/tokens';
import { siralaTalepler, teklifKabulEdilebilir, type TalepSatiri } from './kurallar';

/**
 * Pusula Pazar (G39). Ayrı uygulama, Tarım Pusula hesabıyla girilir. Bütün pazar tabloları yalnız sistem
 * bağlamında okunur/yazılır; kimin neyi görebileceği bu dosyada açıkça süzülür (bkz. 0030_pusula_pazar.sql).
 * Telefon numarası karşı tarafa hiçbir uçta verilmez; iletişim uygulama içi mesajla olur.
 * Uygulama ödemeye aracılık etmez (bu evrede): anlaşma kaydı yalnız iki tarafın beyanıdır.
 */

const uuid = z.string().uuid();
const tarih = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const il = z.string().trim().min(2).max(40);

const profilSema = z
  .object({
    rol: z.enum(['ciftci', 'esnaf', 'bayi']),
    isletmeAdi: z.string().trim().min(2).max(80).nullish(),
    vergiNo: z
      .string()
      .regex(/^\d{10}$/, 'Vergi numarası 10 haneli olmalı')
      .nullish(),
    province: il,
    district: il.nullish(),
    kvkk: z.literal(true),
  })
  .refine((p) => p.rol === 'ciftci' || (!!p.isletmeAdi && !!p.vergiNo), {
    message: 'Esnaf ve bayi için işletme adı ve vergi numarası gerekli',
    path: ['vergiNo'],
  });

const talepSema = z.object({
  cropId: z.string().regex(/^[a-z0-9-]+$/),
  miktarKg: z.number().positive().max(1_000_000),
  sonTarih: tarih,
  fiyatTlKg: z.number().positive().max(99_999).nullish(),
  aciklama: z.string().trim().max(300).nullish(),
});

export const ILAN_KATEGORILERI = [
  'traktor',
  'ekipman',
  'sulama',
  'yedek-parca',
  'tohum-fide',
  'diger',
] as const;

const ilanSema = z.object({
  kategori: z.enum(ILAN_KATEGORILERI),
  baslik: z.string().trim().min(3).max(80),
  aciklama: z.string().trim().min(3).max(2000),
  fiyatTl: z.number().positive().max(999_999_999),
  durumUrun: z.enum(['sifir', 'ikinci-el']),
});

const ilanListeSema = z.object({
  kategori: z.enum(ILAN_KATEGORILERI).optional(),
  il: il.optional(),
  q: z.string().trim().max(60).optional(),
  durumUrun: z.enum(['sifir', 'ikinci-el']).optional(),
});

const mesajSema = z
  .object({
    metin: z.string().trim().min(1).max(1000),
    teklifFiyat: z.number().positive().max(999_999_999).nullish(),
    teklifMiktar: z.number().positive().max(1_000_000).nullish(),
  })
  .refine((m) => !m.teklifMiktar || !!m.teklifFiyat, {
    message: 'Miktar yalnız fiyatla birlikte teklif edilir',
    path: ['teklifFiyat'],
  });

const ilgiSema = z.object({ metin: z.string().trim().min(1).max(1000).optional() });
const kabulSema = z.object({ mesajId: z.number().int().positive() });
const puanSema = z.object({
  puan: z.number().int().min(1).max(5),
  yorum: z.string().trim().max(300).nullish(),
});
const durumSema = z.object({ durum: z.enum(['onayli', 'askida', 'onay-bekliyor']) });

export interface PazarProfil {
  rol: 'ciftci' | 'esnaf' | 'bayi';
  isletmeAdi: string | null;
  vergiNo: string | null;
  province: string;
  district: string | null;
  durum: 'onay-bekliyor' | 'onayli' | 'askida';
}

interface Puan {
  ortalama: number | null;
  sayi: number;
}

const GORUNEN_AD = `coalesce(p.isletme_adi, u.display_name, 'Çiftçi')`;

async function profilOku(q: Queryable, userId: string): Promise<PazarProfil | null> {
  const [p] = await q.query<PazarProfil>(
    `SELECT rol, isletme_adi AS "isletmeAdi", vergi_no AS "vergiNo", province, district, durum
     FROM pazar_profiller WHERE user_id = $1`,
    [userId],
  );
  return p ?? null;
}

async function puanlar(q: Queryable, ids: string[]): Promise<Map<string, Puan>> {
  if (!ids.length) return new Map();
  const rows = await q.query<{ id: string; ortalama: number; sayi: number }>(
    `SELECT alan_id AS id, round(avg(puan)::numeric, 1)::float8 AS ortalama, count(*)::int AS sayi
     FROM pazar_puanlar WHERE alan_id = ANY($1::uuid[]) GROUP BY alan_id`,
    [ids],
  );
  return new Map(rows.map((r) => [r.id, { ortalama: r.ortalama, sayi: r.sayi }]));
}
const puanOf = (m: Map<string, Puan>, id: string): Puan => m.get(id) ?? { ortalama: null, sayi: 0 };

@Controller('pazar')
export class PazarController {
  constructor(
    @Inject(DataService) private readonly data: DataService,
    @Inject(CLOCK) private readonly now: () => Date,
    @Inject(NOTIFY_QUEUE) private readonly queue: NotificationQueue,
  ) {}

  private sys<T>(fn: (q: Queryable) => Promise<T>) {
    return this.data.system(fn);
  }

  /** Onaylı profil ister; yoksa kullanıcıya ne yapacağını söyleyen 403. */
  private async onayliProfil(q: Queryable, me: Principal, roller?: PazarProfil['rol'][]) {
    const p = await profilOku(q, me.userId);
    if (!p) throw new ForbiddenException('Önce Pusula Pazar profilinizi oluşturun');
    if (p.durum === 'askida') throw new ForbiddenException('Hesabınız pazarda askıya alındı');
    if (p.durum !== 'onayli')
      throw new ForbiddenException(
        'İşletme bilgileriniz onay bekliyor; onaydan sonra kullanabilirsiniz',
      );
    if (roller && !roller.includes(p.rol))
      throw new ForbiddenException('Bu işlem hesap türünüz için açık değil');
    return p;
  }

  private bildir(userId: string, title: string, body: string, dedupeKey: string, data: object) {
    return this.queue.enqueue({
      kind: 'info',
      oncelik: 'bilgi',
      userId,
      title,
      body,
      dedupeKey,
      data: { ...data, uygulama: 'pazar' },
    });
  }

  // ---------------------------------------------------------------- profil

  @Get('profil')
  async profil(@Me() me: Principal) {
    return this.sys(async (q) => {
      const profil = await profilOku(q, me.userId);
      // Profil yoksa ilk tarladan il/ilçe önerilir (Tarım Pusula verisi).
      const [tarla] = await q.query<{ province: string | null; district: string | null }>(
        `SELECT province, district FROM fields WHERE owner_id = $1 AND province IS NOT NULL
         ORDER BY created_at LIMIT 1`,
        [me.userId],
      );
      const urunler = await q.query<{ id: string; ad: string }>(
        `SELECT DISTINCT c.id, c.name_tr AS ad FROM fields f JOIN crops c ON c.id = f.crop_id
         WHERE f.owner_id = $1 ORDER BY c.name_tr`,
        [me.userId],
      );
      return {
        profil,
        oneri: tarla ? { rol: 'ciftci', province: tarla.province, district: tarla.district } : null,
        urunlerim: urunler,
        puan: puanOf(await puanlar(q, [me.userId]), me.userId),
      };
    });
  }

  @Put('profil')
  async profilKaydet(@Me() me: Principal, @Body() body: unknown) {
    const b = parse(profilSema, body);
    return this.sys(async (q) => {
      const eski = await profilOku(q, me.userId);
      if (eski?.durum === 'askida') throw new ForbiddenException('Hesabınız pazarda askıya alındı');
      // Çiftçi kendiliğinden onaylı. Esnaf/bayi: tür, vergi no ya da işletme adı değişirse yeniden onay.
      const ayni =
        eski &&
        eski.rol === b.rol &&
        eski.vergiNo === (b.vergiNo ?? null) &&
        eski.isletmeAdi === (b.isletmeAdi ?? null);
      const durum = b.rol === 'ciftci' ? 'onayli' : ayni ? eski.durum : 'onay-bekliyor';
      await q.query(
        `INSERT INTO pazar_profiller(user_id, rol, isletme_adi, vergi_no, province, district, durum, kvkk_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7, now())
         ON CONFLICT (user_id) DO UPDATE SET rol = EXCLUDED.rol, isletme_adi = EXCLUDED.isletme_adi,
           vergi_no = EXCLUDED.vergi_no, province = EXCLUDED.province, district = EXCLUDED.district,
           durum = EXCLUDED.durum`,
        [
          me.userId,
          b.rol,
          b.rol === 'ciftci' ? (b.isletmeAdi ?? null) : b.isletmeAdi,
          b.rol === 'ciftci' ? null : b.vergiNo,
          b.province,
          b.district ?? null,
          durum,
        ],
      );
      return profilOku(q, me.userId);
    });
  }

  // ---------------------------------------------------------------- yönetici onayı

  @Get('yonetim/basvurular')
  @Roles('admin')
  @RequireMfa()
  basvurular() {
    return this.sys((q) =>
      q.query(
        `SELECT p.user_id AS "userId", p.rol, p.isletme_adi AS "isletmeAdi", p.vergi_no AS "vergiNo",
                p.province, p.district, p.durum, p.created_at AS "createdAt"
         FROM pazar_profiller p WHERE p.rol <> 'ciftci' ORDER BY (p.durum = 'onay-bekliyor') DESC, p.created_at`,
      ),
    );
  }

  @Post('yonetim/:userId/durum')
  @Roles('admin')
  @RequireMfa()
  @HttpCode(200)
  async durumDegistir(@Param('userId') userId: string, @Body() body: unknown) {
    const id = parse(uuid, userId);
    const b = parse(durumSema, body);
    const [r] = await this.sys((q) =>
      q.query<{ userId: string }>(
        `UPDATE pazar_profiller SET durum = $2 WHERE user_id = $1 RETURNING user_id AS "userId"`,
        [id, b.durum],
      ),
    );
    if (!r) throw new NotFoundException('Profil bulunamadı');
    if (b.durum === 'onayli')
      await this.bildir(id, 'Pusula Pazar', 'İşletme hesabınız onaylandı.', `pazar-onay:${id}`, {
        kind: 'pazar-onay',
      });
    return { userId: id, durum: b.durum };
  }

  // ---------------------------------------------------------------- talepler (Yerel Ürün Köprüsü)

  @Post('talepler')
  @HttpCode(201)
  async talepAc(@Me() me: Principal, @Body() body: unknown) {
    const b = parse(talepSema, body);
    const bugun = trToday(this.now());
    const gun = (Date.parse(b.sonTarih) - Date.parse(bugun)) / 86_400_000;
    if (!(gun >= 0 && gun <= 60))
      throw new BadRequestException('Son tarih bugünden en fazla 60 gün sonrası olabilir');
    const { talep, hedefler, urun } = await this.sys(async (q) => {
      const p = await this.onayliProfil(q, me, ['esnaf']);
      const [c] = await q.query<{ ad: string }>('SELECT name_tr AS ad FROM crops WHERE id = $1', [
        b.cropId,
      ]);
      if (!c) throw new BadRequestException('Ürün bulunamadı');
      const [t] = await q.query<{ id: string }>(
        `INSERT INTO pazar_talepler(esnaf_id, crop_id, miktar_kg, son_tarih, fiyat_tl_kg, aciklama, province, district)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [
          me.userId,
          b.cropId,
          b.miktarKg,
          b.sonTarih,
          b.fiyatTlKg ?? null,
          b.aciklama || null,
          p.province,
          p.district,
        ],
      );
      // Eşleşme: aynı ilde o ürünü yetiştiren, bildirimi açık çiftçiler; aynı ilçe önce (en çok 200).
      const h = await q.query<{ u: string }>(
        `SELECT f.owner_id AS u FROM fields f
         WHERE lower(f.province) = lower($1) AND f.crop_id = $2 AND f.owner_id <> $3
           AND EXISTS (SELECT 1 FROM push_tokens t WHERE t.user_id = f.owner_id)
         GROUP BY f.owner_id
         ORDER BY bool_or(lower(coalesce(f.district, '')) = lower(coalesce($4, ''))) DESC
         LIMIT 200`,
        [p.province, b.cropId, me.userId, p.district ?? ''],
      );
      return { talep: t!, hedefler: h.map((r) => r.u), urun: c.ad };
    });
    for (const u of hedefler)
      await this.bildir(
        u,
        `Bölgenizde ${urun} talebi`,
        `${Math.round(b.miktarKg).toLocaleString('tr-TR')} kg ${urun} aranıyor. Pusula Pazar'da teklif verin.`,
        `pazar-talep:${talep.id}`,
        { kind: 'pazar-talep', talepId: talep.id },
      );
    return { id: talep.id, bildirilen: hedefler.length };
  }

  @Get('talepler')
  async talepler(@Me() me: Principal) {
    const bugun = trToday(this.now());
    return this.sys(async (q) => {
      const p = await profilOku(q, me.userId);
      const benim = await q.query(
        `SELECT t.id, t.crop_id AS "cropId", c.name_tr AS "urun", t.miktar_kg AS "miktarKg",
                t.son_tarih::text AS "sonTarih", t.fiyat_tl_kg::float8 AS "fiyatTlKg", t.aciklama,
                t.province, t.district, t.durum, t.created_at AS "createdAt",
                (SELECT count(*)::int FROM pazar_sohbetler s WHERE s.talep_id = t.id) AS "teklifSayisi"
         FROM pazar_talepler t JOIN crops c ON c.id = t.crop_id
         WHERE t.esnaf_id = $1 ORDER BY t.created_at DESC LIMIT 50`,
        [me.userId],
      );
      // Bölge akışı: tarlalarımın illeri + profil ili; benim ürünlerim ve aynı ilçe önde.
      const tarlalar = await q.query<{
        province: string | null;
        district: string | null;
        cropId: string | null;
      }>(`SELECT province, district, crop_id AS "cropId" FROM fields WHERE owner_id = $1`, [
        me.userId,
      ]);
      const iller = [
        ...new Set(
          [p?.province, ...tarlalar.map((t) => t.province)]
            .filter((x): x is string => !!x)
            .map((x) => x.toLocaleLowerCase('tr')),
        ),
      ];
      const satirlar = iller.length
        ? await q.query<TalepSatiri & { esnafId: string }>(
            `SELECT t.id, t.esnaf_id AS "esnafId", t.crop_id AS "cropId", c.name_tr AS "urun",
                    t.miktar_kg AS "miktarKg", t.son_tarih::text AS "sonTarih",
                    t.fiyat_tl_kg::float8 AS "fiyatTlKg", t.aciklama, t.province, t.district,
                    t.created_at AS "createdAt", ${GORUNEN_AD} AS "esnafAdi",
                    (SELECT s.id FROM pazar_sohbetler s WHERE s.talep_id = t.id AND s.satici_id = $1) AS "sohbetId"
             FROM pazar_talepler t JOIN crops c ON c.id = t.crop_id
             JOIN users u ON u.id = t.esnaf_id LEFT JOIN pazar_profiller p ON p.user_id = t.esnaf_id
             WHERE t.durum = 'acik' AND t.son_tarih >= $2::date AND t.esnaf_id <> $1
               AND lower(t.province) = ANY($3::text[])
             ORDER BY t.created_at DESC LIMIT 200`,
            [me.userId, bugun, iller],
          )
        : [];
      const p2 = await puanlar(q, [...new Set(satirlar.map((s) => s.esnafId))]);
      const bolge = siralaTalepler(satirlar, {
        urunler: new Set(tarlalar.map((t) => t.cropId).filter((x): x is string => !!x)),
        ilceler: new Set(
          [p?.district, ...tarlalar.map((t) => t.district)]
            .filter((x): x is string => !!x)
            .map((x) => x.toLocaleLowerCase('tr')),
        ),
      }).map(({ esnafId, ...s }) => ({ ...s, esnafPuan: puanOf(p2, esnafId) }));
      return { benim, bolge };
    });
  }

  @Post('talepler/:id/kapat')
  @HttpCode(200)
  async talepKapat(@Me() me: Principal, @Param('id') id: string) {
    const tid = parse(uuid, id);
    const [r] = await this.sys((q) =>
      q.query<{ id: string }>(
        `UPDATE pazar_talepler SET durum = 'kapandi' WHERE id = $1 AND esnaf_id = $2 AND durum <> 'kapandi'
         RETURNING id`,
        [tid, me.userId],
      ),
    );
    if (!r) throw new NotFoundException('Talep bulunamadı');
    return { id: tid, durum: 'kapandi' };
  }

  /** Çiftçi talebe ilgi gösterir: sohbet açılır (varsa aynısı döner), isteğe bağlı ilk mesaj gider. */
  @Post('talepler/:id/ilgi')
  @HttpCode(200)
  async talepIlgi(@Me() me: Principal, @Param('id') id: string, @Body() body: unknown) {
    const tid = parse(uuid, id);
    const b = parse(ilgiSema, body ?? {});
    const sonuc = await this.sys(async (q) => {
      await this.onayliProfil(q, me, ['ciftci', 'bayi']);
      const [t] = await q.query<{ esnafId: string; durum: string; urun: string }>(
        `SELECT t.esnaf_id AS "esnafId", t.durum, c.name_tr AS urun
         FROM pazar_talepler t JOIN crops c ON c.id = t.crop_id WHERE t.id = $1`,
        [tid],
      );
      if (!t) throw new NotFoundException('Talep bulunamadı');
      if (t.esnafId === me.userId)
        throw new BadRequestException('Kendi talebinize teklif veremezsiniz');
      if (t.durum !== 'acik') throw new BadRequestException('Bu talep artık açık değil');
      const [s] = await q.query<{ id: string }>(
        `INSERT INTO pazar_sohbetler(talep_id, alici_id, satici_id) VALUES ($1,$2,$3)
         ON CONFLICT (talep_id, satici_id) DO UPDATE SET talep_id = EXCLUDED.talep_id RETURNING id`,
        [tid, t.esnafId, me.userId],
      );
      return { sohbetId: s!.id, karsi: t.esnafId, konu: `${t.urun} talebi` };
    });
    if (b.metin) await this.mesajGonder(me, sonuc.sohbetId, { metin: b.metin });
    return { sohbetId: sonuc.sohbetId };
  }

  // ---------------------------------------------------------------- ilanlar (İlan Pazarı)

  @Post('ilanlar')
  @HttpCode(201)
  async ilanVer(@Me() me: Principal, @Body() body: unknown) {
    const b = parse(ilanSema, body);
    return this.sys(async (q) => {
      const p = await this.onayliProfil(q, me, ['ciftci', 'bayi']);
      const [{ n }] = (await q.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM pazar_ilanlar WHERE sahip_id = $1 AND aktif`,
        [me.userId],
      )) as [{ n: number }];
      // Kötüye kullanım sınırı: çiftçi 10, bayi 200 aktif ilan.
      if (n >= (p.rol === 'bayi' ? 200 : 10))
        throw new BadRequestException('Aktif ilan sınırına ulaştınız; eski bir ilanı kaldırın');
      const [r] = await q.query<{ id: string }>(
        `INSERT INTO pazar_ilanlar(sahip_id, kategori, baslik, aciklama, fiyat_tl, durum_urun, province, district)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [
          me.userId,
          b.kategori,
          b.baslik,
          b.aciklama,
          b.fiyatTl,
          b.durumUrun,
          p.province,
          p.district,
        ],
      );
      return { id: r!.id };
    });
  }

  @Get('ilanlar')
  async ilanlar(@Me() me: Principal, @Query() query: unknown) {
    const f = parse(ilanListeSema, query);
    return this.sys(async (q) => {
      const rows = await q.query<{ sahipId: string }>(
        `SELECT i.id, i.sahip_id AS "sahipId", i.kategori, i.baslik, i.fiyat_tl::float8 AS "fiyatTl",
                i.durum_urun AS "durumUrun", i.province, i.district, i.created_at AS "createdAt",
                ${GORUNEN_AD} AS "sahipAdi", p.rol AS "sahipRol", (i.sahip_id = $1) AS "benim"
         FROM pazar_ilanlar i JOIN users u ON u.id = i.sahip_id
         LEFT JOIN pazar_profiller p ON p.user_id = i.sahip_id
         WHERE i.aktif AND coalesce(p.durum, 'onayli') <> 'askida'
           AND ($2::text IS NULL OR i.kategori = $2)
           AND ($3::text IS NULL OR lower(i.province) = lower($3))
           AND ($4::text IS NULL OR i.baslik ILIKE '%' || $4 || '%' OR i.aciklama ILIKE '%' || $4 || '%')
           AND ($5::text IS NULL OR i.durum_urun = $5)
         ORDER BY i.created_at DESC LIMIT 100`,
        [
          me.userId,
          f.kategori ?? null,
          f.il ?? null,
          f.q ? f.q.replace(/[%_\\]/g, (m) => '\\' + m) : null,
          f.durumUrun ?? null,
        ],
      );
      const pm = await puanlar(q, [...new Set(rows.map((r) => r.sahipId))]);
      return rows.map(({ sahipId, ...r }) => ({ ...r, sahipPuan: puanOf(pm, sahipId) }));
    });
  }

  @Get('ilanlar/:id')
  async ilan(@Me() me: Principal, @Param('id') id: string) {
    const iid = parse(uuid, id);
    return this.sys(async (q) => {
      const [r] = await q.query<{ sahipId: string; aktif: boolean }>(
        `SELECT i.id, i.sahip_id AS "sahipId", i.kategori, i.baslik, i.aciklama, i.fiyat_tl::float8 AS "fiyatTl",
                i.durum_urun AS "durumUrun", i.province, i.district, i.aktif, i.created_at AS "createdAt",
                ${GORUNEN_AD} AS "sahipAdi", p.rol AS "sahipRol", (i.sahip_id = $2) AS "benim",
                (SELECT s.id FROM pazar_sohbetler s WHERE s.ilan_id = i.id AND s.alici_id = $2) AS "sohbetId"
         FROM pazar_ilanlar i JOIN users u ON u.id = i.sahip_id
         LEFT JOIN pazar_profiller p ON p.user_id = i.sahip_id WHERE i.id = $1`,
        [iid, me.userId],
      );
      if (!r || (!r.aktif && r.sahipId !== me.userId))
        throw new NotFoundException('İlan bulunamadı');
      const { sahipId, ...rest } = r;
      return { ...rest, sahipPuan: puanOf(await puanlar(q, [sahipId]), sahipId) };
    });
  }

  @Post('ilanlar/:id/kaldir')
  @HttpCode(200)
  async ilanKaldir(@Me() me: Principal, @Param('id') id: string) {
    const iid = parse(uuid, id);
    const [r] = await this.sys((q) =>
      q.query<{ id: string }>(
        `UPDATE pazar_ilanlar SET aktif = false WHERE id = $1 AND sahip_id = $2 RETURNING id`,
        [iid, me.userId],
      ),
    );
    if (!r) throw new NotFoundException('İlan bulunamadı');
    return { id: iid, aktif: false };
  }

  @Post('ilanlar/:id/ilgi')
  @HttpCode(200)
  async ilanIlgi(@Me() me: Principal, @Param('id') id: string, @Body() body: unknown) {
    const iid = parse(uuid, id);
    const b = parse(ilgiSema, body ?? {});
    const sohbetId = await this.sys(async (q) => {
      await this.onayliProfil(q, me);
      const [i] = await q.query<{ sahipId: string; aktif: boolean }>(
        `SELECT sahip_id AS "sahipId", aktif FROM pazar_ilanlar WHERE id = $1`,
        [iid],
      );
      if (!i || !i.aktif) throw new NotFoundException('İlan bulunamadı');
      if (i.sahipId === me.userId)
        throw new BadRequestException('Kendi ilanınıza mesaj atamazsınız');
      const [s] = await q.query<{ id: string }>(
        `INSERT INTO pazar_sohbetler(ilan_id, alici_id, satici_id) VALUES ($1,$2,$3)
         ON CONFLICT (ilan_id, alici_id) DO UPDATE SET ilan_id = EXCLUDED.ilan_id RETURNING id`,
        [iid, me.userId, i.sahipId],
      );
      return s!.id;
    });
    if (b.metin) await this.mesajGonder(me, sohbetId, { metin: b.metin });
    return { sohbetId };
  }

  // ---------------------------------------------------------------- sohbetler

  @Get('sohbetler')
  sohbetler(@Me() me: Principal) {
    return this.sys((q) =>
      q.query(
        `SELECT s.id, s.talep_id AS "talepId", s.ilan_id AS "ilanId",
                CASE WHEN s.alici_id = $1 THEN 'alici' ELSE 'satici' END AS "benimRolum",
                coalesce(kp.isletme_adi, ku.display_name, 'Çiftçi') AS "karsiAd",
                coalesce(i.baslik, c.name_tr || ' talebi') AS "konu",
                (SELECT m.metin FROM pazar_mesajlar m WHERE m.sohbet_id = s.id ORDER BY m.id DESC LIMIT 1) AS "sonMesaj",
                (SELECT count(*)::int FROM pazar_mesajlar m WHERE m.sohbet_id = s.id AND m.gonderen_id <> $1 AND NOT m.okundu) AS "okunmamis",
                s.anlasma_at IS NOT NULL AS "anlasildi", s.son_mesaj_at AS "sonMesajAt"
         FROM pazar_sohbetler s
         JOIN users ku ON ku.id = CASE WHEN s.alici_id = $1 THEN s.satici_id ELSE s.alici_id END
         LEFT JOIN pazar_profiller kp ON kp.user_id = ku.id
         LEFT JOIN pazar_ilanlar i ON i.id = s.ilan_id
         LEFT JOIN pazar_talepler t ON t.id = s.talep_id LEFT JOIN crops c ON c.id = t.crop_id
         WHERE $1 IN (s.alici_id, s.satici_id)
         ORDER BY s.son_mesaj_at DESC LIMIT 100`,
        [me.userId],
      ),
    );
  }

  /** Katılımcı değilse 404 (sohbetin varlığı sızmasın). */
  private async sohbetOku(q: Queryable, me: Principal, id: string) {
    const [s] = await q.query<{
      id: string;
      talepId: string | null;
      ilanId: string | null;
      aliciId: string;
      saticiId: string;
      anlasmaFiyat: number | null;
      anlasmaMiktar: number | null;
      anlasmaAt: string | null;
    }>(
      `SELECT id, talep_id AS "talepId", ilan_id AS "ilanId", alici_id AS "aliciId", satici_id AS "saticiId",
              anlasma_fiyat::float8 AS "anlasmaFiyat", anlasma_miktar AS "anlasmaMiktar", anlasma_at AS "anlasmaAt"
       FROM pazar_sohbetler WHERE id = $1 AND $2 IN (alici_id, satici_id)`,
      [id, me.userId],
    );
    if (!s) throw new NotFoundException('Sohbet bulunamadı');
    return s;
  }

  @Get('sohbetler/:id')
  async sohbet(@Me() me: Principal, @Param('id') id: string) {
    const sid = parse(uuid, id);
    return this.sys(async (q) => {
      const s = await this.sohbetOku(q, me, sid);
      const karsiId = s.aliciId === me.userId ? s.saticiId : s.aliciId;
      await q.query(
        `UPDATE pazar_mesajlar SET okundu = true WHERE sohbet_id = $1 AND gonderen_id <> $2 AND NOT okundu`,
        [sid, me.userId],
      );
      const [karsi] = await q.query<{ ad: string; rol: string | null }>(
        `SELECT ${GORUNEN_AD} AS ad, p.rol FROM users u LEFT JOIN pazar_profiller p ON p.user_id = u.id
         WHERE u.id = $1`,
        [karsiId],
      );
      const [konu] = s.talepId
        ? await q.query(
            `SELECT 'talep' AS tur, t.id, c.name_tr AS baslik, t.miktar_kg AS "miktarKg",
                    t.fiyat_tl_kg::float8 AS "fiyatTlKg", t.son_tarih::text AS "sonTarih", t.durum
             FROM pazar_talepler t JOIN crops c ON c.id = t.crop_id WHERE t.id = $1`,
            [s.talepId],
          )
        : await q.query(
            `SELECT 'ilan' AS tur, id, baslik, fiyat_tl::float8 AS "fiyatTl", aktif FROM pazar_ilanlar WHERE id = $1`,
            [s.ilanId],
          );
      const mesajlar = await q.query<{ gonderenId: string }>(
        `SELECT id::int AS id, gonderen_id AS "gonderenId", metin, teklif_fiyat::float8 AS "teklifFiyat",
                teklif_miktar AS "teklifMiktar", created_at AS "createdAt"
         FROM pazar_mesajlar WHERE sohbet_id = $1 ORDER BY id LIMIT 500`,
        [sid],
      );
      const [benimPuanim] = await q.query<{ puan: number }>(
        `SELECT puan FROM pazar_puanlar WHERE sohbet_id = $1 AND veren_id = $2`,
        [sid, me.userId],
      );
      return {
        id: s.id,
        benimRolum: s.aliciId === me.userId ? 'alici' : 'satici',
        karsi: {
          ad: karsi?.ad ?? 'Kullanıcı',
          rol: karsi?.rol ?? null,
          puan: puanOf(await puanlar(q, [karsiId]), karsiId),
        },
        konu,
        anlasma: s.anlasmaAt
          ? { fiyat: s.anlasmaFiyat, miktar: s.anlasmaMiktar, tarih: s.anlasmaAt }
          : null,
        benimPuanim: benimPuanim?.puan ?? null,
        mesajlar: mesajlar.map(({ gonderenId, ...m }) => ({
          ...m,
          benim: gonderenId === me.userId,
        })),
      };
    });
  }

  @Post('sohbetler/:id/mesaj')
  @HttpCode(201)
  async mesaj(@Me() me: Principal, @Param('id') id: string, @Body() body: unknown) {
    return this.mesajGonder(me, parse(uuid, id), parse(mesajSema, body));
  }

  private async mesajGonder(
    me: Principal,
    sid: string,
    m: { metin: string; teklifFiyat?: number | null; teklifMiktar?: number | null },
  ) {
    const { mesajId, karsiId } = await this.sys(async (q) => {
      const p = await profilOku(q, me.userId);
      if (p?.durum === 'askida') throw new ForbiddenException('Hesabınız pazarda askıya alındı');
      const s = await this.sohbetOku(q, me, sid);
      if (s.anlasmaAt && m.teklifFiyat)
        throw new BadRequestException('Bu sohbette anlaşma yapıldı; yeni teklif verilemez');
      const [r] = await q.query<{ id: number }>(
        `INSERT INTO pazar_mesajlar(sohbet_id, gonderen_id, metin, teklif_fiyat, teklif_miktar)
         VALUES ($1,$2,$3,$4,$5) RETURNING id::int AS id`,
        [sid, me.userId, m.metin, m.teklifFiyat ?? null, m.teklifMiktar ?? null],
      );
      await q.query(`UPDATE pazar_sohbetler SET son_mesaj_at = now() WHERE id = $1`, [sid]);
      return { mesajId: r!.id, karsiId: s.aliciId === me.userId ? s.saticiId : s.aliciId };
    });
    await this.bildir(
      karsiId,
      m.teklifFiyat ? 'Pusula Pazar: yeni teklif' : 'Pusula Pazar: yeni mesaj',
      m.metin.length > 90 ? m.metin.slice(0, 87) + '...' : m.metin,
      `pazar-mesaj:${mesajId}`,
      { kind: 'pazar-mesaj', sohbetId: sid },
    );
    return { id: mesajId };
  }

  /** Karşı tarafın son teklifini kabul: anlaşma yazılır. Talep miktarı karşılandıysa talep "anlaşıldı" olur. */
  @Post('sohbetler/:id/kabul')
  @HttpCode(200)
  async kabul(@Me() me: Principal, @Param('id') id: string, @Body() body: unknown) {
    const sid = parse(uuid, id);
    const b = parse(kabulSema, body);
    const sonuc = await this.sys(async (q) => {
      const s = await this.sohbetOku(q, me, sid);
      const teklifler = await q.query<{
        id: number;
        gonderenId: string;
        fiyat: number;
        miktar: number | null;
      }>(
        `SELECT id::int AS id, gonderen_id AS "gonderenId", teklif_fiyat::float8 AS fiyat, teklif_miktar AS miktar
         FROM pazar_mesajlar WHERE sohbet_id = $1 AND teklif_fiyat IS NOT NULL ORDER BY id`,
        [sid],
      );
      const karar = teklifKabulEdilebilir(teklifler, b.mesajId, me.userId, !!s.anlasmaAt);
      if (!karar.ok) throw new BadRequestException(karar.neden);
      const t = karar.teklif;
      await q.query(
        `UPDATE pazar_sohbetler SET anlasma_fiyat = $2, anlasma_miktar = $3, anlasma_at = now() WHERE id = $1`,
        [sid, t.fiyat, t.miktar],
      );
      if (s.talepId && t.miktar)
        await q.query(
          `UPDATE pazar_talepler SET durum = 'anlasildi'
           WHERE id = $1 AND durum = 'acik' AND miktar_kg <= (
             SELECT coalesce(sum(anlasma_miktar), 0) FROM pazar_sohbetler WHERE talep_id = $1)`,
          [s.talepId],
        );
      await q.query(`INSERT INTO pazar_mesajlar(sohbet_id, gonderen_id, metin) VALUES ($1,$2,$3)`, [
        sid,
        me.userId,
        'Teklifi kabul ettim.',
      ]);
      return { karsiId: t.gonderenId, fiyat: t.fiyat, miktar: t.miktar };
    });
    await this.bildir(
      sonuc.karsiId,
      'Pusula Pazar: teklifiniz kabul edildi',
      'Teslimat ayrıntılarını mesajla kararlaştırın.',
      `pazar-kabul:${sid}`,
      { kind: 'pazar-mesaj', sohbetId: sid },
    );
    return { fiyat: sonuc.fiyat, miktar: sonuc.miktar };
  }

  @Post('sohbetler/:id/puan')
  @HttpCode(200)
  async puanVer(@Me() me: Principal, @Param('id') id: string, @Body() body: unknown) {
    const sid = parse(uuid, id);
    const b = parse(puanSema, body);
    return this.sys(async (q) => {
      const s = await this.sohbetOku(q, me, sid);
      if (!s.anlasmaAt) throw new BadRequestException('Puan, anlaşmadan sonra verilebilir');
      const alan = s.aliciId === me.userId ? s.saticiId : s.aliciId;
      await q.query(
        `INSERT INTO pazar_puanlar(sohbet_id, veren_id, alan_id, puan, yorum) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (sohbet_id, veren_id) DO UPDATE SET puan = EXCLUDED.puan, yorum = EXCLUDED.yorum`,
        [sid, me.userId, alan, b.puan, b.yorum || null],
      );
      return { puan: b.puan };
    });
  }
}
