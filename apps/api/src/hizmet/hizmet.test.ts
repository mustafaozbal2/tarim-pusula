/* eslint-disable @typescript-eslint/no-explicit-any -- testlerde yanıt gövdesi serbest biçimli */
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { cepTelefonu } from '@tarim/schemas';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../app.module';
import { FakeSmsProvider } from '../auth/sms';
import { migrate } from '../db/db';
import { createTestDb } from '../db/testdb';
import { Places } from '../places';
import { puanOzeti, yakindakiler } from './hizmet.controller';

/** "Arazime Bakan": hizmet kartı, yakındakiler, iletişim ve puan. */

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
type Kisi = Awaited<ReturnType<typeof login>>;
let memur: Kisi; // Gaziantep'te arazisi var, şehirde yaşıyor
let yakin: Kisi; // 3 km ötede traktörlü çiftçi
let uzak: Kisi; // 40 km ötede, yarıçapı 10 km
let baska: Kisi;
let tarla: string;

const kart = (over: Record<string, unknown> = {}) => ({
  ad: 'Ahmet Usta',
  telefon: '0532 111 22 33',
  isler: ['surme', 'ilaclama'],
  ekipman: {
    traktorMarka: 'New Holland',
    traktorModel: 'TD75',
    beygir: 75,
    aletler: ['pulluk', 'romork'],
  },
  aciklama: 'Hafta sonu da çalışırım.',
  lat: 37.09,
  lon: 37.36,
  yaricapKm: 15,
  ...over,
});

beforeAll(async () => {
  await migrate(db);
  app = await NestFactory.create(
    AppModule.register({ db, sms, auth: { otpSecret: 'test' }, places: Places.load() }),
    {
      logger: false,
    },
  );
  await app.listen(0);
  base = await app.getUrl();
  memur = await login('+905321410001');
  yakin = await login('+905321410002');
  uzak = await login('+905321410003');
  baska = await login('+905321410004');
  tarla = (
    await call('POST', '/fields', memur.token, { name: 'Zeytinlik', lat: 37.066, lon: 37.383 })
  ).body.id;
}, 120_000);

afterAll(async () => {
  await app?.close();
});

describe('saf kurallar', () => {
  it('telefon biçimleri tek biçime iner, yanlış numara reddedilir', () => {
    expect(cepTelefonu('0532 111 22 33')).toBe('+905321112233');
    expect(cepTelefonu('+90 (532) 111-22-33')).toBe('+905321112233');
    expect(cepTelefonu('5321112233')).toBe('+905321112233');
    expect(cepTelefonu('0212 111 22 33')).toBeNull();
    expect(cepTelefonu('123')).toBeNull();
  });
  it('puan özeti ve sıralama: önce yakınlık, aynı km diliminde yüksek puan', () => {
    expect(puanOzeti([])).toEqual({ ortalama: null, sayi: 0 });
    expect(puanOzeti([5, 4, 4])).toEqual({ ortalama: 4.3, sayi: 3 });
    const a = { lat: 37.07, lon: 37.38, isler: ['surme'], yaricapKm: 10, puan: 3, k: 'a' };
    const b = { lat: 37.071, lon: 37.381, isler: ['surme'], yaricapKm: 10, puan: 5, k: 'b' };
    const c = { lat: 37.5, lon: 37.38, isler: ['surme'], yaricapKm: 10, puan: 5, k: 'c' }; // ~48 km, yarıçap dışı
    const d = { lat: 37.07, lon: 37.38, isler: ['hasat'], yaricapKm: 10, puan: 5, k: 'd' };
    const r = yakindakiler([a, b, c, d], { lat: 37.066, lon: 37.383 }, 'surme');
    expect(r.map((x) => x.k)).toEqual(['b', 'a']);
  });
});

describe('Arazime Bakan uçları', () => {
  it('kart açılır, yanlış telefon ve iş reddedilir; köy bilgisi eklenir', async () => {
    expect((await call('PUT', '/hizmet/benim', yakin.token, kart({ telefon: '123' }))).status).toBe(
      400,
    );
    expect(
      (await call('PUT', '/hizmet/benim', yakin.token, kart({ isler: ['uzay'] }))).status,
    ).toBe(400);
    expect((await call('PUT', '/hizmet/benim', yakin.token, kart({ isler: [] }))).status).toBe(400);
    const r = await call('PUT', '/hizmet/benim', yakin.token, kart());
    expect(r.status).toBe(200);
    expect(r.body.kart.telefon).toBe('+905321112233');
    expect(r.body.kart.il).toBe('Gaziantep');
    expect(r.body.puan).toEqual({ ortalama: null, sayi: 0 });
    await call(
      'PUT',
      '/hizmet/benim',
      uzak.token,
      kart({ ad: 'Uzak', lat: 37.42, lon: 37.38, yaricapKm: 10 }),
    );
    expect((await call('GET', '/hizmet/benim')).status).toBe(401);
  });

  it('arazi sahibi yalnız yarıçap içindekileri görür; kendini görmez; başkasının arazisi 403', async () => {
    const r = await call('GET', `/hizmet/yakin?fieldId=${tarla}`, memur.token);
    expect(r.status).toBe(200);
    expect(r.body.kisiler.map((k: any) => k.ad)).toEqual(['Ahmet Usta']);
    expect(r.body.kisiler[0].mesafeKm).toBeGreaterThan(1);
    expect(r.body.kisiler[0].mesafeKm).toBeLessThan(5);
    expect(r.body.kisiler[0]).not.toHaveProperty('lat');
    // görüntülenme: aynı gün aynı kişi bir kez sayılır
    expect(r.body.kisiler[0].goruntulenme).toBe(1);
    const r2 = await call('GET', `/hizmet/yakin?fieldId=${tarla}`, memur.token);
    expect(r2.body.kisiler[0].goruntulenme).toBe(1);
    expect((await call('GET', '/hizmet/benim', yakin.token)).body.kart.goruntulenme).toBe(1);
    expect(
      (await call('GET', `/hizmet/yakin?fieldId=${tarla}&is=hasat`, memur.token)).body.kisiler,
    ).toEqual([]);
    expect((await call('GET', `/hizmet/yakin?fieldId=${tarla}`, baska.token)).status).toBe(403);
  });

  it('puan yalnız iletişimden sonra; kendini puanlayamaz; yeniden puan günceller', async () => {
    expect(
      (await call('POST', `/hizmet/${yakin.userId}/puan`, memur.token, { puan: 5 })).status,
    ).toBe(403);
    const i = await call('POST', `/hizmet/${yakin.userId}/iletisim`, memur.token, {
      fieldId: tarla,
      is: 'surme',
    });
    expect(i.status).toBe(201);
    expect(i.body.telefon).toBe('+905321112233');
    expect(
      (await call('POST', `/hizmet/${yakin.userId}/puan`, memur.token, { puan: 6 })).status,
    ).toBe(400);
    expect(
      (
        await call('POST', `/hizmet/${yakin.userId}/puan`, memur.token, {
          puan: 4,
          yorum: 'Zamanında geldi',
        })
      ).body,
    ).toEqual({ ortalama: 4, sayi: 1 });
    expect(
      (await call('POST', `/hizmet/${yakin.userId}/puan`, memur.token, { puan: 5 })).body,
    ).toEqual({ ortalama: 5, sayi: 1 });
    expect(
      (await call('POST', `/hizmet/${yakin.userId}/puan`, yakin.token, { puan: 5 })).status,
    ).toBe(403);
    const r = await call('GET', `/hizmet/yakin?fieldId=${tarla}`, memur.token);
    expect(r.body.kisiler[0].benimPuanim).toBe(5);
    const ben = await call('GET', '/hizmet/benim', yakin.token);
    expect(ben.body.arayanSayisi).toBe(1);
    expect(ben.body.puan).toEqual({ ortalama: 5, sayi: 1 });
  });

  it('KVKK dışa aktarımı kartı, iletişimi ve puanları içerir (puanlayanın kimliği olmadan)', async () => {
    const usta = (await call('GET', '/me/export', yakin.token)).body.arazimeBakan;
    expect(usta.kart.telefon).toBe('+905321112233');
    expect(usta.aldigimPuanlar).toEqual([expect.objectContaining({ puan: 5 })]);
    expect(usta.aldigimPuanlar[0]).not.toHaveProperty('puanlayan');
    const sahip = (await call('GET', '/me/export', memur.token)).body.arazimeBakan;
    expect(sahip.iletisimlerim).toHaveLength(1);
    expect(sahip.verdigimPuanlar[0].puan).toBe(5);
  });

  it('kart kapatılınca listede görünmez ve aranamaz; silinebilir', async () => {
    await call('PUT', '/hizmet/benim', yakin.token, kart({ aktif: false }));
    expect((await call('GET', `/hizmet/yakin?fieldId=${tarla}`, memur.token)).body.kisiler).toEqual(
      [],
    );
    expect((await call('POST', `/hizmet/${yakin.userId}/iletisim`, memur.token, {})).status).toBe(
      404,
    );
    expect((await call('DELETE', '/hizmet/benim', yakin.token)).status).toBe(204);
    expect((await call('GET', '/hizmet/benim', yakin.token)).body.kart).toBeNull();
  });
});
