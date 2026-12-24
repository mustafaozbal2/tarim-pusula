import 'reflect-metadata';
import { generateKeyPairSync, sign } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../app.module';
import { migrate, systemTx } from '../db/db';
import { createTestDb } from '../db/testdb';
import { GoogleDogrulayici } from './google';
import { FakeSmsProvider } from './sms';

const ISTEMCI = 'test.apps.googleusercontent.com';
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const baska = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
let anahtarIstegi = 0;
const google = new GoogleDogrulayici(ISTEMCI, (async () => {
  anahtarIstegi++;
  return new Response(
    JSON.stringify({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] }),
  );
}) as unknown as typeof fetch);

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
function jeton(govde: object = {}, o: { baslik?: object; anahtar?: typeof privateKey } = {}) {
  const on = `${b64({ alg: 'RS256', kid: 'k1', ...o.baslik })}.${b64({
    iss: 'https://accounts.google.com',
    aud: ISTEMCI,
    sub: '1001',
    name: 'Ayşe Çiftçi',
    exp: Math.floor(Date.now() / 1000) + 600,
    ...govde,
  })}`;
  return `${on}.${sign('RSA-SHA256', Buffer.from(on), o.anahtar ?? privateKey).toString('base64url')}`;
}

describe('Google kimlik jetonu', () => {
  it('geçerli jeton kabul; anahtar önbellekten gelir', async () => {
    expect(await google.dogrula(jeton())).toEqual({ sub: '1001', ad: 'Ayşe Çiftçi' });
    await google.dogrula(jeton());
    expect(anahtarIstegi).toBe(1);
  });
  it.each([
    ['başka uygulamanın jetonu', jeton({ aud: 'baska' })],
    ['süresi dolmuş', jeton({ exp: 1000 })],
    ['başka yayıncı', jeton({ iss: 'https://kotu.example' })],
    ['yanlış imza', jeton({}, { anahtar: baska })],
    ['imzasız (alg none)', jeton({}, { baslik: { alg: 'none' } })],
    ['bilinmeyen anahtar', jeton({}, { baslik: { kid: 'k9' } })],
    ['gövdesi değiştirilmiş', jeton().replace(/\.[^.]+\./, `.${b64({ sub: '1', aud: ISTEMCI })}.`)],
    ['bozuk', 'a.b.c'],
  ])('%s reddedilir', async (_ad, j) => {
    expect(await google.dogrula(j)).toBeNull();
  });
});

describe('POST /auth/google', () => {
  const db = createTestDb();
  let app: INestApplication;
  let base: string;
  const call = async (method: string, yol: string, body?: unknown, token?: string) => {
    const r = await fetch(base + yol, {
      method,
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const t = await r.text();
    return { status: r.status, body: t ? JSON.parse(t) : undefined };
  };
  beforeAll(async () => {
    await migrate(db);
    app = await NestFactory.create(
      AppModule.register({ db, sms: new FakeSmsProvider(), auth: { otpSecret: 't', google } }),
      { logger: false },
    );
    await app.listen(0);
    base = await app.getUrl();
  });
  afterAll(async () => {
    await app.close();
  });

  it('KVKK onayı olmadan hesap açılmaz; onayla açılır, sonra onaysız girilir', async () => {
    expect((await call('POST', '/auth/google', { idToken: jeton() })).status).toBe(404);
    const ilk = await call('POST', '/auth/google', { idToken: jeton(), kvkk: true });
    expect(ilk.status).toBe(200);
    const sonra = await call('POST', '/auth/google', { idToken: jeton() });
    expect(sonra.body.userId).toBe(ilk.body.userId);
    const [u] = await systemTx(db, (q) =>
      q.query<{ phone: string | null; display_name: string }>(
        'SELECT phone, display_name FROM users WHERE id = $1',
        [ilk.body.userId],
      ),
    );
    expect(u).toEqual({ phone: null, display_name: 'Ayşe Çiftçi' });
  });

  it('telefonsuz çiftçi arazi ekler, verisini indirir, hesabını siler', async () => {
    const { token } = (
      await call('POST', '/auth/google', { idToken: jeton({ sub: '1002' }), kvkk: true })
    ).body;
    const f = await call('POST', '/fields', { name: 'Bağ', lat: 37.06, lon: 37.38 }, token);
    expect(f.status).toBe(201);
    expect((await call('GET', '/me/export', undefined, token)).status).toBe(200);
    expect((await call('GET', '/me', undefined, token)).body.phone).toBeNull();
    expect((await call('DELETE', '/me', { confirm: 'SIL' }, token)).status).toBeLessThan(300);
    expect((await call('GET', '/fields', undefined, token)).status).toBe(401);
  });

  it('geçersiz jeton 401', async () => {
    const r = await call('POST', '/auth/google', { idToken: jeton({ aud: 'x' }), kvkk: true });
    expect(r.status).toBe(401);
  });
});
