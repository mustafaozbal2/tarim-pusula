import 'reflect-metadata';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from '../api/src/app.module';
import { hashPassword } from '../api/src/auth/password';
import { FakeSmsProvider } from '../api/src/auth/sms';
import { importCropCatalog } from '../api/src/crops';
import { migrate, PgliteDb, systemTx } from '../api/src/db/db';
import { Places } from '../api/src/places';

/**
 * Pusula Pazar uçtan uca test sunucusu: gerçek API (süreç içi Postgres, sahte SMS) ve pazar uygulamasının web paketi.
 * Dış ağa çıkmaz. /__e2e/* yardımcı uçları yalnız bu betikte vardır.
 */
const API_PORT = Number(process.env['PAZAR_API_PORT'] ?? 3121);
const WEB_PORT = Number(process.env['PAZAR_WEB_PORT'] ?? 8121);
const DIST = resolve(process.env['PAZAR_DIST'] ?? join(import.meta.dirname, '../pazar/dist-e2e'));
const PANEL_PORT = Number(process.env['PAZAR_PANEL_PORT'] ?? 8122);
const PANEL_DIST = resolve(import.meta.dirname, '../panel/.next-statik');
const SIFRE = 'Pazar2026';
/** Canlıdaki ADMIN_PHONES değişkeninin karşılığı. */
const YONETICI = '+905339990099';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

interface KisiIstek {
  rol: 'ciftci' | 'esnaf' | 'bayi';
  il: string;
  ilce?: string;
  ad?: string;
  /** Çiftçinin tarlasındaki ürün (sulama katalogu kimliği). */
  urun?: string;
  onayli?: boolean;
}

async function main() {
  const db = new PgliteDb();
  const sms = new FakeSmsProvider();
  await migrate(db);
  await importCropCatalog(db);
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.register({
      db,
      sms,
      auth: { otpSecret: 'e2e', adminPhones: [YONETICI] },
      places: Places.load(),
    }),
    { logger: false },
  );
  app.enableCors();
  app.useBodyParser('json', { limit: '1mb' });
  await app.listen(API_PORT);
  const hash = await hashPassword(SIFRE);

  // Hal fiyatı örneği: kaynaklı satır (gerçek toplayıcının yazdığı biçimde), tarihi bugün.
  await systemTx(db, async (q) => {
    await q.query(
      `INSERT INTO market_sources(id, name, url, license_note) VALUES ('e2e-hal', 'E2E Hal', 'https://hal.e2e.test', 'e2e')`,
    );
    await q.query(
      `INSERT INTO market_places(id, source_id, name, province) VALUES
         ('e2e-izmir', 'e2e-hal', 'İzmir Hali', 'İzmir'), ('e2e-antep', 'e2e-hal', 'Gaziantep Hali', 'Gaziantep')`,
    );
    await q.query(
      `INSERT INTO market_prices(source_id, place_id, crop_id, product_name, price_min, price_max, price_date, fetched_at, source_version, source_url, raw_sha256)
       SELECT 'e2e-hal', y, c, ad, en, cok, (now() AT TIME ZONE 'Europe/Istanbul')::date - 1, now(), 'e2e', 'https://hal.e2e.test', repeat('a', 64)
       FROM (VALUES ('e2e-izmir', 'domates', 'Domates (sera)', 28, 36), ('e2e-antep', 'domates', 'Domates', 25, 32),
                    ('e2e-izmir', NULL, 'Elma Starking', 30, 42)) v(y, c, ad, en, cok)`,
    );
  });

  let sayac = 0;
  async function kisi(b: KisiIstek) {
    const no = ++sayac;
    const phone = `+90533${String(7_000_000 + no)}`;
    const post = async (yol: string, token: string | null, body: unknown, method = 'POST') => {
      const r = await fetch(`http://127.0.0.1:${API_PORT}${yol}`, {
        method,
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
      const j = (await r.json()) as Record<string, string>;
      if (!r.ok) throw new Error(`${yol} ${r.status} ${JSON.stringify(j)}`);
      return j;
    };
    await post('/auth/otp/request', null, { phone });
    const u = await post('/auth/otp/verify', null, { phone, code: sms.lastCode(phone) });
    await systemTx(db, (q) =>
      q.query('UPDATE users SET password_hash = $2, display_name = $3 WHERE id = $1', [
        u['userId'],
        hash,
        b.ad ?? null,
      ]),
    );
    if (b.urun) {
      const f = await post('/fields', u['token']!, { name: 'Tarla', lat: 38.9, lon: 27.8 });
      await systemTx(db, (q) =>
        q.query('UPDATE fields SET province = $2, district = $3, crop_id = $4 WHERE id = $1', [
          f['id'],
          b.il,
          b.ilce ?? null,
          b.urun,
        ]),
      );
    }
    await post(
      '/pazar/profil',
      u['token']!,
      {
        rol: b.rol,
        isletmeAdi: b.ad ?? null,
        vergiNo: b.rol === 'ciftci' ? null : String(1_000_000_000 + no),
        province: b.il,
        district: b.ilce ?? null,
        kvkk: true,
      },
      'PUT',
    );
    if (b.onayli !== false) await onayla(phone);
    return { phone, sifre: SIFRE, token: u['token'], userId: u['userId'] };
  }
  /** Yönetici onayı yerine: panel akışı apps/api testlerinde sınanır. */
  const onayla = (phone: string) =>
    systemTx(db, (q) =>
      q.query(
        `UPDATE pazar_profiller SET durum = 'onayli' WHERE user_id = (SELECT id FROM users WHERE phone = $1)`,
        [phone],
      ),
    );

  createServer((req, res) => {
    void (async () => {
      const url = new URL(req.url ?? '/', 'http://x');
      const json = (v: unknown) => {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify(v));
      };
      if (url.pathname === '/__e2e/health') return res.end('ok');
      if (url.pathname === '/__e2e/kisi')
        return json(await kisi(JSON.parse(url.searchParams.get('b') ?? '{}') as KisiIstek));
      if (url.pathname === '/__e2e/onayla') {
        await onayla(url.searchParams.get('phone') ?? '');
        return json({});
      }
      if (url.pathname === '/__e2e/otp')
        return json({ code: sms.lastCode(url.searchParams.get('phone') ?? '') });
      let dosya = join(DIST, normalize(url.pathname).replace(/^([/\\])+/, ''));
      if (!dosya.startsWith(DIST) || !existsSync(dosya) || statSync(dosya).isDirectory())
        dosya = join(DIST, 'index.html'); // tek sayfa uygulaması
      res.setHeader('content-type', MIME[extname(dosya)] ?? 'application/octet-stream');
      // Eski sürümle karşılaştırma için: paketteki canlı sunucu adresi yerel sunucuya çevrilir.
      if (extname(dosya) === '.js')
        return res.end(
          readFileSync(dosya, 'utf8').replaceAll(
            'https://tarim-pusula-api.onrender.com',
            `http://127.0.0.1:${API_PORT}`,
          ),
        );
      createReadStream(dosya).pipe(res);
    })().catch((e) => {
      res.statusCode = 500;
      res.end(String(e));
    });
  }).listen(WEB_PORT, () => console.log(`pazar e2e hazır: web ${WEB_PORT}, api ${API_PORT}`));
}

/** Panelin statik derlemesi; düz dosya barındırıcısı gibi yalnız klasör/index.html sunar. */
createServer((req, res) => {
  const yol = normalize(new URL(req.url ?? '/', 'http://x').pathname).replace(/^([/\\])+/, '');
  let dosya = join(PANEL_DIST, yol);
  if (existsSync(dosya) && statSync(dosya).isDirectory()) dosya = join(dosya, 'index.html');
  if (!dosya.startsWith(PANEL_DIST) || !existsSync(dosya)) {
    res.statusCode = 404;
    return res.end();
  }
  res.setHeader('content-type', MIME[extname(dosya)] ?? 'application/octet-stream');
  createReadStream(dosya).pipe(res);
}).listen(PANEL_PORT);

void main();
