/* eslint-disable @typescript-eslint/no-explicit-any -- testlerde yanıt gövdesi serbest biçimli */
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NotificationJob } from '@tarim/workers';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from './app.module';
import { FakeSmsProvider } from './auth/sms';
import { importCropCatalog } from './crops';
import { DataService } from './data.service';
import { migrate, systemTx } from './db/db';
import { createTestDb } from './db/testdb';
import type { NuviaClient } from './nuvia/client';
import { Places } from './places';
import { NotifyService } from './weather/notify';

/** G37: Hastalık ve Zararlı Radarı + Çiftçi Maliyet Defteri. */

const db = createTestDb();
const sms = new FakeSmsProvider();
const places = Places.load();
let app: INestApplication;
let base: string;

// Fotoğraf teşhisi: sahte Nuvia, katalog kodu ve güven döndürür.
let nuviaKod: string | null = 'zeytin-halkali-leke';
let nuviaGuven: number | null = 80;
const nuvia: NuviaClient = {
  id: 'sahte',
  soruCevapla: async () => ({
    metin: 'Yaprakta halkalı leke olabilir.',
    kaynak: 'Nuvia (yapay zekâ)',
    guven: nuviaGuven,
    olasilar: ['Halkalı leke'],
    hastalikKodu: nuviaKod,
  }),
};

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
const sql = <T = Record<string, unknown>>(text: string, params: unknown[] = []) =>
  systemTx(db, (q) => q.query<T>(text, params));
const TR_BUGUN = `(now() at time zone 'Europe/Istanbul')::date`;
const GORSEL = { mime: 'image/jpeg', base64: '/9j/' + 'A'.repeat(200) };

type Kisi = Awaited<ReturnType<typeof login>>;
let ali: Kisi;
let veli: Kisi;
const ciftciler: Kisi[] = [];
const tarlalar: string[] = [];

async function tarla(k: Kisi, il: string, ilce: string, urun: string, alan = 10): Promise<string> {
  const id = (
    await call('POST', '/fields', k.token, { name: `${urun} ${ilce}`, lat: 38.9, lon: 27.8 })
  ).body.id as string;
  await sql(
    `UPDATE fields SET province = $2, district = $3, crop_id = $4, area_decare = $5 WHERE id = $1`,
    [id, il, ilce, urun, alan],
  );
  return id;
}

beforeAll(async () => {
  await migrate(db);
  await importCropCatalog(db);
  app = await NestFactory.create(
    AppModule.register({ db, sms, auth: { otpSecret: 'test' }, places, nuvia }),
    { logger: false },
  );
  await app.listen(0);
  base = await app.getUrl();
  ali = await login('+905321370001');
  veli = await login('+905321370002');
  tarlalar.push(await tarla(ali, 'Manisa', 'Akhisar', 'zeytin', 40));
  tarlalar.push(await tarla(veli, 'İzmir', 'Bergama', 'domates', 5));
  for (let i = 3; i <= 6; i++) {
    const k = await login(`+90532137000${i}`);
    ciftciler.push(k);
    await tarla(k, 'Manisa', 'Akhisar', 'zeytin');
  }
  // Hal fiyatı: zeytin 12 TL/kg (Manisa hali).
  await sql(
    `INSERT INTO market_sources(id, name, license_note) VALUES ('g37','Manisa Hali','test')`,
  );
  await sql(
    `INSERT INTO market_places(id, source_id, name, province) VALUES ('g37-p','g37','Manisa Hali','Manisa')`,
  );
  await sql(
    `INSERT INTO market_prices(source_id, place_id, crop_id, product_name, price_min, price_max,
       price_date, fetched_at, source_version, source_url, raw_sha256)
     VALUES ('g37','g37-p','zeytin','Zeytin',10,14, ${TR_BUGUN}, now(),'v1','https://hal.test',$1)`,
    ['c'.repeat(64)],
  );
});
afterAll(async () => {
  await app.close();
  await db.close();
});

describe('maliyet defteri', () => {
  it('giriş gerekir; kategoriler listelenir', async () => {
    expect((await call('GET', '/maliyet')).status).toBe(401);
    const k = await call('GET', '/maliyet/kategoriler', ali.token);
    expect(k.body.map((x: any) => x.kod)).toContain('gubre');
  });

  it('kayıt ekler; tarla özeti, kilo maliyeti ve hal karşılaştırması', async () => {
    const f = tarlalar[0]!;
    for (const k of [
      { tur: 'gider', kategori: 'gubre', tutar: 6000 },
      { tur: 'gider', kategori: 'iscilik', tutar: 4000 },
      { tur: 'gelir', kategori: 'urun-satisi', tutar: 9000, miktar: 1000, birim: 'kg' },
    ])
      expect((await call('POST', '/maliyet', ali.token, { ...k, fieldId: f })).status).toBe(201);
    const r = await call('GET', `/maliyet?field=${f}`, ali.token);
    expect(r.status).toBe(200);
    expect(r.body.tarla).toMatchObject({ id: f, cropName: 'Zeytin', area: 40 });
    expect(r.body.kayitlar).toHaveLength(3);
    expect(r.body.ozet).toMatchObject({
      toplamGider: 10000,
      toplamGelir: 9000,
      net: -1000,
      dekarBasiGider: 250,
      kiloMaliyeti: 10,
      verimKaynagi: 'satis',
    });
    // Hal: (10+14)/2 = 12 TL; maliyet 10 TL/kg -> kâr, marj %16,7
    expect(r.body.hal).toMatchObject({ fiyat: 12, kaynakUrl: 'https://hal.test' });
    expect(r.body.hal.karsilastirma).toMatchObject({ durum: 'kar', farkKg: 2 });
  });

  it('tüm tarlalar özeti ve beklenen verim', async () => {
    const t = await call('GET', '/maliyet/tarlalar', ali.token);
    expect(t.body.tarlalar[0]).toMatchObject({ toplamGider: 10000, kayit: 3 });
    const f = tarlalar[0]!;
    const y = new Date().getFullYear().toString();
    expect(
      (await call('PUT', '/maliyet/verim', ali.token, { fieldId: f, sezon: y, verimKg: 4000 }))
        .status,
    ).toBe(200);
    // Satış kaydı olduğu için gerçek satış kilosu tahmini geçer.
    expect((await call('GET', `/maliyet?field=${f}`, ali.token)).body.verimKg).toBe(4000);
  });

  it('geçersiz kayıt reddedilir: tür-kategori uyuşmazlığı, sıfır tutar', async () => {
    expect(
      (await call('POST', '/maliyet', ali.token, { tur: 'gelir', kategori: 'gubre', tutar: 5 }))
        .status,
    ).toBe(400);
    expect(
      (await call('POST', '/maliyet', ali.token, { tur: 'gider', kategori: 'gubre', tutar: 0 }))
        .status,
    ).toBe(400);
  });

  it('başkası göremez, silemez, tarlasına yazamaz', async () => {
    const f = tarlalar[0]!;
    const v = await call('GET', `/maliyet`, veli.token);
    expect(v.body.kayitlar).toEqual([]);
    const id = (await call('GET', `/maliyet?field=${f}`, ali.token)).body.kayitlar[0].id;
    expect((await call('DELETE', `/maliyet/${id}`, veli.token)).status).toBe(404);
    const yaz = await call('POST', '/maliyet', veli.token, {
      tur: 'gider',
      kategori: 'gubre',
      tutar: 10,
      fieldId: f,
    });
    expect(yaz.status).toBeGreaterThanOrEqual(400);
    expect((await call('DELETE', `/maliyet/${id}`, ali.token)).status).toBe(204);
  });

  it('sesle kayıt taslak döndürür, kaydetmez', async () => {
    const once = (await call('GET', '/maliyet', ali.token)).body.kayitlar.length;
    const r = await call('POST', '/maliyet/sesten', ali.token, {
      metin: 'dün mazot aldım 3.500 lira',
    });
    expect(r.body).toMatchObject({ tur: 'gider', kategori: 'yakit', tutar: 3500, tam: true });
    expect(r.body.tarih).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect((await call('GET', '/maliyet', ali.token)).body.kayitlar.length).toBe(once);
  });
});

describe('hastalık ve zararlı radarı', () => {
  it('fotoğraflı teşhis kişisiz kaydedilir; aynı gün tekrar sayılmaz; düşük güven sayılmaz', async () => {
    const foto = (k: Kisi) =>
      call('POST', '/robot/foto', k.token, { urun: 'zeytin', gorsel: GORSEL });
    expect((await foto(ali)).status).toBe(200);
    await foto(ali); // aynı gün ikinci fotoğraf
    let n = await sql<{ n: number }>(`SELECT count(*)::int AS n FROM teshis_kayitlari`);
    expect(n[0]!.n).toBe(1);
    const satir = (await sql<any>(`SELECT * FROM teshis_kayitlari`))[0];
    expect(satir).toMatchObject({
      hastalik: 'zeytin-halkali-leke',
      province: 'Manisa',
      district: 'Akhisar',
    });
    nuviaGuven = 40;
    await foto(ciftciler[0]!);
    n = await sql<{ n: number }>(`SELECT count(*)::int AS n FROM teshis_kayitlari`);
    expect(n[0]!.n).toBe(1);
    nuviaGuven = 80;
    nuviaKod = 'uydurma-kod';
    await foto(ciftciler[0]!);
    n = await sql<{ n: number }>(`SELECT count(*)::int AS n FROM teshis_kayitlari`);
    expect(n[0]!.n).toBe(1);
    nuviaKod = 'zeytin-halkali-leke';
  });

  it('eşik altında "izleniyor", eşikte uyarı; bölge görünümü yakını öne alır', async () => {
    await call('POST', '/robot/foto', ciftciler[0]!.token, { urun: 'zeytin', gorsel: GORSEL });
    let r = await call('GET', '/radar?kapsam=bolge', ali.token);
    expect(r.status).toBe(200);
    expect(r.body.uyarilar).toEqual([]);
    expect(r.body.izlenen[0]).toMatchObject({ kod: 'zeytin-halkali-leke', ciftci: 2, yakin: true });
    // 3 farklı çiftçi, toplam 5 kayıt: eşiği geçer (geçmiş günlerin kayıtları doğrudan eklenir).
    for (const k of ciftciler.slice(1, 4))
      await call('POST', '/robot/foto', k.token, { urun: 'zeytin', gorsel: GORSEL });
    r = await call('GET', '/radar?kapsam=bolge', ali.token);
    expect(r.body.uyarilar[0]).toMatchObject({
      il: 'Manisa',
      ilce: 'Akhisar',
      kod: 'zeytin-halkali-leke',
      seviye: 'dikkat',
      ciftci: 5,
      yakin: true,
      urunumu: true,
    });
    expect(r.body.uyarilar[0].belirtiler.length).toBeGreaterThan(0);
    // Kişi bilgisi dönmez.
    expect(JSON.stringify(r.body)).not.toContain(ali.userId);
  });

  it('başka ilin çiftçisi kendi bölgesinde görmez, Türkiye görünümünde görür', async () => {
    const b = await call('GET', '/radar?kapsam=bolge', veli.token);
    expect(b.body.uyarilar).toEqual([]);
    const t = await call('GET', '/radar?kapsam=turkiye', veli.token);
    expect(t.body.uyarilar[0]).toMatchObject({ il: 'Manisa', yakin: false, urunumu: false });
    expect(t.body.iller[0]).toMatchObject({ il: 'Manisa' });
    expect(t.body.iller[0].sorunlar[0]).toMatchObject({ kod: 'zeytin-halkali-leke', ciftci: 5 });
  });

  it('bildirim: o ildeki zeytin çiftçilerine haftada bir; başka il ve ürün almaz', async () => {
    await sql(
      `INSERT INTO push_tokens(user_id, token, platform) VALUES ($1,'ExponentPushToken[g37-ali]','android'),
       ($2,'ExponentPushToken[g37-veli]','android')`,
      [ali.userId, veli.userId],
    );
    const isler: NotificationJob[] = [];
    const kuyruk = {
      enqueue: async (j: NotificationJob) => {
        isler.push(j);
        await sql(`INSERT INTO notification_log(dedupe_key, user_id, kind) VALUES ($1,$2,'info')`, [
          j.dedupeKey,
          j.userId,
        ]);
      },
      process: async () => async () => undefined,
    };
    // Yarın yerel 12:00; teşhisler bir saat öncesine çekilir (test günün saatinden bağımsız).
    const ogle = new Date(Date.now() + 86_400_000);
    ogle.setUTCHours(9, 0, 0, 0);
    await sql(`UPDATE teshis_kayitlari SET created_at = $1::timestamptz - interval '1 hour'`, [
      ogle,
    ]);
    const tara = () =>
      new NotifyService(
        app.get(DataService),
        {} as never,
        () => ogle,
        kuyruk,
        {} as never,
        undefined,
        undefined,
        places,
      ).scanRadar();
    const r = await tara();
    expect(r.checked).toBe(1);
    expect(isler.map((j) => j.userId)).toEqual([ali.userId]);
    expect(isler[0]!.title).toContain('Zeytin halkalı leke');
    expect(isler[0]!.data).toEqual({ kind: 'radar' });
    expect((await tara()).queued).toBe(0); // aynı hafta ikinci kez gitmez
  });

  it('katalog: ürüne göre süzülür ve kaynak gösterir', async () => {
    const k = await call('GET', '/radar/katalog?urun=zeytin', ali.token);
    expect(k.body.kaynak).toMatch(/Zirai Mücadele/);
    expect(k.body.sorunlar.every((s: any) => s.gruplar.includes('zeytin'))).toBe(true);
  });
});

describe('üretim planlaması (G38)', () => {
  it('resmî üretim değişimi + yeterlilik + ilçe havza deseni; açıklar önce', async () => {
    expect((await call('GET', '/uretim-planlama')).status).toBe(401);
    const r = await call('GET', '/uretim-planlama', ali.token);
    expect(r.status).toBe(200);
    expect(r.body.bolge).toMatchObject({ il: 'Manisa', ilce: 'Akhisar' });
    expect(r.body.bolge.havzaUrunleri.map((u: any) => u.id)).toContain('bugday');
    const urunler = r.body.urunler as any[];
    // Üç buğday türü tek satır
    const bugday = urunler.filter((u) => u.urunTuik === 'Buğday');
    expect(bugday).toHaveLength(1);
    expect(bugday[0]).toMatchObject({
      uretim2024: 20800000,
      uretim2025: 17950000,
      degisimPct: -13.7,
      yeterlilikPct: 104.3,
      sinyal: 'dengede',
      bolgemde: true,
    });
    // Ayçiçeği: yeterlilik %63,2 -> açık; ilk satırlar açık sinyalli
    expect(urunler.find((u) => u.urunTuik === 'Ayçiçeği').sinyal).toMatch(/^acik/);
    expect(urunler[0].sinyal).toMatch(/^acik/);
    expect(urunler.at(-1).sinyal).toBe('fazla');
    expect(r.body.kaynaklar[0].url).toMatch(/^https:\/\/istatistik\.tarimorman\.gov\.tr/);
  });
});
