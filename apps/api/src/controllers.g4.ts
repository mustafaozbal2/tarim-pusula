import { yalnizHayvancilik } from './hayvancilik';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Inject,
  Optional,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  checkTargeting,
  explainMatch,
  fieldCalendar,
  gecYaniklikUrunuMu,
  hastalikHavaUyarilari,
  isActive,
  matchesField,
  needsDraftBadge,
  type FieldSite,
  type HastalikHavaUyarisi,
  type ReviewStatus,
  type Targeting,
} from '@tarim/agro-core';
import { announcementCreateSchema, reasonSchema } from '@tarim/schemas';
import { Me, parse, RequireMfa, Roles } from './auth/access';
import { onayZorunlu } from './onay';
import { templatesForCrop } from './calendar';
import { PLACES } from './controllers.g2';
import { DataService } from './data.service';
import type { Principal, Queryable } from './db/db';
import type { Places } from './places';
import { CLOCK, WEATHER } from './weather/tokens';
import type { WeatherProvider } from './weather/openmeteo';
import { incelemeHesabi, resolveScope } from './yetki/scope';

interface FieldRow {
  id: string;
  name: string;
  province: string | null;
  district: string | null;
  village: string | null;
  lat: number | null;
  lon: number | null;
  cropId: string | null;
}

interface AnnouncementRow {
  id: string;
  sourceOrg: string;
  title: string;
  body: string;
  sourceUrl: string | null;
  publishedAt: Date | string;
  expiresAt: Date | string | null;
  targeting: Targeting;
  version: number;
  reviewStatus: ReviewStatus;
  imageDataUrl: string | null;
  /** G23: slayt kategorisi (guncel, bilgilendirme, yonlendirme, onlem, teknoloji). */
  category?: string | null;
  /** G30: resmi siteden otomatik alındı (uzman onayı yoktur; özgün bağlantı sourceUrl'dedir). */
  auto?: boolean;
  imageUrl?: string | null;
  /** G36: metinden bulunan başvuru son günü (YYYY-MM-DD). */
  applyUntil?: string | null;
}

const ANN_COLS = `id, source_org AS "sourceOrg", title, body, source_url AS "sourceUrl",
  published_at AS "publishedAt", expires_at AS "expiresAt", targeting, version,
  review_status AS "reviewStatus", image_data_url AS "imageDataUrl", category,
  auto, image_url AS "imageUrl", apply_until::text AS "applyUntil"`;

/** Liste görünümü: görselin kendisi dönmez (yük), yalnız var mı bilgisi. */
const ANN_LIST_COLS = ANN_COLS.replace(
  'image_data_url AS "imageDataUrl"',
  '(image_data_url IS NOT NULL) AS "hasImage", created_by AS "createdBy"',
);

const iso = (v: Date | string) => new Date(v).toISOString();

/** Bir tarlaya en çok bu kadar duyuru döner (en yeniler). */
const EN_COK_DUYURU = 80;

/** Gazete için tarlayla eşleşmeyen (başka bölge) en çok bu kadar ek duyuru döner. */
const EN_COK_GENIS = 40;

/** Bugünün tarihi Türkiye saatiyle (UTC+3, sabit; G3 ile aynı kabul). */
export function trToday(now: Date): string {
  return new Date(now.getTime() + 3 * 3600_000).toISOString().slice(0, 10);
}

/** Hastalık-hava uyarısını takvim etkinliği biçimine çevirir (kaynaklı kural: rozetsiz, yapılacak sayılır). */
function havaOlayi(u: HastalikHavaUyarisi, today: string) {
  return {
    templateId: `hava-${u.kod}-${u.tarih}`,
    title: u.baslik,
    detail: u.aciklama,
    stage: null,
    start: u.tarih,
    end: u.tarih,
    ongoing: u.tarih === today,
    needsBadge: false,
    actionable: true,
    source: u.kaynak,
    sourceVersion: 'hastalik-hava-v1',
    sourceDate: '2026-12-20',
    why: 'Tarlanızın saatlik hava tahmini, yayımlanmış hastalık-hava eşiğiyle karşılaştırıldı.',
  };
}

@Controller('fields')
export class FieldCalendarController {
  constructor(
    @Inject(DataService) private readonly data: DataService,
    @Inject(PLACES) private readonly places: Places,
    @Inject(CLOCK) private readonly now: () => Date,
    @Optional() @Inject(WEATHER) private readonly weather?: WeatherProvider,
  ) {}

  /**
   * Hastalık-hava hatırlatıcıları: tarlanın saatlik tahmini kaynaklı eşiklerle (Beaumont 1947, Smith 1956)
   * değerlendirilir. Hava servisi ulaşılamazsa ya da nem verisi yoksa takvim bunlarsız döner.
   */
  private async havaHatirlaticilari(
    site: FieldSite,
    f: FieldRow,
    today: string,
  ): Promise<ReturnType<typeof havaOlayi>[]> {
    if (!this.weather || f.lat === null || f.lon === null || !gecYaniklikUrunuMu(site.cropId))
      return [];
    try {
      const b = await this.weather.get(f.lat, f.lon);
      const uyarilar = hastalikHavaUyarilari(
        site.cropId,
        (b.hourly ?? []).map((h) => ({ time: h.time, tempC: h.tempC, rhPct: h.rhPct ?? null })),
      );
      return uyarilar.map((u) => havaOlayi(u, today));
    } catch {
      return [];
    }
  }

  /** Tarla okuması RLS altında; il bilinmiyorsa en yakın yerleşimden tahmin edilir. */
  private async loadField(
    me: Principal,
    action: string,
    id: string,
    extra?: (q: Queryable, site: FieldSite) => Promise<unknown>,
  ) {
    return this.data.runOne(me, action, id, async (q) => {
      const [f] = await q.query<FieldRow>(
        `SELECT id, name, province, district, village, lat, lon, crop_id AS "cropId"
         FROM fields WHERE id = $1`,
        [id],
      );
      if (!f) return undefined;
      const site = this.siteOf(f);
      return { f, site, extra: extra ? await extra(q, site) : undefined };
    });
  }

  private siteOf(f: FieldRow): FieldSite {
    const site: FieldSite = {
      province: f.province,
      district: f.district,
      village: f.village,
      lat: f.lat,
      lon: f.lon,
      cropId: f.cropId,
    };
    if (!site.province && f.lat !== null && f.lon !== null) {
      const near = this.places.nearest(f.lat, f.lon);
      if (near) {
        site.province = near.province;
        site.district = site.district ?? near.district;
      }
    }
    return site;
  }

  /** Ürün + yer + tarihe göre tarlanın takvimi. Ürün seçilmemişse boş (neden alanıyla). */
  @Get(':id/calendar')
  async calendar(@Me() me: Principal, @Param('id') id: string, @Query('days') daysQ?: string) {
    const days = daysQ === undefined ? 60 : Number(daysQ);
    if (!Number.isInteger(days) || days < 1 || days > 366) {
      throw new BadRequestException('days 1 ile 366 arasında olmalı');
    }
    const { f, site, extra } = await this.loadField(me, 'fields.calendar', id, (q, s) =>
      s.cropId ? templatesForCrop(q, s.cropId) : Promise.resolve([]),
    );
    const today = trToday(this.now());
    const havaOlaylari = await this.havaHatirlaticilari(site, f, today);
    const events = [
      ...fieldCalendar(site, extra as Awaited<ReturnType<typeof templatesForCrop>>, today, days),
      ...havaOlaylari,
    ].sort((a, b) => a.start.localeCompare(b.start));
    return {
      fieldId: f.id,
      today,
      days,
      cropId: f.cropId,
      events,
      note: f.cropId ? null : 'Takvim için tarlanın ürününü seçin.',
    };
  }

  /**
   * Yalnız bu tarlayla eşleşen, yayında olan duyurular. Başka ilin duyurusu hiç dönmez.
   * Hız (G36): süresi dolmuş ve reddedilmiş kayıtlar veritabanında elenir; gömülü fotoğraf (300 KB'a kadar
   * veri adresi) yalnız tarlayla eşleşen kayıtlar için ikinci sorguda okunur. Önceden her istekte en yeni
   * 500 duyurunun fotoğrafı da çekiliyordu; ana sayfa bunu her arazi için ayrı ayrı istiyordu.
   */
  @Get(':id/announcements')
  async announcements(
    @Me() me: Principal,
    @Param('id') id: string,
    @Query('genis') genis?: string,
  ) {
    const now = this.now();
    const { f, site, extra } = await this.loadField(
      me,
      'fields.announcements',
      id,
      async (q, s) => {
        const rows = await q.query<AnnouncementRow & { hasImage: boolean }>(
          `SELECT ${ANN_LIST_COLS} FROM announcements
         WHERE review_status <> 'reddedildi' AND published_at <= $1
           AND (expires_at IS NULL OR expires_at > $1)
         ORDER BY published_at DESC LIMIT 800`,
          [now],
        );
        const uyan = rows
          .filter(
            (a) => isActive(a, now) && matchesField(a.targeting, s) && !yalnizHayvancilik(a.title),
          )
          .slice(0, EN_COK_DUYURU);
        // Gazete (genis=1): tarlayla eşleşmeyen ama yayında olan duyurular da, başka il/bölge etiketiyle, sona eklenir.
        // Böylece ilçe ve il sayfası boşsa çevre illere ve Türkiye geneline genişlenebilir. Ana akış etkilenmez.
        if (genis === '1') {
          const secili = new Set(uyan.map((a) => a.id));
          const baska = rows
            .filter(
              (a) =>
                !secili.has(a.id) &&
                isActive(a, now) &&
                !yalnizHayvancilik(a.title) &&
                (a.targeting.places ?? []).length > 0,
            )
            .slice(0, EN_COK_GENIS)
            .map((a) => ({ ...a, baskaBolge: true }));
          uyan.push(...(baska as typeof uyan));
        }
        const gorselli = uyan.filter((a) => a.hasImage).map((a) => a.id);
        const gorseller = gorselli.length
          ? await q.query<{ id: string; imageDataUrl: string }>(
              `SELECT id, image_data_url AS "imageDataUrl" FROM announcements WHERE id = ANY($1::uuid[])`,
              [gorselli],
            )
          : [];
        const gorselOf = new Map(gorseller.map((g) => [g.id, g.imageDataUrl]));
        const [urun] = s.cropId
          ? await q.query<{ nameTr: string }>(
              'SELECT name_tr AS "nameTr" FROM crops WHERE id = $1',
              [s.cropId],
            )
          : [];
        return {
          urunAdi: urun?.nameTr,
          liste: uyan.map((a) => ({ ...a, imageDataUrl: gorselOf.get(a.id) ?? null })),
        };
      },
    );
    const { urunAdi, liste } = extra as { urunAdi?: string; liste: AnnouncementRow[] };
    const cards = liste.map((a) => ({
      id: a.id,
      sourceOrg: a.sourceOrg,
      title: a.title,
      body: a.body,
      sourceUrl: a.sourceUrl,
      publishedAt: iso(a.publishedAt),
      expiresAt: a.expiresAt ? iso(a.expiresAt) : null,
      version: a.version,
      imageDataUrl: a.imageDataUrl,
      category: a.category ?? null,
      auto: a.auto === true,
      imageUrl: a.imageUrl ?? null,
      applyUntil: a.applyUntil ?? null,
      // Ülke geneli (hedef yeri olmayan) duyuru: ekranda yerel haberlerin arkasına sıralanır.
      nationwide: (a.targeting.places ?? []).length === 0 && !a.targeting.circle,
      needsBadge: needsDraftBadge(a.reviewStatus),
      why:
        'baskaBolge' in a
          ? (a.targeting.places ?? [])
              .map((p) => [p.district, p.province].filter(Boolean).join(', '))
              .slice(0, 3)
              .join(' · ') || 'Başka bölge'
          : explainMatch(a.targeting, site, { tarlaAdi: f.name, urunAdi }),
      ...('baskaBolge' in a
        ? { baskaBolge: true, bolgeler: (a.targeting.places ?? []).map((p) => p.province) }
        : {}),
    }));
    return { fieldId: f.id, announcements: cards };
  }
}

/** İnceleme hesabının duyurusu bu süreyle yazılır: yayın süresi geçmiştir, hiçbir listede çıkmaz. */
const GECMIS_YAYIN = {
  publishedAt: '2000-01-01T00:00:00.000Z',
  expiresAt: '2000-01-02T00:00:00.000Z',
};

@Controller('announcements')
@RequireMfa()
export class AnnouncementsController {
  constructor(@Inject(DataService) private readonly data: DataService) {}

  /**
   * Kurum duyurusu ekler. Hedef, yetkilinin kademesiyle denetlenir (G24: ilçe kendi ilçesi, il kendi ili,
   * bakanlık tüm Türkiye). Onaylı uzmanın duyurusu doğrudan yayındadır (uzman onayıdır); uzman olmayan
   * kurum yetkilisinin duyurusu taslak başlar ve bir uzmanın onayına düşer (kural 1).
   */
  @Post()
  @Roles('institution_admin', 'expert', 'admin')
  async create(@Me() me: Principal, @Body() body: unknown) {
    const a = parse(announcementCreateSchema, body);
    // Onay kapalıyken (apps/api/src/onay.ts) kurum yetkilisinin duyurusu da doğrudan yayına girer.
    const uzman = me.roles.includes('expert');
    const approved = uzman || !onayZorunlu();
    const [row] = await this.data.run(me, 'announcements.create', async (q) => {
      const chk = checkTargeting(await resolveScope(q, me), a.targeting);
      if (!chk.ok) throw new ForbiddenException(chk.reason);
      if (await incelemeHesabi(q, me)) Object.assign(a, GECMIS_YAYIN);
      return q.query<{ id: string }>(
        `INSERT INTO announcements(source_org, title, body, source_url, published_at, expires_at,
           targeting, created_by, image_data_url, category, review_status, reviewed_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12) RETURNING id`,
        [
          a.sourceOrg,
          a.title,
          a.body,
          a.sourceUrl ?? null,
          a.publishedAt,
          a.expiresAt ?? null,
          JSON.stringify(a.targeting),
          me.userId,
          a.imageDataUrl ?? null,
          a.category ?? null,
          uzman ? 'uzman-onayli' : 'taslak-uzman-onayi-bekliyor',
          uzman ? me.userId : null,
        ],
      );
    });
    // Satır güvenliği yalnız uzmanın onaylı kayıt eklemesine izin verir; onay kapalıyken sistem yayına alır.
    if (approved && !uzman) await this.yayinaAl(row!.id);
    return {
      id: row!.id,
      reviewStatus: approved ? 'uzman-onayli' : 'taslak-uzman-onayi-bekliyor',
    };
  }

  /**
   * Duyuruyu düzenler. Sürüm artar ve duyuru taslağa döner (onaylı metin sessizce değişemez);
   * sahibi ya da uzman/yönetici yapabilir.
   */
  @Put(':id')
  @Roles('institution_admin', 'expert', 'admin')
  async edit(@Me() me: Principal, @Param('id') id: string, @Body() body: unknown) {
    const a = parse(announcementCreateSchema, body);
    const version = await this.data.runOne(me, 'announcements.edit', id, async (q) => {
      const chk = checkTargeting(await resolveScope(q, me), a.targeting);
      if (!chk.ok) throw new ForbiddenException(chk.reason);
      if (await incelemeHesabi(q, me)) Object.assign(a, GECMIS_YAYIN);
      try {
        const [r] = await q.query<{ v: number }>(
          'SELECT edit_announcement($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9) AS v',
          [
            id,
            a.sourceOrg,
            a.title,
            a.body,
            a.sourceUrl ?? null,
            a.publishedAt,
            a.expiresAt ?? null,
            JSON.stringify(a.targeting),
            a.imageDataUrl ?? null,
          ],
        );
        return r!.v;
      } catch (e) {
        if ((e as { code?: string }).code === 'P0002') return undefined;
        throw e;
      }
    });
    // Düzenleme kaydı taslağa döndürür; onay kapalıyken yeniden yayına alınır.
    if (!onayZorunlu()) {
      await this.yayinaAl(id);
      return { id, version, reviewStatus: 'uzman-onayli' };
    }
    return { id, version, reviewStatus: 'taslak-uzman-onayi-bekliyor' };
  }

  private yayinaAl(id: string) {
    return this.data.system((q) =>
      q.query(
        `UPDATE announcements SET review_status = 'uzman-onayli'
         WHERE id = $1 AND review_status = 'taslak-uzman-onayi-bekliyor'`,
        [id],
      ),
    );
  }

  @Delete(':id')
  @HttpCode(200)
  @Roles('institution_admin', 'expert', 'admin')
  async remove(@Me() me: Principal, @Param('id') id: string) {
    await this.data.runOne(me, 'announcements.delete', id, async (q) => {
      try {
        await q.query('SELECT delete_announcement($1)', [id]);
        return true;
      } catch (e) {
        if ((e as { code?: string }).code === 'P0002') return undefined;
        throw e;
      }
    });
    return { id, deleted: true };
  }

  @Post(':id/reject')
  @HttpCode(200)
  @Roles('expert', 'admin')
  async reject(@Me() me: Principal, @Param('id') id: string, @Body() body: unknown) {
    const { reason } = parse(reasonSchema, body);
    await this.data.runOne(me, 'announcements.reject', id, async (q) => {
      try {
        await q.query('SELECT reject_announcement($1, $2)', [id, reason]);
        return true;
      } catch (e) {
        if ((e as { code?: string }).code === 'P0002') return undefined;
        throw e;
      }
    });
    return { id, reviewStatus: 'reddedildi' };
  }

  /** Onaylı duyurunun onayını geri çeker; taslağa döner, rozetli kalır. */
  @Post(':id/revoke')
  @HttpCode(200)
  @Roles('expert', 'admin')
  async revoke(@Me() me: Principal, @Param('id') id: string, @Body() body: unknown) {
    const { reason } = parse(reasonSchema, body);
    await this.data.runOne(me, 'announcements.revoke', id, async (q) => {
      try {
        await q.query('SELECT revoke_announcement($1, $2)', [id, reason]);
        return true;
      } catch (e) {
        if ((e as { code?: string }).code === 'P0002') return undefined;
        throw e;
      }
    });
    return { id, reviewStatus: 'taslak-uzman-onayi-bekliyor' };
  }

  @Post(':id/approve')
  @HttpCode(200)
  @Roles('expert', 'admin')
  async approve(@Me() me: Principal, @Param('id') id: string) {
    await this.data.runOne(me, 'announcements.approve', id, async (q) => {
      // G24: uzman yalnız kendi yetki alanındaki taslağı onaylar (ilçe uzmanı başka ilin duyurusunu değil).
      const [d] = await q.query<{ targeting: Targeting }>(
        'SELECT targeting FROM announcements WHERE id = $1',
        [id],
      );
      if (!d) return undefined;
      const chk = checkTargeting(await resolveScope(q, me), d.targeting);
      if (!chk.ok) throw new ForbiddenException(chk.reason);
      const rows = await q.query(
        `UPDATE announcements SET review_status = 'uzman-onayli', reviewed_by = $2
         WHERE id = $1 AND review_status = 'taslak-uzman-onayi-bekliyor' RETURNING id`,
        [id, me.userId],
      );
      return rows.length ? true : undefined;
    });
    return { id, reviewStatus: 'uzman-onayli' };
  }

  /** Tek duyuru (görselli, düzenleme formu için). Kurum yöneticisi yalnız kendi duyurusunu açar. */
  @Get('managed/:id')
  @Roles('institution_admin', 'expert', 'admin')
  one(@Me() me: Principal, @Param('id') id: string) {
    const all = me.roles.includes('expert') || me.roles.includes('admin');
    return this.data.runOne(me, 'announcements.one', id, async (q) => {
      const [r] = await q.query(
        `SELECT ${ANN_COLS} FROM announcements WHERE id = $1 ${all ? '' : 'AND created_by = $2'}`,
        all ? [id] : [id, me.userId],
      );
      return r;
    });
  }

  /** Yönetim görünümü: kurum yöneticisi yalnız kendi duyurularını, uzman/yönetici hepsini görür. */
  @Get('managed')
  @Roles('institution_admin', 'expert', 'admin')
  managed(@Me() me: Principal) {
    const all = me.roles.includes('expert') || me.roles.includes('admin');
    return this.data.run(me, 'announcements.managed', (q) =>
      q.query(
        `SELECT ${ANN_LIST_COLS} FROM announcements
         ${all ? '' : 'WHERE created_by = $1'} ORDER BY published_at DESC LIMIT 200`,
        all ? [] : [me.userId],
      ),
    );
  }
}
