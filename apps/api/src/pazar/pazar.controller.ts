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
  Delete,
  HttpException,
  HttpStatus,
  StreamableFile,
} from '@nestjs/common';
import { EventEmitter } from 'node:events';
import type { NotificationQueue } from '@tarim/workers';
import { z } from 'zod';
import { Me, parse, RequireMfa, Roles } from '../auth/access';
import { trToday } from '../controllers.g4';
import { DataService } from '../data.service';
import type { Principal, Queryable } from '../db/db';
import { PLACES } from '../controllers.g2';
import type { Places } from '../places';
import { CLOCK, NOTIFY_QUEUE } from '../weather/tokens';
import { cepTelefonu } from '@tarim/schemas';
import {
  aramaCoz,
  fiyatDegisimi,
  fotoCoz,
  oneriPuani,
  SURELER,
  sureBaslangic,
  siralaTalepler,
  TELEFON_GIBI,
  teklifKabulEdilebilir,
  type TalepSatiri,
} from './kurallar';

/**
 * Pusula Pazar (G39). Ayrı uygulama, Tarım Pusula hesabıyla girilir. Bütün pazar tabloları yalnız sistem
 * bağlamında okunur/yazılır; kimin neyi görebileceği bu dosyada açıkça süzülür (bkz. 0030_pusula_pazar.sql).
 * Hesap telefonu karşı tarafa hiçbir uçta verilmez; iletişim uygulama içi mesajla olur. İlan sahibi isterse
 * ilana kendi yazdığı numarayı açıkça ekler (G44; kendi beyanı ve onayıyla).
 * Uygulama ödemeye aracılık etmez (bu evrede): anlaşma kaydı yalnız iki tarafın beyanıdır.
 */

const uuid = z.string().uuid();
const tarih = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const il = z.string().trim().min(2).max(40);

const profilSema = z
  .object({
    rol: z.enum(['ciftci', 'esnaf', 'bayi']),
    isletmeAdi: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .refine((s) => !TELEFON_GIBI.test(s), 'İşletme adına telefon numarası yazmayın')
      .nullish(),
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
  /** İsteğe bağlı: sahibi yazar ve ilanda açık görünmesini kabul eder (G44). */
  telefon: z
    .string()
    .nullish()
    .transform((s, ctx) => {
      if (!s?.trim()) return null;
      const t = cepTelefonu(s);
      if (!t)
        ctx.addIssue({ code: 'custom', message: 'Cep telefonunu 05xx xxx xx xx biçiminde yazın' });
      return t;
    }),
});

const sayiSorgu = z.coerce.number().nonnegative().max(999_999_999).optional();
const ilanListeSema = z.object({
  kategori: z.enum(ILAN_KATEGORILERI).optional(),
  il: il.optional(),
  ilce: il.optional(),
  q: z.string().trim().max(60).optional(),
  durumUrun: z.enum(['sifir', 'ikinci-el']).optional(),
  fiyatMin: sayiSorgu,
  fiyatMax: sayiSorgu,
  sure: z.enum(Object.keys(SURELER) as [keyof typeof SURELER]).optional(),
});
const fiyatSema = z.object({ fiyatTl: z.number().positive().max(999_999_999) });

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
const fotoSema = z.object({
  mime: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  veri: z.string().min(100).max(820_000),
});
const siraSema = z.coerce.number().int().min(0).max(2);
const sikayetSema = z.object({
  hedefTur: z.enum(['ilan', 'talep', 'sohbet', 'hizmet', 'kiralik']),
  hedefId: uuid,
  neden: z.enum(['dolandiricilik', 'uygunsuz', 'yaniltici', 'taciz', 'diger']),
  aciklama: z.string().trim().max(500).nullish(),
});
const bekleSema = z.object({ son: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER) });

/** Uzun yoklama: yeni mesaj gelince bekleyen istek hemen döner (tek sunucu örneği; çok örnekte süre dolunca döner). */
export const BEKLEME_MS = 25_000;
const mesajOlayi = new EventEmitter();
mesajOlayi.setMaxListeners(0);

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

/** Görünen ad: telefon numarasına benzeyen ad (kayıtta serbest metin) karşı tarafa hiç gösterilmez. */
const adSql = (p: string, u: string) =>
  `coalesce(${p}.isletme_adi, CASE WHEN ${u}.display_name ~ '[0-9]{3}' THEN NULL ELSE ${u}.display_name END, 'Çiftçi')`;
const GORUNEN_AD = adSql('p', 'u');
/** Liste kartı sütunları ($1 = bakan kişi). */
const ILAN_OZET = `i.id, i.sahip_id AS "sahipId", i.kategori, i.baslik, i.fiyat_tl::float8 AS "fiyatTl",
  i.durum_urun AS "durumUrun", i.province, i.district, i.created_at AS "createdAt", i.ilan_no::int AS "ilanNo",
  i.goruntulenme, ${GORUNEN_AD} AS "sahipAdi", p.rol AS "sahipRol", (i.sahip_id = $1) AS "benim",
  EXISTS (SELECT 1 FROM pazar_favoriler fv2 WHERE fv2.ilan_id = i.id AND fv2.user_id = $1) AS "favoride",
  (SELECT min(f.sira)::int FROM pazar_ilan_fotolar f WHERE f.ilan_id = i.id) AS "kapakFoto"`;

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
    @Inject(PLACES) private readonly places: Places,
  ) {}

  /** Verilen (il, ilçe) çiftlerinin komşu ilçeleri (60 km), çiftlerin kendisi hariç. */
  private komsular(ciftler: { il: string; ilce: string | null }[]) {
    const anahtar = (a: string, b: string) =>
      `${a.toLocaleLowerCase('tr')}|${b.toLocaleLowerCase('tr')}`;
    const kendi = new Set(ciftler.filter((c) => c.ilce).map((c) => anahtar(c.il, c.ilce!)));
    const out = new Map<string, { il: string; ilce: string }>();
    for (const c of ciftler) {
      if (!c.ilce) continue;
      for (const k of this.places.komsuIlceler(c.il, c.ilce)) {
        const a = anahtar(k.province, k.district);
        if (!kendi.has(a)) out.set(a, { il: k.province, ilce: k.district });
      }
    }
    return [...out.values()];
  }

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

  /** Kişi başına kötüye kullanım sınırı (veritabanından sayılır; sunucu örneğinden bağımsız). */
  private async sinir(q: Queryable, sql: string, userId: string, azami: number, mesaj: string) {
    const [{ n }] = (await q.query<{ n: number }>(sql, [userId])) as [{ n: number }];
    if (n >= azami) throw new HttpException(mesaj, HttpStatus.TOO_MANY_REQUESTS);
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
      // Aynı vergi numarasıyla ikinci işletme hesabı açılmaz (onay bu bilgiye dayanır).
      if (b.rol !== 'ciftci' && b.vergiNo) {
        const [baska] = await q.query(
          `SELECT 1 FROM pazar_profiller WHERE vergi_no = $1 AND user_id <> $2`,
          [b.vergiNo, me.userId],
        );
        if (baska)
          throw new BadRequestException(
            'Bu vergi numarası başka bir hesapta kayıtlı. Sorun varsa bize yazın.',
          );
      }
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
      await this.sinir(
        q,
        `SELECT count(*)::int AS n FROM pazar_talepler WHERE esnaf_id = $1 AND created_at > now() - interval '1 day'`,
        me.userId,
        10,
        'Günde en çok 10 talep açabilirsiniz',
      );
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
      // Eşleşme: aynı ilde ya da komşu ilçelerde (60 km) o ürünü yetiştiren, bildirimi açık çiftçiler;
      // aynı ilçe önce, sonra aynı il, sonra komşu ilçe (en çok 200).
      const k = this.komsular([{ il: p.province, ilce: p.district }]);
      const h = await q.query<{ u: string }>(
        `SELECT f.owner_id AS u FROM fields f
         WHERE f.crop_id = $2 AND f.owner_id <> $3
           AND (lower(f.province) = lower($1)
             OR (lower(f.province), lower(coalesce(f.district, ''))) IN
                (SELECT lower(a), lower(b) FROM unnest($5::text[], $6::text[]) AS x(a, b)))
           AND EXISTS (SELECT 1 FROM push_tokens t WHERE t.user_id = f.owner_id)
         GROUP BY f.owner_id
         ORDER BY bool_or(lower(f.province) = lower($1) AND lower(coalesce(f.district, '')) = lower(coalesce($4, ''))) DESC,
                  bool_or(lower(f.province) = lower($1)) DESC
         LIMIT 200`,
        [
          p.province,
          b.cropId,
          me.userId,
          p.district ?? '',
          k.map((x) => x.il),
          k.map((x) => x.ilce),
        ],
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
    // Az sayı (5'ten az) bölgedeki tek tek çiftçileri belli etmesin diye gizlenir.
    return { id: talep.id, bildirilen: hedefler.length >= 5 ? hedefler.length : null };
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
      const komsu = this.komsular([
        ...(p ? [{ il: p.province, ilce: p.district }] : []),
        ...tarlalar.filter((t) => t.province).map((t) => ({ il: t.province!, ilce: t.district })),
      ]);
      const satirlar = iller.length
        ? await q.query<TalepSatiri & { esnafId: string; province: string }>(
            `SELECT t.id, t.esnaf_id AS "esnafId", t.crop_id AS "cropId", c.name_tr AS "urun",
                    t.miktar_kg AS "miktarKg", t.son_tarih::text AS "sonTarih",
                    t.fiyat_tl_kg::float8 AS "fiyatTlKg", t.aciklama, t.province, t.district,
                    t.created_at AS "createdAt", ${GORUNEN_AD} AS "esnafAdi",
                    (SELECT s.id FROM pazar_sohbetler s WHERE s.talep_id = t.id AND s.satici_id = $1) AS "sohbetId"
             FROM pazar_talepler t JOIN crops c ON c.id = t.crop_id
             JOIN users u ON u.id = t.esnaf_id LEFT JOIN pazar_profiller p ON p.user_id = t.esnaf_id
             WHERE t.durum = 'acik' AND t.son_tarih >= $2::date AND t.esnaf_id <> $1
               AND (lower(t.province) = ANY($3::text[])
                 OR (lower(t.province), lower(coalesce(t.district, ''))) IN
                    (SELECT lower(a), lower(b) FROM unnest($4::text[], $5::text[]) AS x(a, b)))
             ORDER BY t.created_at DESC LIMIT 200`,
            [me.userId, bugun, iller, komsu.map((x) => x.il), komsu.map((x) => x.ilce)],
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
      }).map(({ esnafId, ...s }) => ({
        ...s,
        esnafPuan: puanOf(p2, esnafId),
        komsu: !iller.includes(s.province.toLocaleLowerCase('tr')),
      }));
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
      await this.sinir(
        q,
        `SELECT count(*)::int AS n FROM pazar_sohbetler WHERE (alici_id = $1 OR satici_id = $1)
           AND created_at > now() - interval '1 day'`,
        me.userId,
        50,
        'Bugün çok sayıda yeni görüşme açtınız; yarın tekrar deneyin',
      );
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
      // Eşzamanlı ilan vermede sınır aşılmasın: kişinin profil satırı kilitlenir.
      await q.query('SELECT 1 FROM pazar_profiller WHERE user_id = $1 FOR UPDATE', [me.userId]);
      const [{ n }] = (await q.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM pazar_ilanlar WHERE sahip_id = $1 AND aktif`,
        [me.userId],
      )) as [{ n: number }];
      // Kötüye kullanım sınırı: çiftçi 10, bayi 200 aktif ilan.
      if (n >= (p.rol === 'bayi' ? 200 : 10))
        throw new BadRequestException('Aktif ilan sınırına ulaştınız; eski bir ilanı kaldırın');
      const [r] = await q.query<{ id: string }>(
        `INSERT INTO pazar_ilanlar(sahip_id, kategori, baslik, aciklama, fiyat_tl, durum_urun, province, district, telefon)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id, ilan_no::int AS "ilanNo"`,
        [
          me.userId,
          b.kategori,
          b.baslik,
          b.aciklama,
          b.fiyatTl,
          b.durumUrun,
          p.province,
          p.district,
          b.telefon,
        ],
      );
      await q.query('INSERT INTO pazar_ilan_fiyatlar(ilan_id, fiyat_tl) VALUES ($1,$2)', [
        r!.id,
        b.fiyatTl,
      ]);
      return { id: r!.id, ilanNo: (r as unknown as { ilanNo: number }).ilanNo };
    });
  }

  @Get('ilanlar')
  async ilanlar(@Me() me: Principal, @Query() query: unknown) {
    const f = parse(ilanListeSema, query);
    const { ilanNo, kelime } = aramaCoz(f.q);
    return this.sys(async (q) => {
      const rows = await q.query<{ sahipId: string }>(
        `SELECT ${ILAN_OZET} FROM pazar_ilanlar i JOIN users u ON u.id = i.sahip_id
         LEFT JOIN pazar_profiller p ON p.user_id = i.sahip_id
         WHERE i.aktif AND i.satildi_at IS NULL AND coalesce(p.durum, 'onayli') <> 'askida'
           AND ($2::text IS NULL OR i.kategori = $2)
           AND ($3::text IS NULL OR lower(i.province) = lower($3))
           AND ($4::text IS NULL OR i.baslik ILIKE '%' || $4 || '%' OR i.aciklama ILIKE '%' || $4 || '%')
           AND ($5::text IS NULL OR i.durum_urun = $5)
           AND ($6::text IS NULL OR lower(i.district) = lower($6))
           AND ($7::numeric IS NULL OR i.fiyat_tl >= $7)
           AND ($8::numeric IS NULL OR i.fiyat_tl <= $8)
           AND ($9::timestamptz IS NULL OR i.created_at >= $9)
           AND ($10::bigint IS NULL OR i.ilan_no = $10)
         ORDER BY i.created_at DESC LIMIT 100`,
        [
          me.userId,
          f.kategori ?? null,
          f.il ?? null,
          kelime ? kelime.replace(/[%_\\]/g, (m) => '\\' + m) : null,
          f.durumUrun ?? null,
          f.ilce ?? null,
          f.fiyatMin ?? null,
          f.fiyatMax ?? null,
          sureBaslangic(f.sure, this.now()),
          ilanNo,
        ],
      );
      return this.puanEkle(q, rows);
    });
  }

  private async puanEkle(q: Queryable, rows: { sahipId: string }[]) {
    const pm = await puanlar(q, [...new Set(rows.map((r) => r.sahipId))]);
    return rows.map(({ sahipId, ...r }) => ({ ...r, sahipPuan: puanOf(pm, sahipId) }));
  }

  /**
   * "Sana önerilen" (G44): arazilerindeki ürünle ilgili, ilçesindeki ve ilindeki ilanlar; en çok 8.
   * Tüm ilanlar listesi bundan etkilenmez (çiftçi her ilde her ilana bakabilir).
   */
  @Get('ilanlar-oneri')
  async ilanOneri(@Me() me: Principal) {
    return this.sys(async (q) => {
      const tarlalar = await q.query<{
        cropId: string | null;
        ad: string | null;
        il: string | null;
        ilce: string | null;
      }>(
        `SELECT f.crop_id AS "cropId", c.name_tr AS ad, f.province AS il, f.district AS ilce
         FROM fields f LEFT JOIN crops c ON c.id = f.crop_id WHERE f.owner_id = $1`,
        [me.userId],
      );
      const p = await profilOku(q, me.userId);
      const ben = {
        urunler: tarlalar
          .filter((t) => t.cropId && t.ad)
          .map((t) => ({ id: t.cropId!, ad: t.ad! })),
        il: tarlalar.find((t) => t.il)?.il ?? p?.province ?? null,
        ilceler: new Set(
          [...tarlalar.map((t) => t.ilce), p?.district]
            .filter((x): x is string => !!x)
            .map((x) => x.toLocaleLowerCase('tr')),
        ),
      };
      const rows = await q.query<{
        sahipId: string;
        aciklama: string;
        province: string;
        district: string | null;
        baslik: string;
        benim: boolean;
      }>(
        `SELECT ${ILAN_OZET}, i.aciklama FROM pazar_ilanlar i JOIN users u ON u.id = i.sahip_id
         LEFT JOIN pazar_profiller p ON p.user_id = i.sahip_id
         WHERE i.aktif AND i.satildi_at IS NULL AND coalesce(p.durum, 'onayli') <> 'askida' AND i.sahip_id <> $1
         ORDER BY i.created_at DESC LIMIT 400`,
        [me.userId],
      );
      const secilen = rows
        .map((r) => ({ r, o: oneriPuani(r, ben) }))
        .filter((x) => x.o.puan > 0)
        .sort((a, b) => b.o.puan - a.o.puan)
        .slice(0, 8)
        .map(({ r, o }) => {
          // Liste kartında açıklama gönderilmez (yalnız öneri puanı için okundu).
          return { ...r, aciklama: undefined, neden: o.neden };
        });
      return this.puanEkle(q, secilen);
    });
  }

  @Get('favoriler')
  async favoriler(@Me() me: Principal) {
    return this.sys(async (q) =>
      this.puanEkle(
        q,
        await q.query<{ sahipId: string }>(
          `SELECT ${ILAN_OZET}, (i.satildi_at IS NOT NULL) AS satildi, i.aktif
           FROM pazar_favoriler fv JOIN pazar_ilanlar i ON i.id = fv.ilan_id
           JOIN users u ON u.id = i.sahip_id LEFT JOIN pazar_profiller p ON p.user_id = i.sahip_id
           WHERE fv.user_id = $1 ORDER BY fv.created_at DESC LIMIT 200`,
          [me.userId],
        ),
      ),
    );
  }

  @Get('ilanlar/:id')
  async ilan(@Me() me: Principal, @Param('id') id: string) {
    const iid = parse(uuid, id);
    return this.sys(async (q) => {
      // Görüntülenme: kişi başına günde bir; sahibin kendi bakışı sayılmaz.
      await q.query(
        `WITH y AS (
           INSERT INTO goruntulenmeler(tur, hedef, bakan, gun)
           SELECT 'ilan', i.id, $2, $3::date FROM pazar_ilanlar i WHERE i.id = $1 AND i.sahip_id <> $2 AND i.aktif
           ON CONFLICT DO NOTHING RETURNING hedef)
         UPDATE pazar_ilanlar SET goruntulenme = goruntulenme + 1 WHERE id IN (SELECT hedef FROM y)`,
        [iid, me.userId, trToday(this.now())],
      );
      const [r] = await q.query<{
        sahipId: string;
        aktif: boolean;
        benim: boolean;
        favoriSayisi?: number;
      }>(
        `SELECT i.id, i.sahip_id AS "sahipId", i.kategori, i.baslik, i.aciklama, i.fiyat_tl::float8 AS "fiyatTl",
                i.durum_urun AS "durumUrun", i.province, i.district, i.aktif, i.created_at AS "createdAt",
                i.ilan_no::int AS "ilanNo", i.telefon, i.satildi_at AS "satildiAt", i.goruntulenme,
                EXISTS (SELECT 1 FROM pazar_favoriler fv WHERE fv.ilan_id = i.id AND fv.user_id = $2) AS "favoride",
                (SELECT count(*)::int FROM pazar_favoriler fv WHERE fv.ilan_id = i.id) AS "favoriSayisi",
                coalesce((SELECT json_agg(json_build_object('fiyatTl', h.fiyat_tl::float8, 'tarih', h.created_at) ORDER BY h.id)
                          FROM pazar_ilan_fiyatlar h WHERE h.ilan_id = i.id), '[]') AS "fiyatGecmisi",
                ${GORUNEN_AD} AS "sahipAdi", p.rol AS "sahipRol", (i.sahip_id = $2) AS "benim",
                (SELECT s.id FROM pazar_sohbetler s WHERE s.ilan_id = i.id AND s.alici_id = $2) AS "sohbetId",
                coalesce((SELECT array_agg(f.sira ORDER BY f.sira)::int[] FROM pazar_ilan_fotolar f WHERE f.ilan_id = i.id), '{}') AS "fotolar"
         FROM pazar_ilanlar i JOIN users u ON u.id = i.sahip_id
         LEFT JOIN pazar_profiller p ON p.user_id = i.sahip_id WHERE i.id = $1`,
        [iid, me.userId],
      );
      if (!r || (!r.aktif && r.sahipId !== me.userId))
        throw new NotFoundException('İlan bulunamadı');
      const { sahipId, favoriSayisi, ...rest } = r;
      return {
        ...rest,
        // Kaç kişinin favoriye aldığını yalnız sahibi görür.
        favoriSayisi: r.benim ? favoriSayisi : null,
        sahipPuan: puanOf(await puanlar(q, [sahipId]), sahipId),
      };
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

  /** Favoriye alanlara bildirim (kişi başına bir kez; ilan sahibi hariç). */
  private async favoriBildir(
    q: Queryable,
    ilanId: string,
    baslik: string,
    govde: string,
    anahtar: string,
  ) {
    const kisiler = await q.query<{ userId: string }>(
      `SELECT fv.user_id AS "userId" FROM pazar_favoriler fv JOIN pazar_ilanlar i ON i.id = fv.ilan_id
       WHERE fv.ilan_id = $1 AND fv.user_id <> i.sahip_id`,
      [ilanId],
    );
    for (const k of kisiler)
      await this.bildir(k.userId, baslik, govde, `pazar-fav:${anahtar}:${k.userId}`, { ilanId });
    return kisiler.length;
  }

  /** Fiyat güncelle (yalnız sahibi). Geçmişe yazılır; favoriye alanlara düştü/arttı bildirimi gider. */
  @Put('ilanlar/:id/fiyat')
  async fiyatGuncelle(@Me() me: Principal, @Param('id') id: string, @Body() body: unknown) {
    const iid = parse(uuid, id);
    const b = parse(fiyatSema, body);
    return this.sys(async (q) => {
      const [i] = await q.query<{ fiyat: number; baslik: string }>(
        `SELECT fiyat_tl::float8 AS fiyat, baslik FROM pazar_ilanlar
         WHERE id = $1 AND sahip_id = $2 AND aktif AND satildi_at IS NULL FOR UPDATE`,
        [iid, me.userId],
      );
      if (!i) throw new NotFoundException('İlan bulunamadı');
      const d = fiyatDegisimi(i.fiyat, b.fiyatTl);
      if (!d) return { degisti: false, bildirilen: 0 };
      await q.query('UPDATE pazar_ilanlar SET fiyat_tl = $2, updated_at = now() WHERE id = $1', [
        iid,
        b.fiyatTl,
      ]);
      const [h] = await q.query<{ id: string }>(
        'INSERT INTO pazar_ilan_fiyatlar(ilan_id, fiyat_tl) VALUES ($1,$2) RETURNING id::text',
        [iid, b.fiyatTl],
      );
      const tl = (n: number) => `${n.toLocaleString('tr-TR')} TL`;
      const bildirilen = await this.favoriBildir(
        q,
        iid,
        d.yon === 'dustu' ? 'Favori ilanınızın fiyatı düştü' : 'Favori ilanınızın fiyatı arttı',
        `${i.baslik}: ${tl(i.fiyat)} → ${tl(b.fiyatTl)} (%${d.yuzde} ${d.yon === 'dustu' ? 'indirim' : 'artış'})`,
        `fiyat:${h!.id}`,
      );
      return { degisti: true, ...d, bildirilen };
    });
  }

  /** "Satıldı" işareti (yalnız sahibi): ilan listelerden çıkar, favoriye alanlara bildirim gider. */
  @Post('ilanlar/:id/satildi')
  @HttpCode(200)
  async satildi(@Me() me: Principal, @Param('id') id: string) {
    const iid = parse(uuid, id);
    return this.sys(async (q) => {
      const [i] = await q.query<{ baslik: string }>(
        `UPDATE pazar_ilanlar SET satildi_at = now(), updated_at = now()
         WHERE id = $1 AND sahip_id = $2 AND aktif AND satildi_at IS NULL RETURNING baslik`,
        [iid, me.userId],
      );
      if (!i) throw new NotFoundException('İlan bulunamadı');
      const bildirilen = await this.favoriBildir(
        q,
        iid,
        'Favori ilanınız satıldı',
        `${i.baslik} satıldı olarak işaretlendi.`,
        `satildi:${iid}`,
      );
      return { id: iid, satildi: true, bildirilen };
    });
  }

  @Post('ilanlar/:id/favori')
  @HttpCode(200)
  async favoriEkle(@Me() me: Principal, @Param('id') id: string) {
    const iid = parse(uuid, id);
    return this.sys(async (q) => {
      const [i] = await q.query('SELECT 1 FROM pazar_ilanlar WHERE id = $1 AND aktif', [iid]);
      if (!i) throw new NotFoundException('İlan bulunamadı');
      await this.sinir(
        q,
        'SELECT count(*)::int AS n FROM pazar_favoriler WHERE user_id = $1',
        me.userId,
        200,
        'En çok 200 favori ilan tutulur; eskilerden birini çıkarın',
      );
      await q.query(
        'INSERT INTO pazar_favoriler(user_id, ilan_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
        [me.userId, iid],
      );
      return { favoride: true };
    });
  }

  @Delete('ilanlar/:id/favori')
  async favoriCikar(@Me() me: Principal, @Param('id') id: string) {
    const iid = parse(uuid, id);
    await this.sys((q) =>
      q.query('DELETE FROM pazar_favoriler WHERE user_id = $1 AND ilan_id = $2', [me.userId, iid]),
    );
    return { favoride: false };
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
      await this.sinir(
        q,
        `SELECT count(*)::int AS n FROM pazar_sohbetler WHERE (alici_id = $1 OR satici_id = $1)
           AND created_at > now() - interval '1 day'`,
        me.userId,
        50,
        'Bugün çok sayıda yeni görüşme açtınız; yarın tekrar deneyin',
      );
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
                ${adSql('kp', 'ku')} AS "karsiAd",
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
  private async sohbetOku(q: Queryable, me: Principal, id: string, kilitle = false) {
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
       FROM pazar_sohbetler WHERE id = $1 AND $2 IN (alici_id, satici_id)${kilitle ? ' FOR UPDATE' : ''}`,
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
      const s = await this.sohbetOku(q, me, sid, true);
      await this.sinir(
        q,
        `SELECT count(*)::int AS n FROM pazar_mesajlar WHERE gonderen_id = $1 AND created_at > now() - interval '1 minute'`,
        me.userId,
        20,
        'Çok hızlı mesaj gönderiyorsunuz; biraz bekleyin',
      );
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
    mesajOlayi.emit(sid);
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
      // Aynı sohbette eşzamanlı kabul/teklif sıraya girer (çifte kabul ve eski teklifin kabulü olmaz).
      const s = await this.sohbetOku(q, me, sid, true);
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
      const yazildi = await q.query(
        `UPDATE pazar_sohbetler SET anlasma_fiyat = $2, anlasma_miktar = $3, anlasma_at = now()
         WHERE id = $1 AND anlasma_at IS NULL RETURNING id`,
        [sid, t.fiyat, t.miktar],
      );
      if (!yazildi.length) throw new BadRequestException('Bu sohbette zaten anlaşma yapıldı');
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
      await q.query(`UPDATE pazar_sohbetler SET son_mesaj_at = now() WHERE id = $1`, [sid]);
      return { karsiId: t.gonderenId, fiyat: t.fiyat, miktar: t.miktar };
    });
    mesajOlayi.emit(sid);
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

  // ---------------------------------------------------------------- ilan fotoğrafı

  @Put('ilanlar/:id/fotolar/:sira')
  @HttpCode(200)
  async fotoYukle(
    @Me() me: Principal,
    @Param('id') id: string,
    @Param('sira') siraP: string,
    @Body() body: unknown,
  ) {
    const iid = parse(uuid, id);
    const sira = parse(siraSema, siraP);
    const b = parse(fotoSema, body);
    const f = fotoCoz(b.mime, b.veri);
    if (!f.ok) throw new BadRequestException(f.neden);
    return this.sys(async (q) => {
      await this.onayliProfil(q, me);
      const [i] = await q.query(
        `SELECT 1 FROM pazar_ilanlar WHERE id = $1 AND sahip_id = $2 AND aktif`,
        [iid, me.userId],
      );
      if (!i) throw new NotFoundException('İlan bulunamadı');
      await q.query(
        `INSERT INTO pazar_ilan_fotolar(ilan_id, sira, mime, veri) VALUES ($1,$2,$3,$4)
         ON CONFLICT (ilan_id, sira) DO UPDATE SET mime = EXCLUDED.mime, veri = EXCLUDED.veri, created_at = now()`,
        [iid, sira, b.mime, f.buf],
      );
      return { sira, boyut: f.buf.length };
    });
  }

  @Delete('ilanlar/:id/fotolar/:sira')
  @HttpCode(204)
  async fotoSil(@Me() me: Principal, @Param('id') id: string, @Param('sira') siraP: string) {
    const iid = parse(uuid, id);
    const sira = parse(siraSema, siraP);
    const r = await this.sys((q) =>
      q.query(
        `DELETE FROM pazar_ilan_fotolar f USING pazar_ilanlar i
         WHERE f.ilan_id = $1 AND f.sira = $2 AND i.id = f.ilan_id AND i.sahip_id = $3 RETURNING 1`,
        [iid, sira, me.userId],
      ),
    );
    if (!r.length) throw new NotFoundException('Fotoğraf bulunamadı');
  }

  /** Fotoğraf: oturumlu herkes etkin ilanın fotoğrafını görür; kaldırılmış ilanınki yalnız sahibine. */
  @Get('ilanlar/:id/fotolar/:sira')
  async foto(@Me() me: Principal, @Param('id') id: string, @Param('sira') siraP: string) {
    const iid = parse(uuid, id);
    const sira = parse(siraSema, siraP);
    const [r] = await this.sys((q) =>
      q.query<{ mime: string; veri: Buffer | Uint8Array }>(
        `SELECT f.mime, f.veri FROM pazar_ilan_fotolar f JOIN pazar_ilanlar i ON i.id = f.ilan_id
         WHERE f.ilan_id = $1 AND f.sira = $2 AND (i.aktif OR i.sahip_id = $3)`,
        [iid, sira, me.userId],
      ),
    );
    if (!r) throw new NotFoundException('Fotoğraf bulunamadı');
    return new StreamableFile(Buffer.from(r.veri), {
      type: r.mime,
      disposition: 'inline',
    });
  }

  // ---------------------------------------------------------------- şikâyet

  @Post('sikayet')
  @HttpCode(200)
  async sikayet(@Me() me: Principal, @Body() body: unknown) {
    const b = parse(sikayetSema, body);
    return this.sys(async (q) => {
      // Hedefi görebilen kişi şikâyet edebilir; hedef kullanıcı burada bulunur (yanıtta verilmez).
      let hedefKullanici: string | undefined;
      if (b.hedefTur === 'ilan') {
        const [i] = await q.query<{ u: string }>(
          `SELECT sahip_id AS u FROM pazar_ilanlar WHERE id = $1 AND (aktif OR sahip_id = $2)`,
          [b.hedefId, me.userId],
        );
        hedefKullanici = i?.u;
      } else if (b.hedefTur === 'talep') {
        const [t] = await q.query<{ u: string }>(
          `SELECT esnaf_id AS u FROM pazar_talepler WHERE id = $1`,
          [b.hedefId],
        );
        hedefKullanici = t?.u;
      } else if (b.hedefTur === 'hizmet') {
        // Arazime Bakan kartı: hedef kimliği kart sahibinin kullanıcı kimliğidir.
        const [h] = await q.query<{ u: string }>(
          `SELECT user_id AS u FROM hizmet_kartlari WHERE user_id = $1`,
          [b.hedefId],
        );
        hedefKullanici = h?.u;
      } else if (b.hedefTur === 'kiralik') {
        const [k] = await q.query<{ u: string }>(
          `SELECT sahip_id AS u FROM arazi_kiralik WHERE id = $1`,
          [b.hedefId],
        );
        hedefKullanici = k?.u;
      } else {
        const s = await this.sohbetOku(q, me, b.hedefId);
        hedefKullanici = s.aliciId === me.userId ? s.saticiId : s.aliciId;
      }
      if (!hedefKullanici) throw new NotFoundException('Şikâyet edilecek kayıt bulunamadı');
      if (hedefKullanici === me.userId)
        throw new BadRequestException('Kendi kaydınızı şikâyet edemezsiniz');
      await this.sinir(
        q,
        `SELECT count(*)::int AS n FROM pazar_sikayetler WHERE sikayet_eden = $1 AND created_at > now() - interval '1 day'`,
        me.userId,
        20,
        'Bugün çok sayıda şikâyet gönderdiniz',
      );
      const r = await q.query(
        `INSERT INTO pazar_sikayetler(sikayet_eden, hedef_tur, hedef_id, hedef_kullanici, neden, aciklama)
         VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (sikayet_eden, hedef_tur, hedef_id) DO NOTHING RETURNING id`,
        [me.userId, b.hedefTur, b.hedefId, hedefKullanici, b.neden, b.aciklama || null],
      );
      return { kaydedildi: true, yeni: r.length > 0 };
    });
  }

  @Get('yonetim/sikayetler')
  @Roles('admin')
  @RequireMfa()
  sikayetler() {
    return this.sys(async (q) => {
      const rows = await q.query<{ hedefTur: string; hedefId: string }>(
        `SELECT k.id, k.hedef_tur AS "hedefTur", k.hedef_id AS "hedefId", k.neden, k.aciklama, k.durum,
                k.created_at AS "createdAt", k.hedef_kullanici AS "hedefKullanici",
                ${adSql('hp', 'hu')} AS "hedefAd", hp.durum AS "hedefPazarDurum",
                (SELECT count(*)::int FROM pazar_sikayetler x WHERE x.hedef_kullanici = k.hedef_kullanici) AS "kisiyeSikayet",
                CASE k.hedef_tur
                  WHEN 'ilan' THEN (SELECT baslik FROM pazar_ilanlar WHERE id = k.hedef_id)
                  WHEN 'talep' THEN (SELECT c.name_tr || ' talebi' FROM pazar_talepler t JOIN crops c ON c.id = t.crop_id WHERE t.id = k.hedef_id)
                  WHEN 'hizmet' THEN 'Arazime Bakan kartı'
                  WHEN 'kiralik' THEN (SELECT 'Kiralık arazi: ' || dekar || ' dekar' FROM arazi_kiralik WHERE id = k.hedef_id)
                  ELSE 'Sohbet' END AS "konu"
         FROM pazar_sikayetler k
         LEFT JOIN users hu ON hu.id = k.hedef_kullanici
         LEFT JOIN pazar_profiller hp ON hp.user_id = k.hedef_kullanici
         ORDER BY (k.durum = 'acik') DESC, k.created_at DESC LIMIT 300`,
      );
      return rows;
    });
  }

  /** Şikâyet edilen sohbetin son 30 mesajı (yalnız yönetici, MFA; gönderen "şikâyet eden"/"karşı taraf"). */
  @Get('yonetim/sikayetler/:id/mesajlar')
  @Roles('admin')
  @RequireMfa()
  async sikayetMesajlari(@Param('id') id: string) {
    const kid = parse(uuid, id);
    return this.sys(async (q) => {
      const [k] = await q.query<{ hedefId: string; eden: string }>(
        `SELECT hedef_id AS "hedefId", sikayet_eden AS eden FROM pazar_sikayetler WHERE id = $1 AND hedef_tur = 'sohbet'`,
        [kid],
      );
      if (!k) throw new NotFoundException('Sohbet şikâyeti bulunamadı');
      const m = await q.query<{ gonderenId: string }>(
        `SELECT gonderen_id AS "gonderenId", metin, teklif_fiyat::float8 AS "teklifFiyat", created_at AS "createdAt"
         FROM pazar_mesajlar WHERE sohbet_id = $1 ORDER BY id DESC LIMIT 30`,
        [k.hedefId],
      );
      return m.reverse().map(({ gonderenId, ...x }) => ({
        ...x,
        gonderen: gonderenId === k.eden ? 'şikâyet eden' : 'karşı taraf',
      }));
    });
  }

  @Post('yonetim/sikayetler/:id/incelendi')
  @Roles('admin')
  @RequireMfa()
  @HttpCode(200)
  async sikayetIncelendi(@Param('id') id: string) {
    const kid = parse(uuid, id);
    const r = await this.sys((q) =>
      q.query(`UPDATE pazar_sikayetler SET durum = 'incelendi' WHERE id = $1 RETURNING id`, [kid]),
    );
    if (!r.length) throw new NotFoundException('Şikâyet bulunamadı');
    return { id: kid, durum: 'incelendi' };
  }

  @Post('yonetim/ilanlar/:id/kaldir')
  @Roles('admin')
  @RequireMfa()
  @HttpCode(200)
  async yonetimIlanKaldir(@Param('id') id: string) {
    const iid = parse(uuid, id);
    const r = await this.sys((q) =>
      q.query(`UPDATE pazar_ilanlar SET aktif = false WHERE id = $1 RETURNING id`, [iid]),
    );
    if (!r.length) throw new NotFoundException('İlan bulunamadı');
    return { id: iid, aktif: false };
  }

  // ---------------------------------------------------------------- anlık mesaj (uzun yoklama)

  /**
   * `son` kimliğinden sonra mesaj gelene ya da 25 sn dolana kadar bekler. Yeni mesaj varsa `yeni: true`;
   * istemci o zaman sohbeti yeniden okur. Bekleme sırasında veritabanı bağlantısı tutulmaz.
   */
  @Get('sohbetler/:id/bekle')
  async bekle(@Me() me: Principal, @Param('id') id: string, @Query() query: unknown) {
    const sid = parse(uuid, id);
    const { son } = parse(bekleSema, query);
    const var_ = () =>
      this.sys(async (q) => {
        await this.sohbetOku(q, me, sid);
        const [r] = await q.query<{ n: number }>(
          `SELECT max(id)::int AS n FROM pazar_mesajlar WHERE sohbet_id = $1`,
          [sid],
        );
        return (r?.n ?? 0) > son;
      });
    if (await var_()) return { yeni: true };
    await new Promise<void>((ok) => {
      const bitti = () => {
        clearTimeout(t);
        mesajOlayi.off(sid, bitti);
        ok();
      };
      const t = setTimeout(bitti, BEKLEME_MS);
      mesajOlayi.on(sid, bitti);
    });
    return { yeni: await var_() };
  }
}
