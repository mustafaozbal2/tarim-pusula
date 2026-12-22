import 'reflect-metadata';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { InMemoryBroker, VirtualDevice } from '@tarim/device-sim';
import { AppModule } from '../api/src/app.module';
import { hashPassword } from '../api/src/auth/password';
import { FakeSmsProvider } from '../api/src/auth/sms';
import { importCropCatalog } from '../api/src/crops';
import { MarketCollector, type MarketSourceConfig } from '../api/src/market/collector';
import { parseBorsaBulletin } from '../api/src/market/parse';
import { readFileSync } from 'node:fs';
import { migrate, PgliteDb, systemTx } from '../api/src/db/db';
import { FakeWeatherProvider, sampleBundle } from '../api/src/weather/openmeteo';

/**
 * Uçtan uca test sunucusu: gerçek API (süreç içi Postgres + sahte SMS) ve mobil uygulamanın
 * web paketi (apps/mobile/dist) aynı süreçte. Test yardımcı uçları /__e2e/* altındadır ve
 * yalnız bu betik tarafından açılır.
 */
const API_PORT = Number(process.env['E2E_API_PORT'] ?? 3111);
const WEB_PORT = Number(process.env['E2E_WEB_PORT'] ?? 8111);
const DIST = resolve(import.meta.dirname, '../mobile/dist');

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.map': 'application/json',
};

// Uçtan uca testler onay düzeneğini (taslak > uzman onayı > yayın) sınar; canlıda onay kapalıdır
// (apps/api/src/onay.ts). Kapalı kipin davranışı apps/api/src/onay.test.ts içinde sınanır.
process.env['UZMAN_ONAYI'] ??= '1';

/** Akaryakıt fiyat sayfalarının sahtesi (22.12.2026 Gaziantep değerleri). */
function yakitSayfasi(url: string): string | null {
  const tablo = (benzin: string, motorin: string) =>
    `<table><tr><th>Şehir</th><th>Kurşunsuz Benzin</th><th>Motorin</th></tr><tr><td>GAZIANTEP</td><td>${benzin}</td><td>${motorin}</td></tr></table>`;
  if (url.includes('petrolofisi')) return tablo('76.90', '91.20');
  if (url.includes('tppd')) return tablo('76,87', '91,12');
  if (url.includes('aytemiz')) return tablo('76,80', '91,10').replace('GAZIANTEP', 'Gaziantep');
  if (url.includes('api.opet'))
    return JSON.stringify([
      {
        districtName: 'ŞEHİTKAMİL',
        prices: [
          { productCode: 'A100', amount: 77.02 },
          { productCode: 'A121', amount: 91.22 },
        ],
      },
    ]);
  return null;
}

async function main() {
  const db = new PgliteDb();
  const sms = new FakeSmsProvider();
  await migrate(db);
  const broker = new InMemoryBroker();
  await importCropCatalog(db);
  // Pazar: dış ağ yok. Borsa bülteni kayıtlı örnekten, tarihi BUGÜN olacak biçimde sunulur.
  const today = new Date();
  const trDate = `${String(today.getDate()).padStart(2, '0')}.${String(today.getMonth() + 1).padStart(2, '0')}.${today.getFullYear()}`;
  const bulletin = readFileSync(
    resolve(import.meta.dirname, '../api/src/market/fixtures/borsa_bulteni.html'),
    'utf8',
  ).replace('19.10.2026', trDate);
  const marketSources: MarketSourceConfig[] = [
    {
      id: 'borsa-bulten',
      name: 'Gaziantep Ticaret Borsası',
      url: 'https://borsa.e2e.test/bulten.html',
      licenseNote: 'e2e',
      formatVersion: 'borsa-bulten-v1',
      parse: parseBorsaBulletin,
      place: {
        id: 'borsa-gaziantep',
        name: 'Gaziantep Ticaret Borsası',
        province: 'Gaziantep',
        lat: 37.0662,
        lon: 37.3833,
        approx: true,
      },
    },
  ];
  const marketFetch = (async (url: string) => {
    const isRobots = url.endsWith('/robots.txt');
    return {
      ok: !isRobots,
      status: isRobots ? 404 : 200,
      text: async () => (isRobots ? '' : (yakitSayfasi(url) ?? bulletin)),
    };
  }) as unknown as typeof fetch;
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.register({
      db,
      sms,
      auth: { otpSecret: 'e2e' },
      broker,
      market: { fetch: marketFetch, sources: marketSources },
      // Dış ağ yok: hava sahte, ensemble üyelerinin hepsi -6 °C (don olasılığı %100).
      // Ana sayfa örnek içeriği (/demo/ornek-icerik): demo ile aynı davranışı sınamak için açık (G22).
      ornekIcerik: true,
      weather: new FakeWeatherProvider((lat, lon) =>
        sampleBundle(lat, lon, { memberMinC: Array.from({ length: 20 }, () => -6) }),
      ),
    }),
    {
      logger: false,
    },
  );
  app.enableCors();
  app.useBodyParser('json', { limit: '1mb' });
  await app.listen(API_PORT);

  let counter = 0;
  const api = (path: string, init?: RequestInit) =>
    fetch(`http://127.0.0.1:${API_PORT}${path}`, init);

  async function newUser() {
    const phone = `+90532${String(7_000_000 + ++counter)}`;
    await api('/auth/otp/request', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ phone }),
    });
    const r = await api('/auth/otp/verify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ phone, code: sms.lastCode(phone) }),
    });
    return { phone, ...((await r.json()) as { token: string; userId: string }) };
  }

  const web = createServer((req, res) => {
    void (async () => {
      const url = new URL(req.url ?? '/', 'http://x');
      res.setHeader('access-control-allow-origin', '*');
      if (url.pathname === '/__e2e/market-collect') {
        const out = await app.get(MarketCollector).runAll({ force: true });
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify(out));
        return;
      }
      if (url.pathname === '/__e2e/user') {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ api: `http://127.0.0.1:${API_PORT}`, ...(await newUser()) }));
        return;
      }
      if (url.pathname === '/__e2e/irrigation') {
        // Test için: tarla + kurulu cihaz + bağlı sanal ESP32 (vana kapalı).
        const u = await newUser();
        const call = async (path: string, body?: unknown) =>
          (await (
            await api(path, {
              method: 'POST',
              headers: { 'content-type': 'application/json', authorization: `Bearer ${u.token}` },
              body: body === undefined ? undefined : JSON.stringify(body),
            })
          ).json()) as Record<string, string>;
        const field = await call('/fields', {
          name: 'Burç Köyü Fıstık Bahçesi',
          lat: 37.1,
          lon: 37.4,
        });
        const dev = await call('/devices', { fieldId: field['id'], name: 'Fıstık bahçesi vanası' });
        const prov = await call(`/devices/${dev['id']}/provision`);
        const device = new VirtualDevice({ id: dev['id']!, secret: prov['secret']!, broker });
        await device.connect();
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ api: `http://127.0.0.1:${API_PORT}`, ...u, deviceId: dev['id'] }));
        return;
      }
      if (url.pathname === '/__e2e/staff') {
        // Test için: verilen rolde panel kullanıcısı (telefonla SMS girişi yapılabilir).
        const u = await newUser();
        const role = url.searchParams.get('role') ?? 'institution_admin';
        await systemTx(db, (q) =>
          q.query('INSERT INTO user_roles(user_id, role, granted_by) VALUES ($1,$2,$1)', [
            u.userId,
            role,
          ]),
        );
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ api: `http://127.0.0.1:${API_PORT}`, ...u }));
        return;
      }
      if (url.pathname === '/__e2e/admin') {
        // G24 testi: yönetici (admin) jetonu; SMS ikinci adımı tamamlanmış.
        const u = await newUser();
        const hash = await hashPassword('Tarla2026');
        await systemTx(db, async (q) => {
          await q.query(
            `INSERT INTO user_roles(user_id, role, granted_by) VALUES ($1,'admin',$1)`,
            [u.userId],
          );
          await q.query('UPDATE users SET password_hash = $2 WHERE id = $1', [u.userId, hash]);
        });
        const post = async (path: string, token: string | null, body?: unknown) =>
          (await (
            await api(path, {
              method: 'POST',
              headers: {
                'content-type': 'application/json',
                ...(token ? { authorization: `Bearer ${token}` } : {}),
              },
              body: body === undefined ? undefined : JSON.stringify(body),
            })
          ).json()) as Record<string, string>;
        const l = await post('/auth/login', null, { phone: u.phone, password: 'Tarla2026' });
        await post('/auth/mfa/sms/request', l['token']!);
        await post('/auth/mfa/sms/verify', l['token']!, { code: sms.lastCode(u.phone) });
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ api: `http://127.0.0.1:${API_PORT}`, token: l['token'] }));
        return;
      }
      if (url.pathname === '/__e2e/approve-frost') {
        // Test için: Antep fıstığı paketini ve çiçeklenme eşiğini (-2 °C) "uzman onaylı" yapar.
        await systemTx(db, async (q) => {
          await q.query(
            `UPDATE crop_pack_versions SET review_status = 'uzman-onayli' WHERE crop_id = 'antep-fistigi'`,
          );
          await q.query(
            `INSERT INTO crop_stages(pack_id, seq, name_tr, frost_critical_c, review_status, source)
             SELECT id, 1, 'Çiçeklenme', -2, 'uzman-onayli', 'e2e' FROM crop_pack_versions
             WHERE crop_id = 'antep-fistigi' ON CONFLICT DO NOTHING`,
          );
        });
        res.end('ok');
        return;
      }
      if (url.pathname === '/__e2e/calendar-seed') {
        // Test için: Antep fıstığı için bugünü kapsayan bir taslak iş ve 10 gün sonra başlayan bir iş.
        const day = 86_400_000;
        const md = (offset: number) => {
          const d = new Date(Date.now() + 3 * 3_600_000 + offset * day);
          return [d.getUTCMonth() + 1, d.getUTCDate()] as const;
        };
        const [sm, sd] = md(-5);
        const [em, ed] = md(20);
        const [lm, ld] = md(10);
        const [xm, xd] = md(25);
        await systemTx(db, async (q) => {
          await q.query(
            `INSERT INTO calendar_templates(crop_id, title, detail, start_month, start_day, end_month, end_day,
               source, source_version, source_date) VALUES
             ('antep-fistigi','Bahçe temizliği','Kuru dalları ve yabani otları temizle.',$1,$2,$3,$4,'e2e Rehberi','v1','2026-01-01'),
             ('antep-fistigi','Budama','Kış budamasını yap.',$5,$6,$7,$8,'e2e Rehberi','v1','2026-01-01')
             ON CONFLICT DO NOTHING`,
            [sm, sd, em, ed, lm, ld, xm, xd],
          );
          if (url.searchParams.get('approve') === '1') {
            await q.query(
              `UPDATE calendar_templates SET review_status = 'uzman-onayli' WHERE source = 'e2e Rehberi'`,
            );
          }
        });
        res.end('ok');
        return;
      }
      if (url.pathname === '/__e2e/announce') {
        // Test için: Gaziantep'e hedefli duyuru (taslak; approve=1 ile onaylı).
        const approve = url.searchParams.get('approve') === '1';
        const count = Math.min(Number(url.searchParams.get('n') ?? 1) || 1, 20);
        if (url.searchParams.get('set') === 'sunum') {
          // Videolu sunum için gerçekçi örnek haberler (yerel, başka il ve ülke geneli).
          const SUNUM: [string, string, string, string | null, number][] = [
            [
              'Gaziantep İl Tarım ve Orman Müdürlüğü',
              'Antep fıstığı bahçelerinde kış budaması eğitimi yapılacak',
              'Şehitkamil ve Nizip ilçelerinde bahçe sahiplerine yönelik kış budaması eğitimi bu hafta ilçe müdürlüklerinde yapılacak.',
              'Gaziantep',
              1,
            ],
            [
              'Gaziantep İl Tarım ve Orman Müdürlüğü',
              'Zeytin ve fıstık fidanı desteği için başvurular sürüyor',
              'Destek başvuruları ilçe tarım müdürlüklerine yapılıyor. Son başvuru günü ve gerekli belgeler için ilçe müdürlüğünüze başvurun.',
              'Gaziantep',
              2,
            ],
            [
              'Eskişehir İl Tarım ve Orman Müdürlüğü',
              "Eskişehir'de buğday ve arpa verimliliğini artırmak için demonstrasyon çalışmaları başladı",
              'Odunpazarı, Seyitgazi ve Sivrihisar’da demonstrasyon parselleri kuruldu. Toplam 140 dekar alanda 27 farklı buğday çeşidi denenecek.',
              'Eskişehir',
              3,
            ],
            [
              'Konya İl Tarım ve Orman Müdürlüğü',
              'Konya’da “Lider Çocuk Tarım Kampı” “Çocuk, Kadın, İklim” Temasıyla Gerçekleştirildi',
              'Kampta çocuklara tarım ve iklim konularında uygulamalı eğitim verildi.',
              'Konya',
              4,
            ],
            [
              'Adana İl Tarım ve Orman Müdürlüğü',
              "Çukurova'da buğday ve arpa ekilişleri tamamlandı",
              'Çukurova Tarım İşletmesi’nde 2026-2027 sezonu ekilişleri bitti. Toplam 23 bin 778 dekar alana arpa ekildi.',
              'Adana',
              5,
            ],
            [
              'TKDK',
              "TKDK Kasım 2026'da 387,7 milyon TL IPARD hibe ödemesi yaptı",
              'Kurum Kasım ayında yatırımcılara toplam 387,7 milyon TL hibe ödemesi gerçekleştirdi.',
              null,
              2,
            ],
            [
              'Tarım ve Orman Bakanlığı',
              '2027 Yılı ÇKS Başvuruları Başlıyor',
              'Çiftçi Kayıt Sistemi başvuruları il ve ilçe tarım müdürlüklerinde alınacak.',
              null,
              3,
            ],
            [
              'TÜİK',
              'Tarım Ürünleri Üretici Fiyat Endeksi, Kasım 2026',
              'Tarım ürünleri üretici fiyat endeksi yıllık bazda değişti. Ayrıntılı tablolar TÜİK sitesindedir.',
              null,
              4,
            ],
            [
              'Tarım ve Orman Bakanlığı',
              '17. Etap Kırsal Kalkınma Yatırımları Hibe Sözleşmesi Askı Listesi Yayınlandı',
              'Askı listesi kurumun resmî sitesinde yayımlandı.',
              null,
              6,
            ],
          ];
          for (const [org, title, body, il, gun] of SUNUM) {
            await systemTx(db, (q) =>
              q.query(
                `INSERT INTO announcements(source_org, title, body, published_at, targeting, review_status)
                 VALUES ($1, $2, $3, now() - ($5 || ' day')::interval, $4::jsonb, 'uzman-onayli')`,
                [
                  org,
                  title,
                  body,
                  JSON.stringify(
                    il
                      ? { places: [{ province: il }], circle: null, cropIds: [] }
                      : { places: [], circle: null, cropIds: [] },
                  ),
                  String(gun),
                ],
              ),
            );
          }
          res.end('ok');
          return;
        }
        for (let i = 1; i <= count; i++) {
          const title =
            count === 1 ? 'Sulama toplantısı duyurusu' : `Sulama toplantısı duyurusu ${i}`;
          await systemTx(db, (q) =>
            q.query(
              `INSERT INTO announcements(source_org, title, body, published_at, targeting, review_status)
               VALUES ('Gaziantep İl Tarım ve Orman Müdürlüğü', $2,
                 'Cuma günü il müdürlüğünde sulama toplantısı yapılacak.', now() - ($3 || ' day')::interval,
                 '{"places":[{"province":"Gaziantep"}],"circle":null,"cropIds":["antep-fistigi"]}'::jsonb, $1)`,
              [approve ? 'uzman-onayli' : 'taslak-uzman-onayi-bekliyor', title, String(i)],
            ),
          );
        }
        res.end('ok');
        return;
      }
      if (url.pathname === '/__e2e/oturum') {
        // Emülatör/telefon tarayıcısı için: kullanıcı + örnek arazi açar, oturumu localStorage'a yazıp ana sayfaya gider.
        // `host` parametresi emülatörde 10.0.2.2 olur (cihazın bilgisayara görünen adresi).
        const host = url.searchParams.get('host') ?? '127.0.0.1';
        const u = await newUser();
        const apiAdresi = `http://${host}:${API_PORT}`;
        const auth = { authorization: `Bearer ${u.token}`, 'content-type': 'application/json' };
        for (const f of [
          {
            name: 'Burç Köyü Antep fıstığı',
            lat: 37.09,
            lon: 37.36,
            cropId: 'antep-fistigi',
            areaDecare: 40,
          },
          { name: 'Yayla zeytinliği', lat: 37.05, lon: 37.41, cropId: 'zeytin', areaDecare: 25 },
          { name: 'Domates serası', lat: 37.07, lon: 37.38, cropId: 'domates', areaDecare: 6 },
        ])
          await api('/fields', { method: 'POST', headers: auth, body: JSON.stringify(f) });
        res.setHeader('content-type', 'text/html; charset=utf-8');
        res.end(
          `<script>localStorage.setItem('config.apiUrl',${JSON.stringify(apiAdresi)});localStorage.setItem('session.token',${JSON.stringify(u.token)});location.replace('/');</script>`,
        );
        return;
      }
      if (url.pathname === '/__e2e/health') {
        res.end('ok');
        return;
      }
      if (url.pathname === '/__e2e/otp') {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ code: sms.lastCode(url.searchParams.get('phone') ?? '') }));
        return;
      }
      const safe = normalize(url.pathname).replace(/^([/\\])+/, '');
      let file = join(DIST, safe);
      if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) {
        file = join(DIST, 'index.html'); // tek sayfa uygulaması
      }
      res.setHeader('content-type', MIME[extname(file)] ?? 'application/octet-stream');
      createReadStream(file).pipe(res);
    })().catch((e) => {
      res.statusCode = 500;
      res.end(String(e));
    });
  });
  web.listen(WEB_PORT, () => console.log(`e2e hazır: web ${WEB_PORT}, api ${API_PORT}`));
}

void main();
