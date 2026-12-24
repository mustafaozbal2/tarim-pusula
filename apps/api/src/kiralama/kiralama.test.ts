/* eslint-disable @typescript-eslint/no-explicit-any -- testlerde yanıt gövdesi serbest biçimli */
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { donumBasi } from '@tarim/schemas';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../app.module';
import { FakeSmsProvider } from '../auth/sms';
import { migrate } from '../db/db';
import { createTestDb } from '../db/testdb';
import { Places } from '../places';

/** Arazi Kiralama (G44): ilan aç, yakından uzağa liste, süzgeç, görüntülenme, iletişim, yetki. */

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
let sahip: { token: string; userId: string };
let kiraci: { token: string; userId: string };
let tarla: string;

const ilan = (over: Record<string, unknown> = {}) => ({
  ad: 'Hasan Bey',
  telefon: '0533 222 33 44',
  tur: 'kira',
  dekar: 25,
  fiyatTlYil: 50000,
  sureYil: 3,
  sulu: true,
  urun: 'Buğday',
  aciklama: 'Yol kenarında, kuyusu var.',
  lat: 38.92,
  lon: 27.84,
  ...over,
});

beforeAll(async () => {
  await migrate(db);
  app = await NestFactory.create(
    AppModule.register({ db, sms, auth: { otpSecret: 'test' }, places: Places.load() }),
    { logger: false },
  );
  await app.listen(0);
  base = await app.getUrl();
  sahip = await login('+905321510001');
  kiraci = await login('+905321510002');
  tarla = (
    await call('POST', '/fields', sahip.token, { name: 'Ova tarla', lat: 38.92, lon: 27.84 })
  ).body.id;
}, 120_000);
afterAll(async () => {
  await app?.close();
});

describe('Arazi Kiralama', () => {
  let id: string;
  it('kira ilanında bedel, ortakçılıkta pay zorunlu; telefon biçimi denetlenir', async () => {
    expect((await call('POST', '/kiralama', sahip.token, ilan({ fiyatTlYil: null }))).status).toBe(
      400,
    );
    expect(
      (await call('POST', '/kiralama', sahip.token, ilan({ tur: 'ortakcilik', fiyatTlYil: null })))
        .status,
    ).toBe(400);
    expect((await call('POST', '/kiralama', sahip.token, ilan({ telefon: '12' }))).status).toBe(
      400,
    );
    // başkasının arazisi bağlanamaz
    expect((await call('POST', '/kiralama', kiraci.token, ilan({ fieldId: tarla }))).status).toBe(
      400,
    );
    const r = await call('POST', '/kiralama', sahip.token, ilan({ fieldId: tarla }));
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({
      benim: true,
      telefon: '+905332223344',
      il: 'Manisa',
      fieldId: tarla,
    });
    id = r.body.id;
    const o = await call(
      'POST',
      '/kiralama',
      sahip.token,
      ilan({ tur: 'ortakcilik', fiyatTlYil: null, sahipPay: 40, lat: 39.5, lon: 28.5 }),
    );
    expect(o.status).toBe(201);
  });

  it('liste yakından uzağa; tam konum yok; süzgeçler çalışır', async () => {
    const l = await call('GET', '/kiralama?lat=38.95&lon=27.85', kiraci.token);
    expect(l.body).toHaveLength(2);
    expect(l.body[0].id).toBe(id);
    expect(l.body[0].mesafeKm).toBeLessThan(l.body[1].mesafeKm);
    expect(l.body[0]).not.toHaveProperty('lat');
    expect(l.body[0]).not.toHaveProperty('fieldId');
    expect(
      (await call('GET', '/kiralama?lat=38.95&lon=27.85&yaricapKm=10', kiraci.token)).body,
    ).toHaveLength(1);
    expect((await call('GET', '/kiralama?tur=ortakcilik', kiraci.token)).body).toHaveLength(1);
    expect((await call('GET', '/kiralama?fiyatMax=40000', kiraci.token)).body).toHaveLength(0);
    expect((await call('GET', '/kiralama?dekarMin=30', kiraci.token)).body).toHaveLength(0);
    expect((await call('GET', '/kiralama?q=buğday', kiraci.token)).body.length).toBeGreaterThan(0);
    expect((await call('GET', '/kiralama?sulu=hayir', kiraci.token)).body).toHaveLength(0);
  });

  it('görüntülenme günde bir; iletişim telefonu verir, sahip arayan sayısını görür', async () => {
    await call('GET', `/kiralama/${id}`, kiraci.token);
    await call('GET', `/kiralama/${id}`, kiraci.token);
    await call('GET', `/kiralama/${id}`, sahip.token);
    expect((await call('GET', `/kiralama/${id}`, kiraci.token)).body.goruntulenme).toBe(1);
    expect((await call('POST', `/kiralama/${id}/iletisim`, sahip.token)).status).toBe(400);
    const i = await call('POST', `/kiralama/${id}/iletisim`, kiraci.token);
    expect(i.body.telefon).toBe('+905332223344');
    const sk = await call('POST', '/pazar/sikayet', kiraci.token, {
      hedefTur: 'kiralik',
      hedefId: id,
      neden: 'dolandiricilik',
    });
    expect(sk.body).toMatchObject({ kaydedildi: true, yeni: true });
    const b = await call('GET', '/kiralama/benim', sahip.token);
    expect(b.body.find((x: any) => x.id === id)).toMatchObject({
      arayanSayisi: 1,
      goruntulenme: 1,
    });
  });

  it('engelleme: iki yönde ilan, ayrıntı, iletişim ve kart kapanır; yalnız engelleyen kaldırır', async () => {
    const kart = {
      ad: 'Hasan Usta',
      telefon: '0533 222 33 44',
      isler: ['surme'],
      ekipman: { aletler: [] },
      lat: 38.92,
      lon: 27.84,
      yaricapKm: 20,
      aktif: true,
    };
    expect((await call('PUT', '/hizmet/benim', sahip.token, kart)).status).toBe(200);
    const kendi = (
      await call('POST', '/fields', kiraci.token, { name: 'Komşu', lat: 38.92, lon: 27.84 })
    ).body.id;
    const gorur = async () => ({
      liste: (await call('GET', '/kiralama', kiraci.token)).body.some((x: any) => x.id === id),
      ayrinti: (await call('GET', `/kiralama/${id}`, kiraci.token)).status,
      iletisim: (await call('POST', `/kiralama/${id}/iletisim`, kiraci.token)).status,
      kart: (await call('GET', `/hizmet/yakin?fieldId=${kendi}`, kiraci.token)).body.kisiler.length,
      ara: (await call('POST', `/hizmet/${sahip.userId}/iletisim`, kiraci.token, {})).status,
      puan: (await call('POST', `/hizmet/${sahip.userId}/puan`, kiraci.token, { puan: 5 })).status,
    });
    const acik = { liste: true, ayrinti: 200, iletisim: 201, kart: 1, ara: 201, puan: 201 };
    const kapali = { liste: false, ayrinti: 404, iletisim: 404, kart: 0, ara: 404, puan: 403 };
    expect(await gorur()).toEqual(acik);

    const engel = (token: string | undefined, hedefTur: string, hedefId: string) =>
      call('POST', '/engel', token, { hedefTur, hedefId });
    expect((await engel(undefined, 'kiralik', id)).status).toBe(401);
    expect((await engel(sahip.token, 'kiralik', id)).status).toBe(400);
    expect((await engel(kiraci.token, 'kiralik', kendi)).status).toBe(404);

    // Arayan, ilan sahibini ilandan engeller.
    expect((await engel(kiraci.token, 'kiralik', id)).status).toBe(200);
    expect((await engel(kiraci.token, 'kiralik', id)).status).toBe(200);
    expect(await gorur()).toEqual(kapali);
    const l = await call('GET', '/engel', kiraci.token);
    expect(l.body).toMatchObject([{ userId: sahip.userId, ad: 'Hasan Usta' }]);
    expect((await call('GET', '/engel', sahip.token)).body).toEqual([]);
    // Sahibi kendi ilanını görmeye devam eder; engeli karşı taraf kaldıramaz.
    expect((await call('GET', `/kiralama/${id}`, sahip.token)).status).toBe(200);
    await call('DELETE', `/engel/${kiraci.userId}`, sahip.token);
    expect(await gorur()).toEqual(kapali);
    await call('DELETE', `/engel/${sahip.userId}`, kiraci.token);
    expect(await gorur()).toEqual(acik);

    // Öbür yön: kart sahibi arayanı kartından engellerse arayan da onu göremez.
    await call('PUT', '/hizmet/benim', kiraci.token, { ...kart, ad: 'Ali' });
    expect((await engel(sahip.token, 'hizmet', kiraci.userId)).status).toBe(200);
    expect(await gorur()).toEqual(kapali);
    await call('DELETE', `/engel/${kiraci.userId}`, sahip.token);
    await call('DELETE', '/hizmet/benim', kiraci.token);
  });

  it('yalnız sahibi günceller ve kaldırır; kiralanan listeden düşer', async () => {
    expect((await call('PUT', `/kiralama/${id}`, kiraci.token, ilan())).status).toBe(404);
    const g = await call('PUT', `/kiralama/${id}`, sahip.token, ilan({ fiyatTlYil: 45000 }));
    expect(g.body.fiyatTlYil).toBe(45000);
    expect((await call('POST', `/kiralama/${id}/kiralandi`, kiraci.token)).status).toBe(404);
    expect((await call('POST', `/kiralama/${id}/kiralandi`, sahip.token)).status).toBe(200);
    expect((await call('GET', '/kiralama', kiraci.token)).body.map((x: any) => x.id)).not.toContain(
      id,
    );
    expect((await call('GET', `/kiralama/${id}`, kiraci.token)).status).toBe(404);
  });

  it('KVKK dışa aktarımı arazi ilanlarını içerir; dönüm başı hesap', async () => {
    const x = await call('GET', '/me/export', sahip.token);
    expect(x.body.araziKiralama.ilanlarim).toHaveLength(2);
    expect(donumBasi(50000, 25)).toBe(2000);
  });
});
