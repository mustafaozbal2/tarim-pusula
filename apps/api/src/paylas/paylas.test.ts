/* eslint-disable @typescript-eslint/no-explicit-any -- testlerde yanıt gövdesi serbest biçimli */
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../app.module';
import { FakeSmsProvider } from '../auth/sms';
import { migrate, systemTx } from '../db/db';
import { createTestDb } from '../db/testdb';
import { Places } from '../places';

/** Paylaşım kartı (G44) ve İlçe Tarım Müdürlüğü iletişimi. */
import { ilMudurlugu, mudurlukBul, paylasimMesaji } from './paylas.controller';

const db = createTestDb();
const sms = new FakeSmsProvider();
let app: INestApplication;
let base: string;

async function call(method: string, path: string, token?: string, body?: unknown) {
  const res = await fetch(base + path, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? (JSON.parse(text) as any) : undefined };
}
async function login(phone: string) {
  await call('POST', '/auth/otp/request', undefined, { phone });
  const r = await call('POST', '/auth/otp/verify', undefined, { phone, code: sms.lastCode(phone) });
  return r.body as { token: string; userId: string };
}

let kisi: { token: string; userId: string };

beforeAll(async () => {
  await migrate(db);
  app = await NestFactory.create(
    AppModule.register({ db, sms, auth: { otpSecret: 'test' }, places: Places.load() }),
    { logger: false },
  );
  await app.listen(0);
  base = await app.getUrl();
  kisi = await login('+905321610001');
}, 120_000);
afterAll(async () => {
  await app?.close();
});

describe('Paylaşım kartı', () => {
  it('uyarı kartı: kısa bağlantı, hazır mesaj, herkese açık Open Graph sayfası', async () => {
    const r = await call('POST', '/paylas', kisi.token, {
      tur: 'uyari',
      baslik: 'Don uyarısı: Akhisar, bu gece -2 °C',
      metin: 'Gece 03:00 ile 07:00 arası don bekleniyor. <script>x</script>',
      kaynak: 'Open-Meteo tahmini, 15.12.2026',
    });
    expect(r.status).toBe(201);
    expect(r.body.url).toMatch(/\/p\/[A-Za-z0-9]{8}$/);
    expect(r.body.mesaj).toContain('*Don uyarısı: Akhisar, bu gece -2 °C*');
    expect(r.body.mesaj).toContain('Tarım Pusula ile paylaşıldı');
    // aynı içerik yeniden paylaşılırsa aynı bağlantı
    const r2 = await call('POST', '/paylas', kisi.token, {
      tur: 'uyari',
      baslik: 'Don uyarısı: Akhisar, bu gece -2 °C',
      metin: 'Gece 03:00 ile 07:00 arası don bekleniyor. <script>x</script>',
      kaynak: 'Open-Meteo tahmini, 15.12.2026',
    });
    expect(r2.body.kod).toBe(r.body.kod);
    const res = await fetch(`${base}/p/${r.body.kod}`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<meta property="og:site_name" content="Tarım Pusula">');
    expect(html).toContain('og-uyari.jpg');
    expect(html).not.toContain('<script>x');
    expect((await fetch(`${base}/p/YOKYOKYO`)).status).toBe(404);
    expect(
      (await call('POST', '/paylas', undefined, { tur: 'uyari', baslik: 'x', metin: '' })).status,
    ).toBe(401);
  });

  it('ilan kartı Pusula Pazar adıyla; kapalı ilan paylaşılamaz', async () => {
    await call('PUT', '/pazar/profil', kisi.token, {
      rol: 'ciftci',
      province: 'Manisa',
      kvkk: true,
    });
    const i = await call('POST', '/pazar/ilanlar', kisi.token, {
      kategori: 'traktor',
      baslik: 'Satılık traktör',
      aciklama: 'Temiz.',
      fiyatTl: 500000,
      durumUrun: 'ikinci-el',
    });
    const r = await call('POST', '/paylas', kisi.token, { tur: 'ilan', id: i.body.id });
    expect(r.status).toBe(201);
    expect(r.body.mesaj).toContain('500.000 TL');
    expect(r.body.mesaj).toContain('Pusula Pazar ile paylaşıldı');
    const html = await (await fetch(`${base}/p/${r.body.kod}`)).text();
    expect(html).toContain('content="Pusula Pazar"');
    expect(html).toContain('kapora göndermeyin');
    await call('POST', `/pazar/ilanlar/${i.body.id}/kaldir`, kisi.token);
    expect((await call('POST', '/paylas', kisi.token, { tur: 'ilan', id: i.body.id })).status).toBe(
      404,
    );
  });

  it('duyuru kartı kurum kaynağıyla', async () => {
    const [a] = await systemTx(db, (q) =>
      q.query<{ id: string }>(
        `INSERT INTO announcements(source_org, title, body, source_url, published_at)
         VALUES ('Manisa İl Tarım ve Orman Müdürlüğü', 'Zeytin fidanı desteği başvuruları başladı',
                 'Başvurular 30 Aralık''a kadar.', 'https://manisa.tarimorman.gov.tr/x', now()) RETURNING id`,
      ),
    );
    const r = await call('POST', '/paylas', kisi.token, { tur: 'duyuru', id: a!.id });
    expect(r.body.mesaj).toContain('Kaynak: Manisa İl Tarım ve Orman Müdürlüğü');
  });

  it('mesaj biçimi saf işlev', () => {
    expect(
      paylasimMesaji({ tur: 'kiralik', hedef: null, baslik: 'B', metin: 'M', kaynak: null }, 'u'),
    ).toBe('*B*\nM\n\nTarım Pusula ile paylaşıldı: u');
  });
});

describe('İlçe Tarım Müdürlüğü', () => {
  it('il müdürlüğü sitesi her il için bulunur; uç giriş ister', async () => {
    expect(ilMudurlugu('manisa')?.site).toBe('https://manisa.tarimorman.gov.tr/');
    expect(ilMudurlugu('Şanlıurfa')?.site).toContain('tarimorman.gov.tr');
    const r = await call('GET', '/ilce-mudurlugu?il=Manisa&ilce=Akhisar', kisi.token);
    expect(r.status).toBe(200);
    expect(r.body.ilMudurlugu.ad).toContain('Manisa');
    const m = mudurlukBul('Manisa', 'Akhisar');
    if (m) expect(m.telefon).toMatch(/^0\d{3} \d{3} \d{2} \d{2}$/);
    expect((await call('GET', '/ilce-mudurlugu?il=Manisa')).status).toBe(401);
  });
});
