import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Optional,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  accountDeleteSchema,
  consentCreateSchema,
  deviceCreateSchema,
  deviceRegisterSchema,
  fieldAccessGrantSchema,
  fieldCreateSchema,
  fieldUpdateSchema,
  googleLoginSchema,
  loginSchema,
  otpRequestSchema,
  otpVerifySchema,
  passwordResetSchema,
  profileUpdateSchema,
  bildirimAyarSchema,
  registerSchema,
  smsMfaSchema,
  staffRegisterSchema,
  roleGrantSchema,
  roleSchema,
  type FieldUpdate,
} from '@tarim/schemas';
import { adapterFor, validateRegistration } from '@tarim/devices';
import { PLACES } from './controllers.g2';
import { davetKoduUret, davetMetni } from './davet';
import { FIELD_COLS, FIELD_COLUMN, insertField, withComputedArea, withPlace } from './fields.logic';
import type { Places } from './places';
import { Me, parse, Public, Roles, Token } from './auth/access';
import { AuthService } from './auth/auth.service';
import type { SmsProvider } from './auth/sms';
import { WHATSAPP } from './weather/tokens';
import { DataService } from './data.service';
import { IrrigationService } from './irrigation';
import { buildExport } from './wallet';
import { pazarDisaAktar } from './pazar/disa-aktar';
import { hizmetDisaAktar } from './hizmet/disa-aktar';
import { kiralamaDisaAktar } from './kiralama/kiralama.controller';
import type { Principal, Queryable } from './db/db';

@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  @Public()
  @Post('otp/request')
  @HttpCode(200)
  request(@Body() body: unknown) {
    return this.auth.requestOtp(parse(otpRequestSchema, body).phone);
  }

  @Public()
  @Post('otp/verify')
  @HttpCode(200)
  verify(@Body() body: unknown) {
    const { phone, code } = parse(otpVerifySchema, body);
    return this.auth.verifyOtp(phone, code);
  }

  /** G24 çiftçi kaydı: SMS kodu + şifre (+ ad, KVKK onayı). */
  @Public()
  @Post('register')
  @HttpCode(200)
  register(@Body() body: unknown) {
    const r = parse(registerSchema, body);
    return this.auth.register(r);
  }

  /** G24: telefon + şifre ile giriş. Yetkilide `mfaRequired` true: SMS kodu ikinci adımdır. */
  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() body: unknown) {
    const { phone, password } = parse(loginSchema, body);
    return this.auth.login(phone, password);
  }

  /** Google ile çiftçi girişi/kaydı (SMS gerekmez). Yeni hesap için KVKK onayı şart. */
  @Public()
  @Post('google')
  @HttpCode(200)
  google(@Body() body: unknown) {
    return this.auth.google(parse(googleLoginSchema, body));
  }

  /** Şifremi unuttum: önce /auth/otp/request, sonra kod + yeni şifre. */
  @Public()
  @Post('password/reset')
  @HttpCode(200)
  reset(@Body() body: unknown) {
    return this.auth.resetPassword(parse(passwordResetSchema, body));
  }

  /** Yetkili başvurusu (kurum, il/ilçe, unvan, sicil no). Yönetici onayıyla rol verilir. */
  @Public()
  @Post('staff/register')
  @HttpCode(200)
  staffRegister(@Body() body: unknown) {
    return this.auth.staffRegister(parse(staffRegisterSchema, body));
  }

  /** Yetkili ikinci adım: oturumun telefonuna SMS kodu. */
  @Post('mfa/sms/request')
  @HttpCode(200)
  smsRequest(@Me() me: Principal) {
    return this.auth.smsMfaRequest(me);
  }

  @Post('mfa/sms/verify')
  @HttpCode(200)
  async smsVerify(@Me() me: Principal, @Token() token: string, @Body() body: unknown) {
    await this.auth.smsMfaVerify(me, token, parse(smsMfaSchema, body).code);
    return { ok: true };
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Me() me: Principal, @Token() token: string) {
    await this.auth.logout(token, me.userId);
  }
}

@Controller('fields')
export class FieldsController {
  constructor(
    @Inject(DataService) private readonly data: DataService,
    @Inject(PLACES) private readonly places: Places,
    @Inject(IrrigationService) private readonly irrigation: IrrigationService,
  ) {}

  @Post()
  create(@Me() me: Principal, @Body() body: unknown) {
    const f = parse(fieldCreateSchema, body);
    // Konumla eklenen arazide il/ilçe boşsa en yakın yerleşimden doldurulur (G23.6).
    const checked = withPlace(withComputedArea(f), this.places); // geçersiz sınır burada 400 olur
    return this.data.run(me, 'fields.create', (q) => insertField(q, me.userId, checked));
  }

  @Get()
  async list(@Me() me: Principal) {
    const rows = await this.data.run(me, 'fields.list', (q) =>
      q.query<Record<string, unknown>>(`SELECT ${FIELD_COLS} FROM fields ORDER BY created_at`),
    );
    // Eski kayıtlarda il/ilçe yoksa yanıtta konumdan tahmin edilir (kayıt değişmez).
    return rows.map((r) => withPlace(r, this.places));
  }

  @Get(':id')
  get(@Me() me: Principal, @Param('id') id: string) {
    return this.data.runOne(me, 'fields.get', id, async (q) => {
      const [row] = await q.query(`SELECT ${FIELD_COLS} FROM fields WHERE id = $1`, [id]);
      return row;
    });
  }

  @Patch(':id')
  update(@Me() me: Principal, @Param('id') id: string, @Body() body: unknown) {
    const patch = withComputedArea(parse(fieldUpdateSchema, body));
    const keys = (Object.keys(patch) as (keyof FieldUpdate)[]).filter(
      (k) => patch[k] !== undefined,
    );
    return this.data.runOne(me, 'fields.update', id, async (q) => {
      if (keys.length === 0) {
        return (await q.query(`SELECT ${FIELD_COLS} FROM fields WHERE id = $1`, [id]))[0];
      }
      const sets = keys
        .map((k, i) => `${FIELD_COLUMN[k]} = $${i + 2}${k === 'boundary' ? '::jsonb' : ''}`)
        .join(', ');
      const [row] = await q.query(
        `UPDATE fields SET ${sets} WHERE id = $1 RETURNING ${FIELD_COLS}`,
        [
          id,
          ...keys.map((k) => (k === 'boundary' && patch[k] ? JSON.stringify(patch[k]) : patch[k])),
        ],
      );
      return row;
    });
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Me() me: Principal, @Param('id') id: string) {
    await this.data.runOne(me, 'fields.delete', id, async (q) => {
      const [row] = await q.query('DELETE FROM fields WHERE id = $1 RETURNING id', [id]);
      return row;
    });
  }

  /** Sahibi yakın/danışmana erişim verir (okuma ya da yazma). */
  @Post(':id/access')
  async grant(@Me() me: Principal, @Param('id') id: string, @Body() body: unknown) {
    const g = parse(fieldAccessGrantSchema, body);
    const sonuc = await this.data.runOne(me, 'fields.access.grant', id, async (q) => {
      const [row] = await q.query(
        `INSERT INTO field_access(field_id, user_id, level) VALUES ($1,$2,$3)
         ON CONFLICT (field_id, user_id) DO UPDATE SET level = EXCLUDED.level
         RETURNING field_id AS "fieldId", user_id AS "userId", level`,
        [id, g.userId, g.level],
      );
      return row;
    });
    if (g.level !== 'write') await this.irrigation.sirIptal(id, g.userId);
    return sonuc;
  }

  @Delete(':id/access/:userId')
  @HttpCode(204)
  async revoke(@Me() me: Principal, @Param('id') id: string, @Param('userId') userId: string) {
    await this.data.runOne(me, 'fields.access.revoke', id, async (q) => {
      const [row] = await q.query(
        'DELETE FROM field_access WHERE field_id = $1 AND user_id = $2 RETURNING user_id',
        [id, userId],
      );
      return row;
    });
    await this.irrigation.sirIptal(id, userId);
  }
}

@Controller('devices')
export class DevicesController {
  constructor(@Inject(DataService) private readonly data: DataService) {}

  /**
   * Cihaz ekle (G21). `kind`/`method` verilmezse eski gövde ({fieldId, name}) sulama cihazı sayılır.
   * Sahiplik veritabanında (RLS): tarlaya YAZMA yetkisi olmayan kullanıcı cihaz ekleyemez (403).
   * Üretici/model/kaynak/adaptör sürümü künye olarak saklanır; üretici bulutu anahtarları yalnız sunucuda.
   */
  @Post()
  async create(@Me() me: Principal, @Body() body: unknown) {
    const raw = (body ?? {}) as Record<string, unknown>;
    if (raw['kind'] === undefined && raw['method'] === undefined) {
      const d = parse(deviceCreateSchema, body);
      return this.data.run(me, 'devices.create', async (q) => {
        const [row] = await q.query(
          `INSERT INTO devices(field_id, name) VALUES ($1,$2)
           RETURNING id, field_id AS "fieldId", name, kind, created_at AS "createdAt"`,
          [d.fieldId, d.name],
        );
        return row;
      });
    }
    const d = parse(deviceRegisterSchema, body);
    const v = validateRegistration(d);
    if (!v.ok) throw new BadRequestException(v.message);
    const adapter = adapterFor(d.method, process.env, d.providerId);
    const res = await adapter.connect({
      kind: d.kind,
      ...(d.pairingCode ? { pairingCode: d.pairingCode } : {}),
      ...(d.manufacturer ? { manufacturer: d.manufacturer } : {}),
      ...(d.model ? { model: d.model } : {}),
    });
    if (!res.ok) throw new BadRequestException(res.reason);
    const row = await this.data.runOne(me, 'devices.create', d.fieldId, async (q) => {
      // Tarla görünmüyorsa (başkasının ya da yok) satır dönmez: 403.
      const [f] = await q.query('SELECT id FROM fields WHERE id = $1', [d.fieldId]);
      if (!f) return undefined;
      const [ins] = await q.query(
        `INSERT INTO devices(field_id, name, kind, manufacturer, model, connection_method, provider_id,
           external_id, source, adapter_version)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         RETURNING id, field_id AS "fieldId", name, kind, manufacturer, model,
           connection_method AS "connectionMethod", provider_id AS "providerId", source,
           adapter_version AS "adapterVersion", created_at AS "createdAt"`,
        [
          d.fieldId,
          d.name,
          d.kind,
          d.manufacturer ?? null,
          d.model ?? null,
          d.method,
          adapter.info.fake ? adapter.info.id : (d.providerId ?? null),
          res.externalId,
          adapter.info.id,
          adapter.info.version,
        ],
      );
      return ins;
    });
    return { ...(row as object), sample: adapter.info.fake, message: res.message };
  }

  @Get()
  list(@Me() me: Principal) {
    return this.data.run(me, 'devices.list', (q) =>
      q.query(
        `SELECT id, field_id AS "fieldId", name, kind, manufacturer, model,
                connection_method AS "connectionMethod", provider_id AS "providerId", source,
                adapter_version AS "adapterVersion", created_at AS "createdAt"
         FROM devices ORDER BY created_at`,
      ),
    );
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Me() me: Principal, @Param('id') id: string) {
    await this.data.runOne(me, 'devices.delete', id, async (q) => {
      const [row] = await q.query('DELETE FROM devices WHERE id = $1 RETURNING id', [id]);
      return row;
    });
  }
}

/** KVKK: profil, rıza, veri dışa aktarma, hesap silme. */
@Controller('me')
export class MeController {
  constructor(
    @Inject(DataService) private readonly data: DataService,
    @Optional() @Inject(WHATSAPP) private readonly whatsapp?: SmsProvider | null,
  ) {}

  private bildirimAyar(q: Queryable, me: Principal) {
    return q
      .query<{ sms: boolean; whatsapp: boolean }>(
        'SELECT bildirim_sms AS sms, bildirim_whatsapp AS whatsapp FROM users WHERE id = $1',
        [me.userId],
      )
      .then((r) => ({
        ...r[0]!,
        // WhatsApp anahtarı sunucuda yoksa kanal kapalıdır; ekran bunu çiftçiye söyler.
        whatsappHazir: !!this.whatsapp,
      }));
  }

  /** Kritik uyarılar (don, kuvvetli yağış) telefon bildirimine ek olarak SMS/WhatsApp ile de gitsin mi. */
  @Get('bildirim-ayar')
  getBildirimAyar(@Me() me: Principal) {
    return this.data.run(me, 'me.bildirimAyar', (q) => this.bildirimAyar(q, me));
  }

  @Patch('bildirim-ayar')
  setBildirimAyar(@Me() me: Principal, @Body() body: unknown) {
    const { sms, whatsapp } = parse(bildirimAyarSchema, body);
    return this.data.run(me, 'me.bildirimAyarKaydet', async (q) => {
      await q.query(
        `UPDATE users SET bildirim_sms = COALESCE($2, bildirim_sms),
           bildirim_whatsapp = COALESCE($3, bildirim_whatsapp) WHERE id = $1`,
        [me.userId, sms ?? null, whatsapp ?? null],
      );
      return this.bildirimAyar(q, me);
    });
  }

  /** Kişisel davet kodu (ilk istekte üretilir), paylaşım metni ve davetle katılan sayısı. */
  @Get('davet')
  davet(@Me() me: Principal) {
    return this.data.run(me, 'me.davet', async (q) => {
      const [r] = await q.query<{ kod: string | null }>(
        'SELECT davet_kodu AS kod FROM users WHERE id = $1',
        [me.userId],
      );
      let kod = r?.kod ?? null;
      for (let i = 0; !kod && i < 5; i++) {
        const k = davetKoduUret();
        const [u] = await q.query<{ davet_kodu: string }>(
          'UPDATE users SET davet_kodu = $2 WHERE id = $1 AND davet_kodu IS NULL AND NOT EXISTS (SELECT 1 FROM users WHERE davet_kodu = $2) RETURNING davet_kodu',
          [me.userId, k],
        );
        kod = u?.davet_kodu ?? null;
      }
      const [{ n }] = (await q.query<{ n: number }>('SELECT davet_sayisi() AS n')) as [
        { n: number },
      ];
      return { kod, metin: kod ? davetMetni(kod) : null, katilan: n };
    });
  }

  private profile(q: Queryable, me: Principal) {
    return q
      .query(
        `SELECT id, phone, display_name AS "displayName", created_at AS "createdAt" FROM users WHERE id = $1`,
        [me.userId],
      )
      .then((r) => ({ ...r[0], roles: me.roles }));
  }

  @Get()
  get(@Me() me: Principal) {
    return this.data.run(me, 'me.get', (q) => this.profile(q, me));
  }

  @Patch()
  update(@Me() me: Principal, @Body() body: unknown) {
    const { displayName } = parse(profileUpdateSchema, body);
    return this.data.run(me, 'me.update', async (q) => {
      await q.query('UPDATE users SET display_name = $2 WHERE id = $1', [me.userId, displayName]);
      return this.profile(q, me);
    });
  }

  @Post('consents')
  addConsent(@Me() me: Principal, @Body() body: unknown) {
    const c = parse(consentCreateSchema, body);
    return this.data.run(me, 'consents.create', async (q) => {
      const [row] = await q.query(
        `INSERT INTO consents(user_id, purpose, granted, policy_version) VALUES ($1,$2,$3,$4)
         RETURNING id, purpose, granted, policy_version AS "policyVersion", created_at AS "createdAt"`,
        [me.userId, c.purpose, c.granted, c.policyVersion],
      );
      return row;
    });
  }

  @Get('consents')
  consents(@Me() me: Principal) {
    return this.data.run(me, 'consents.list', (q) =>
      q.query(
        `SELECT id, purpose, granted, policy_version AS "policyVersion", created_at AS "createdAt"
         FROM consents ORDER BY created_at, id`,
      ),
    );
  }

  /** Veri taşınabilirliği: kullanıcıya ait her şey tek JSON olarak. */
  @Get('export')
  async export(@Me() me: Principal) {
    const out = await this.data.run(me, 'me.export', async (q) =>
      buildExport(q, me, await this.profile(q, me)),
    );
    const pazar = await this.data.system((q) => pazarDisaAktar(q, me.userId));
    const arazimeBakan = await this.data.system((q) => hizmetDisaAktar(q, me.userId));
    const araziKiralama = await this.data.system((q) => kiralamaDisaAktar(q, me.userId));
    const paylasimlar = await this.data.system((q) =>
      q.query(
        'SELECT kod, tur, baslik, metin, created_at AS "createdAt" FROM paylasimlar WHERE user_id = $1',
        [me.userId],
      ),
    );
    const yakitKartBildirimleri = await this.data.system((q) =>
      q.query(
        `SELECT istasyon_id AS "istasyonId", gecti, updated_at AS "updatedAt"
           FROM yakit_kart_bildirimleri WHERE user_id = $1 ORDER BY updated_at`,
        [me.userId],
      ),
    );
    await this.data.run(me, 'me.export', (q) =>
      q.query('SELECT write_audit($1, $2, $3, $4)', ['me.export', 'users', me.userId, '{}']),
    );
    return {
      exportedAt: new Date().toISOString(),
      ...out,
      pazar,
      arazimeBakan,
      araziKiralama,
      paylasimlar,
      yakitKartBildirimleri,
    };
  }

  /** Hesap silme: kullanıcıya ait tüm veri silinir. Denetim satırları kimliksiz (yalnız UUID) kalır. */
  @Delete()
  @HttpCode(204)
  async delete(@Me() me: Principal, @Body() body: unknown) {
    parse(accountDeleteSchema, body);
    await this.data.run(me, 'me.delete', async (q) => {
      await q.query('SELECT write_audit($1, $2, $3, $4)', [
        'account.delete',
        'users',
        me.userId,
        '{}',
      ]);
      await q.query('DELETE FROM users WHERE id = $1', [me.userId]);
    });
  }
}

@Controller('admin')
@Roles('admin')
export class AdminController {
  constructor(@Inject(DataService) private readonly data: DataService) {}

  @Get('audit')
  audit(@Me() me: Principal, @Query('limit') limit?: string) {
    const n = Math.min(Math.max(Number(limit) || 100, 1), 1000);
    return this.data.run(me, 'admin.audit', (q) =>
      q.query(
        `SELECT seq, at, actor_id AS "actorId", action, entity, entity_id AS "entityId", hash
         FROM audit_log ORDER BY seq DESC LIMIT $1`,
        [n],
      ),
    );
  }

  @Get('audit/verify')
  async verifyAudit(@Me() me: Principal) {
    const [row] = await this.data.run(me, 'admin.audit.verify', (q) =>
      q.query<{ bad: string | null }>('SELECT verify_audit_chain()::text AS bad'),
    );
    return { ok: row!.bad === null, firstBrokenSeq: row!.bad === null ? null : Number(row!.bad) };
  }

  @Post('users/:id/roles')
  async grantRole(@Me() me: Principal, @Param('id') id: string, @Body() body: unknown) {
    const { role } = parse(roleGrantSchema, body);
    await this.userExists(me, id);
    await this.data.run(me, 'admin.roles.grant', (q) =>
      q.query(
        'INSERT INTO user_roles(user_id, role, granted_by) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
        [id, role, me.userId],
      ),
    );
    return { userId: id, role };
  }

  @Delete('users/:id/roles/:role')
  @HttpCode(204)
  async revokeRole(@Me() me: Principal, @Param('id') id: string, @Param('role') role: string) {
    const r = parse(roleSchema, role);
    await this.userExists(me, id);
    await this.data.run(me, 'admin.roles.revoke', (q) =>
      q.query('DELETE FROM user_roles WHERE user_id = $1 AND role = $2', [id, r]),
    );
  }

  private async userExists(me: Principal, id: string) {
    const rows = await this.data.run(me, 'admin.users.get', (q) =>
      /^[0-9a-f-]{36}$/i.test(id)
        ? q.query('SELECT id FROM users WHERE id = $1', [id])
        : Promise.resolve([]),
    );
    if (rows.length === 0) throw new NotFoundException('Kullanıcı bulunamadı');
  }
}
