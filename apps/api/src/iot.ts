import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpException,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { NEM_AZAMI_YAS_SAAT, nemdenSulama } from '@tarim/agro-core';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { Me, parse, Public } from './auth/access';
import { AUTH_CONFIG, type AuthConfig } from './auth/auth.service';
import { open } from './auth/secretbox';
import { olcumKodu } from './irrigation';
import { SOIL_COLS, type SoilRow, WP_COLS, type WaterParamRow } from './controllers.g21';
import { DataService } from './data.service';
import type { Principal } from './db/db';
import { CLOCK } from './weather/tokens';

/**
 * IoT sulama prototipi (hocalar toplantısı 28.11). Cihaz (ESP32 + kapasitif nem / sıcaklık sensörü) ölçümü
 * HTTPS ile gönderir; her istek cihaza özel sırla (POST /devices/:id/provision, yalnız bir kez gösterilir)
 * HMAC-SHA256 imzalıdır. Sunucu sırrı şifreli saklar (secretbox).
 *
 * İmza: x-imza = hex(HMAC-SHA256(sır, imzaMetni(cihazId, zaman, olcumler))), x-zaman = Unix ms.
 * Saat farkı en çok 5 dk; aynı (cihaz, an, metrik) ikinci kez yazılmaz, bu yüzden tekrar oynatma etkisizdir.
 *
 * Kolay yol (hazır cihazlar, ağ geçitleri): x-imza ve x-zaman yerine x-kod = olcumKodu(sır). Kod yalnız ölçüm
 * yazmaya yarar; sır kodla geri bulunamaz, vana komutu açamaz. Ölçümde "at" yazılmazsa sunucu saati kullanılır.
 * Bu yolda toprak nemi 1'den büyükse yüzde sayılır (hacimsel nem 1'i geçemez): 24 -> 0,24.
 * Bilinmeyen cihaz, sırsız cihaz ve yanlış imza aynı 401'i alır (cihaz kimliği yoklanamasın).
 */
export const IOT_SAAT_FARKI_MS = 5 * 60_000;
export const IOT_GECMIS_GUN = 7;
const IOT_DAKIKA_AZAMI = 30;
// Her tür cihaz (drone, traktör, kendi yapılan) anahtar alıp ölçüm ve konum gönderebilir.
export const IOT_TURLER = ['nem-sensoru', 'hava-istasyonu', 'sulama', 'drone', 'ilaclama', 'diger'];

const UNIT = {
  'soil-moisture': 'm3/m3',
  'soil-temp': 'C',
  'air-temp': 'C',
  rain: 'mm',
  lat: 'deg',
  lon: 'deg',
} as const;
const olcumSema = z.object({
  at: z.iso.datetime().optional(),
  metric: z.enum(['soil-moisture', 'soil-temp', 'air-temp', 'rain', 'lat', 'lon']),
  value: z.number().finite(),
});
const govdeSema = z.object({ olcumler: z.array(olcumSema).min(1).max(200) });
type Olcum = z.infer<typeof olcumSema> & { at: string };

/** İmzalanan metin: alan sırası sabit, sayı JavaScript String() biçiminde (ESP32'de "%g" ile aynı). */
export function imzaMetni(cihazId: string, zaman: number, olcumler: Olcum[]): string {
  return [
    cihazId,
    String(zaman),
    ...olcumler.map((o) => `${o.at}|${o.metric}|${String(o.value)}`),
  ].join('\n');
}
export const iotImzala = (sir: string, metin: string) =>
  createHmac('sha256', sir).update(metin).digest('hex');

function makul(m: Olcum['metric'], v: number): boolean {
  if (m === 'soil-moisture') return v >= 0 && v <= 1;
  if (m === 'rain') return v >= 0 && v <= 500;
  if (m === 'lat') return v >= -90 && v <= 90;
  if (m === 'lon') return v >= -180 && v <= 180;
  return v >= -60 && v <= 70;
}

@Controller()
export class IotController {
  /** Cihaz başına dakikalık istek sayacı (bellekte). shortcut: çok örnekte Redis'e taşınmalı. */
  private readonly sayac = new Map<string, { t: number; n: number }>();

  constructor(
    @Inject(DataService) private readonly data: DataService,
    @Inject(AUTH_CONFIG) private readonly auth: AuthConfig,
    @Inject(CLOCK) private readonly now: () => Date,
  ) {}

  @Post('iot/olcum')
  @Public()
  @HttpCode(201)
  async olcum(
    @Headers('x-cihaz') cihaz: string | undefined,
    @Headers('x-zaman') zamanH: string | undefined,
    @Headers('x-imza') imza: string | undefined,
    @Headers('x-kod') kod: string | undefined,
    @Body() body: unknown,
  ) {
    const red = () => new UnauthorizedException('Cihaz doğrulanamadı');
    if (!cihaz || !z.uuid().safeParse(cihaz).success) throw red();
    if (kod === undefined ? !/^[0-9a-f]{64}$/i.test(imza ?? '') : !/^[0-9a-f]{32}$/i.test(kod))
      throw red();
    const zaman = Number(zamanH);
    const simdi = this.now().getTime();
    if (kod !== undefined) {
      // Kod yolunda imza ve cihaz saati aranmaz.
    } else if (!Number.isSafeInteger(zaman) || Math.abs(simdi - zaman) > IOT_SAAT_FARKI_MS)
      throw new UnauthorizedException('Cihaz saati yanlış ya da istek eski');
    const s = this.sayac.get(cihaz);
    if (!s || simdi - s.t > 60_000) this.sayac.set(cihaz, { t: simdi, n: 1 });
    else if (++s.n > IOT_DAKIKA_AZAMI)
      throw new HttpException('Cihaz çok sık gönderiyor', HttpStatus.TOO_MANY_REQUESTS);
    if (this.sayac.size > 20_000) this.sayac.clear();

    const b = parse(govdeSema, body);
    const [dev] = await this.data.system((q) =>
      q.query<{ fieldId: string; kind: string; secret: string | null }>(
        `SELECT d.field_id AS "fieldId", d.kind, s.secret FROM devices d
         LEFT JOIN device_secrets s ON s.device_id = d.id WHERE d.id = $1`,
        [cihaz],
      ),
    );
    if (!dev?.secret) throw red();
    if (kod === undefined && b.olcumler.some((o) => !o.at))
      throw new BadRequestException('İmzalı gönderimde her ölçümün "at" zamanı yazılmalı');
    const olcumler: Olcum[] = b.olcumler.map((o) => ({
      ...o,
      at: o.at ?? new Date(simdi).toISOString(),
    }));
    const sir = open(this.auth.encKey, dev.secret);
    const [beklenen, gelen] =
      kod === undefined
        ? [iotImzala(sir, imzaMetni(cihaz, zaman, olcumler)), imza!]
        : [olcumKodu(sir), kod];
    if (!timingSafeEqual(Buffer.from(beklenen, 'hex'), Buffer.from(gelen, 'hex'))) throw red();
    if (!IOT_TURLER.includes(dev.kind))
      throw new BadRequestException('Bu cihaz türü ölçüm göndermez');

    const enEski = simdi - IOT_GECMIS_GUN * 86_400_000;
    const iyi = olcumler
      .map((o) =>
        kod !== undefined && o.metric === 'soil-moisture' && o.value > 1 && o.value <= 100
          ? { ...o, value: o.value / 100 }
          : o,
      )
      .filter((o) => {
        const t = Date.parse(o.at);
        return t >= enEski && t <= simdi + IOT_SAAT_FARKI_MS && makul(o.metric, o.value);
      });
    const yazilan = await this.data.system(async (q) => {
      let n = 0;
      for (const o of iyi) {
        const r = await q.query(
          `INSERT INTO device_readings(device_id, field_id, recorded_by, at, metric, value, unit, source)
           VALUES ($1,$2,NULL,$3,$4,$5,$6,'iot-http') ON CONFLICT (device_id, at, metric) DO NOTHING RETURNING id`,
          [cihaz, dev.fieldId, o.at, o.metric, o.value, UNIT[o.metric]],
        );
        n += r.length;
      }
      return n;
    });
    return { yazilan, tekrar: iyi.length - yazilan, reddedilen: b.olcumler.length - iyi.length };
  }

  /**
   * Tarlanın IoT özeti: sensörler, son ölçümler, son 48 saatin nemi (saatlik ortalama) ve nemden sulama
   * önerisi (agro-core nemdenSulama, FAO-56). Toprak türü seçilmediyse öneri yerine "toprak seçin".
   * Okuma RLS altında: tarlayı göremeyen 403 alır.
   */
  @Get('fields/:id/iot')
  async ozet(@Me() me: Principal, @Param('id') id: string, @Query('toprak') toprak?: string) {
    if (toprak !== undefined && !/^[a-z0-9-]{1,40}$/.test(toprak))
      throw new BadRequestException('Toprak türü geçersiz');
    const now = this.now();
    const c = await this.data.runOne(me, 'fields.iot', id, async (q) => {
      const [f] = await q.query<{
        id: string;
        name: string;
        cropId: string | null;
        area: number | null;
      }>(
        `SELECT id, name, crop_id AS "cropId", area_decare::float8 AS area FROM fields WHERE id = $1`,
        [id],
      );
      if (!f) return undefined;
      const cihazlar = await q.query<{ id: string; name: string; kind: string }>(
        `SELECT id, name, kind FROM devices WHERE field_id = $1 AND kind = ANY($2::text[]) ORDER BY created_at`,
        [id, IOT_TURLER],
      );
      const son = await q.query<{ deviceId: string; metric: string; value: number; at: Date }>(
        `SELECT DISTINCT ON (device_id, metric) device_id AS "deviceId", metric, value, at
         FROM device_readings WHERE field_id = $1 AND at > now() - interval '7 days'
         ORDER BY device_id, metric, at DESC`,
        [id],
      );
      const seri = await q.query<{ saat: Date; nem: number }>(
        `SELECT date_trunc('hour', at) AS saat, avg(value)::float8 AS nem FROM device_readings
         WHERE field_id = $1 AND metric = 'soil-moisture' AND at > $2
         GROUP BY 1 ORDER BY 1`,
        [id, new Date(now.getTime() - 48 * 3_600_000)],
      );
      const [soil] = toprak
        ? await q.query<SoilRow>(`SELECT ${SOIL_COLS} FROM soil_types WHERE key = $1`, [toprak])
        : [];
      const [wp] = f.cropId
        ? await q.query<WaterParamRow>(
            `SELECT ${WP_COLS} FROM crop_water_params WHERE crop_id = $1`,
            [f.cropId],
          )
        : [];
      return { f, cihazlar, son, seri, soil, wp };
    });
    const { f, cihazlar, son, seri, soil, wp } = c;
    const nem = son
      .filter((r) => r.metric === 'soil-moisture')
      .sort((a, b) => +new Date(b.at) - +new Date(a.at))[0];
    let oneri:
      | ReturnType<typeof nemdenSulama>
      | { durum: 'cihaz-yok' | 'olcum-yok' | 'toprak-sec' | 'urun-verisi-yok' };
    if (!cihazlar.length) oneri = { durum: 'cihaz-yok' };
    else if (!nem) oneri = { durum: 'olcum-yok' };
    else if (!soil) oneri = { durum: 'toprak-sec' };
    else if (!wp) oneri = { durum: 'urun-verisi-yok' };
    else
      oneri = nemdenSulama({
        theta: nem.value,
        thetaFc: soil.thetaFc,
        thetaWp: soil.thetaWp,
        rootDepthM: wp.rootDepthM,
        p: wp.pTable,
        olcumYasSaat: (now.getTime() - new Date(nem.at).getTime()) / 3_600_000,
        alanDekar: f.area,
      });
    return {
      fieldId: f.id,
      fieldName: f.name,
      cihazlar: cihazlar.map((d) => ({
        ...d,
        son: Object.fromEntries(
          son
            .filter((r) => r.deviceId === d.id)
            .map((r) => [r.metric, { value: r.value, at: new Date(r.at).toISOString() }]),
        ),
      })),
      nemSeri: seri.map((r) => ({ saat: new Date(r.saat).toISOString(), nem: r.nem })),
      oneri,
      azamiYasSaat: NEM_AZAMI_YAS_SAAT,
      kaynaklar: {
        yontem: 'FAO-56 (Allen vd. 1998) denk. 82-84: TAW, RAW, kök bölgesi eksik suyu',
        toprak: soil ? { ad: soil.nameTr, kaynak: soil.source, surum: soil.sourceVersion } : null,
        bitki: wp ? { kaynak: wp.source, surum: wp.sourceVersion } : null,
      },
    };
  }
}
