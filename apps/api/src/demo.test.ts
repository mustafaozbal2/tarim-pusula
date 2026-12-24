import 'reflect-metadata';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from './app.module';
import { FakeSmsProvider } from './auth/sms';
import { hashPassword } from './auth/password';
import { PgliteDb, migrate, systemTx } from './db/db';
import {
  DEMO_FARMER_PHONE,
  DEMO_PASSWORD,
  DEMO_QUESTIONS,
  DEMO_STAFF_PHONE,
  demoInfo,
} from './demo';
import {
  demoSampleWeather,
  demoYetkilileriKapat,
  incelemeAyari,
  incelemeHesabiniKur,
  startDemo,
  type DemoHandle,
} from './demo-server';

describe('demoInfo: demo kodu yalnız DEMO_MODE=1 iken', () => {
  it('ortam değişkeni yoksa kapalı', () => {
    expect(demoInfo({})).toBeUndefined();
    expect(demoInfo({ DEMO_MODE: '0' })).toBeUndefined();
    expect(demoInfo({ DEMO_MODE: 'true' })).toBeUndefined();
  });
  it('DEMO_MODE=1 ile açık', () => {
    expect(demoInfo({ DEMO_MODE: '1' })?.code).toBe('123456');
  });
  it('üretimde DEMO_MODE=1 olsa bile asla açılmaz', () => {
    expect(demoInfo({ DEMO_MODE: '1', NODE_ENV: 'production' })).toBeUndefined();
  });
});

describe('demo kapalıyken', () => {
  it('/demo/info yoktur ve 123456 giriş kodu olarak geçmez', async () => {
    const db = new PgliteDb();
    await migrate(db);
    const sms = new FakeSmsProvider();
    const app = await NestFactory.create(AppModule.register({ db, sms }), { logger: false });
    await app.listen(18230);
    try {
      expect((await fetch('http://127.0.0.1:18230/demo/info')).status).toBe(404);
      const h = { 'content-type': 'application/json' };
      const phone = '+905320000099';
      await fetch('http://127.0.0.1:18230/auth/otp/request', {
        method: 'POST',
        headers: h,
        body: JSON.stringify({ phone }),
      });
      // Rastgele kod 123456 çıkmadıkça sabit kod reddedilir (olasılık 1/10^6; gerçek kodla karşılaştır).
      if (sms.lastCode(phone) !== '123456') {
        const r = await fetch('http://127.0.0.1:18230/auth/otp/verify', {
          method: 'POST',
          headers: h,
          body: JSON.stringify({ phone, code: '123456' }),
        });
        expect(r.status).toBe(401);
      }
    } finally {
      await app.close();
    }
  }, 60_000);
});

describe('DEMO_STAFF_KAPALI=1', () => {
  it('/demo/info yönetici ve uzman demo hesaplarını listelemez', async () => {
    vi.stubEnv('DEMO_MODE', '1');
    vi.stubEnv('DEMO_STAFF_KAPALI', '1');
    const dir = mkdtempSync(join(tmpdir(), 'demo-web-'));
    writeFileSync(join(dir, 'index.html'), '<html>demo</html>');
    const k = await startDemo({
      apiPort: 18211,
      webPort: 18201,
      webDir: dir,
      weather: demoSampleWeather(),
    });
    try {
      const info = (await (await fetch('http://127.0.0.1:18211/demo/info')).json()) as {
        staff: unknown[];
      };
      expect(info.staff).toEqual([]);
    } finally {
      await k.close();
      vi.unstubAllEnvs();
    }
  }, 120_000);
});

describe('demoYetkilileriKapat', () => {
  it('eski demo yöneticisi bilinen şifreyle giremez, açık oturumu düşer; çiftçi etkilenmez', async () => {
    const db = new PgliteDb();
    await migrate(db);
    const hash = await hashPassword(DEMO_PASSWORD);
    await systemTx(db, async (q) => {
      for (const p of [DEMO_STAFF_PHONE, DEMO_FARMER_PHONE])
        await q.query('INSERT INTO users(phone, password_hash) VALUES ($1, $2)', [p, hash]);
    });
    const app = await NestFactory.create(AppModule.register({ db, sms: new FakeSmsProvider() }), {
      logger: false,
    });
    await app.listen(18231);
    const giris = (phone: string) =>
      fetch('http://127.0.0.1:18231/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ phone, password: DEMO_PASSWORD }),
      });
    try {
      const once = await giris(DEMO_STAFF_PHONE);
      expect(once.ok).toBe(true);
      const { token } = (await once.json()) as { token: string };
      await demoYetkilileriKapat(db);
      expect((await giris(DEMO_STAFF_PHONE)).status).toBe(401);
      const eski = await fetch('http://127.0.0.1:18231/fields', {
        headers: { authorization: `Bearer ${token}` },
      });
      expect(eski.status).toBe(401);
      expect((await giris(DEMO_FARMER_PHONE)).ok).toBe(true);
    } finally {
      await app.close();
    }
  }, 60_000);
});

describe('Google Play inceleme hesabı', () => {
  const ayar = { phone: '+905320000099', password: 'Deneme-Sifre-1', code: '864209' };
  const env = {
    PLAY_INCELEME_TELEFON: ayar.phone,
    PLAY_INCELEME_SIFRE: ayar.password,
    PLAY_INCELEME_KOD: ayar.code,
  };
  it('üç değer de geçerli değilse kapalı; herkesçe bilinen kod ve demo numarası kabul edilmez', () => {
    expect(incelemeAyari(env)).toEqual(ayar);
    expect(incelemeAyari({ ...env, PLAY_INCELEME_KOD: '' })).toBeUndefined();
    expect(incelemeAyari({ ...env, PLAY_INCELEME_KOD: '123456' })).toBeUndefined();
    expect(incelemeAyari({ ...env, PLAY_INCELEME_SIFRE: 'kisa' })).toBeUndefined();
    expect(incelemeAyari({ ...env, PLAY_INCELEME_TELEFON: DEMO_FARMER_PHONE })).toBeUndefined();
  });

  it('girer, duyurusu çiftçiye görünmez, çiftçi kaydı ve belge yükleme kapalı; ayar silinince hesap kapanır', async () => {
    const db = new PgliteDb();
    await migrate(db);
    await incelemeHesabiniKur(db, ayar);
    await incelemeHesabiniKur(db, ayar); // sunucu yeniden açılınca yinelenir
    const sms = new FakeSmsProvider();
    const app = await NestFactory.create(
      AppModule.register({ db, sms, auth: { incelemeKodu: ayar } }),
      { logger: false },
    );
    await app.listen(18232);
    const call = (method: string, path: string, token?: string, body?: unknown) =>
      fetch(`http://127.0.0.1:18232${path}`, {
        method,
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    try {
      const l = (await (
        await call('POST', '/auth/login', undefined, {
          phone: ayar.phone,
          password: ayar.password,
        })
      ).json()) as { token: string; mfaRequired: boolean; roles: string[] };
      expect(l.mfaRequired).toBe(true);
      expect(l.roles).toEqual(['institution_admin']);
      expect((await call('POST', '/auth/mfa/sms/request', l.token)).status).toBe(200);
      const v = (code: string) => call('POST', '/auth/mfa/sms/verify', l.token, { code });
      expect((await v('123456')).status).toBe(401);
      expect((await v(ayar.code)).status).toBe(200);

      const duyuru = {
        sourceOrg: 'Google Play İnceleme',
        title: 'Deneme',
        body: 'Deneme metni',
        publishedAt: new Date(Date.now() - 1000).toISOString(),
        targeting: { places: [{ province: 'İnceleme', district: 'İnceleme' }] },
      };
      const c = await call('POST', '/announcements', l.token, duyuru);
      expect(c.ok).toBe(true);
      const { id } = (await c.json()) as { id: string };
      const gorunur = () =>
        systemTx(db, (q) =>
          q.query('SELECT 1 FROM announcements WHERE id = $1 AND expires_at > now()', [id]),
        );
      const suresiz = () =>
        systemTx(db, (q) =>
          q.query('SELECT 1 FROM announcements WHERE id = $1 AND expires_at IS NULL', [id]),
        );
      expect([...(await gorunur()), ...(await suresiz())]).toEqual([]);
      expect((await call('PUT', `/announcements/${id}`, l.token, duyuru)).ok).toBe(true);
      expect([...(await gorunur()), ...(await suresiz())]).toEqual([]);

      expect(
        (
          await call('POST', '/announcements', l.token, {
            ...duyuru,
            targeting: { places: [{ province: 'Gaziantep' }] },
          })
        ).status,
      ).toBe(403);
      expect((await call('GET', '/panel/fields', l.token)).status).toBe(403);
      expect((await call('GET', '/panel/users', l.token)).status).toBe(403);
      const belge = await call('POST', '/library/documents', l.token, {
        title: 'Deneme belgesi',
        publisher: 'Deneme',
        sourceDate: '2026-12-24',
        sourceVersion: '1',
        licenseNote: 'Deneme',
        tier: 'genel',
        text: 'Deneme metni. '.repeat(20),
      });
      expect(belge.status).toBe(403);

      await incelemeHesabiniKur(db, undefined);
      expect((await call('GET', '/staff/me', l.token)).status).toBe(401);
      const kapali = await call('POST', '/auth/login', undefined, {
        phone: ayar.phone,
        password: ayar.password,
      });
      expect(kapali.status).toBe(401);
    } finally {
      await app.close();
    }
  }, 60_000);

  it('numara gerçek bir hesaptaysa ona dokunmaz', async () => {
    const db = new PgliteDb();
    await migrate(db);
    await systemTx(db, (q) =>
      q.query("INSERT INTO users(phone, password_hash) VALUES ($1, 'eski')", [ayar.phone]),
    );
    await incelemeHesabiniKur(db, ayar);
    const rows = await systemTx(db, (q) =>
      q.query('SELECT password_hash FROM users WHERE phone = $1', [ayar.phone]),
    );
    expect(rows).toEqual([{ password_hash: 'eski' }]);
  }, 60_000);
});

describe('demo sunucusu', () => {
  let h: DemoHandle;
  const API = 18210;
  const WEB = 18200;
  const api = (p: string, init?: RequestInit) => fetch(`http://127.0.0.1:${API}${p}`, init);
  const auth = (token: string) => ({
    'content-type': 'application/json',
    authorization: `Bearer ${token}`,
  });
  let token = '';
  let fieldId = '';

  beforeAll(async () => {
    vi.stubEnv('DEMO_MODE', '1');
    const dir = mkdtempSync(join(tmpdir(), 'demo-web-'));
    writeFileSync(join(dir, 'index.html'), '<html>demo</html>');
    // Testler ağsız: hava örnek veriden (gerçek Open-Meteo çağrılmaz).
    h = await startDemo({ apiPort: API, webPort: WEB, webDir: dir, weather: demoSampleWeather() });
    const phone = '+905320000001';
    const json = { 'content-type': 'application/json' };
    await api('/auth/otp/request', {
      method: 'POST',
      headers: json,
      body: JSON.stringify({ phone }),
    });
    const r = await api('/auth/otp/verify', {
      method: 'POST',
      headers: json,
      body: JSON.stringify({ phone, code: '123456' }),
    });
    token = ((await r.json()) as { token: string }).token;
    const fields = (await (await api('/fields', { headers: auth(token) })).json()) as {
      id: string;
      name: string;
    }[];
    fieldId = fields.find((f) => f.name.startsWith('Burç'))!.id;
  }, 120_000);
  afterAll(async () => {
    await h?.close();
    vi.unstubAllEnvs();
  });

  it('iki adres de sağlık ucuna 200 döner', async () => {
    expect((await api('/health')).status).toBe(200);
    expect((await fetch(`http://127.0.0.1:${WEB}/health`)).status).toBe(200);
    expect((await fetch(`http://127.0.0.1:${WEB}/`)).status).toBe(200);
  });
  it('/demo/info demo kodunu verir', async () => {
    const r = await api('/demo/info');
    expect(r.status).toBe(200);
    expect(((await r.json()) as { code: string }).code).toBe('123456');
  });
  it('2 örnek tarla ve sanal cihaz var', async () => {
    const fields = (await (await api('/fields', { headers: auth(token) })).json()) as {
      name: string;
    }[];
    expect(fields.map((f) => f.name).sort()).toEqual([
      'Burç Köyü Antep fıstığı',
      'Yayla zeytinliği',
    ]);
    const devs = (await (await api('/devices', { headers: auth(token) })).json()) as unknown[];
    expect(devs.length).toBe(1);
  });
  it('Bugün: güncel tarihli don uyarısı, duyuru ve takvim', async () => {
    const today = await (await api(`/fields/${fieldId}/today`, { headers: auth(token) })).json();
    expect(JSON.stringify(today)).toMatch(/frost/i);
    const ann = (await (
      await api(`/fields/${fieldId}/announcements`, { headers: auth(token) })
    ).json()) as { announcements: unknown[] };
    expect(ann.announcements.length).toBeGreaterThan(0);
  });
  it('Pazar: örnek fiyat var', async () => {
    const r = await api('/market/crops', { headers: auth(token) });
    expect(r.status).toBe(200);
    expect(JSON.stringify(await r.json())).toMatch(/Antep/);
  });
  it.each(DEMO_QUESTIONS)('Pusula AI hazır cevap verir: %s', async (question) => {
    const r = await api('/pusula/ask', {
      method: 'POST',
      headers: auth(token),
      body: JSON.stringify({ question, fieldId }),
    });
    expect(r.status).toBeLessThan(300);
    const { card } = (await r.json()) as {
      card: { kind: string; steps: string[]; sources: { title: string }[] };
    };
    expect(card.kind).toBe('answer');
    expect(card.steps.length).toBeGreaterThan(0);
    expect(card.sources.length).toBeGreaterThan(0);
  });
  it('ilaç dozu sorusuna doz verilmez', async () => {
    const r = await api('/pusula/ask', {
      method: 'POST',
      headers: auth(token),
      body: JSON.stringify({ question: 'İlaç dozu ne kadar olmalı?', fieldId }),
    });
    const { card } = (await r.json()) as { card: { kind: string; steps: string[] } };
    expect(card.kind).not.toBe('answer');
    expect(card.steps.join(' ')).not.toMatch(/\d\s*(ml|gr?|kg|litre|lt|%)/i);
  });
  it('panel demo hesabı: SMS ve doğrulayıcı adımı sabit kodla geçilir', async () => {
    const phone = '+905320000002';
    const json = { 'content-type': 'application/json' };
    await api('/auth/otp/request', {
      method: 'POST',
      headers: json,
      body: JSON.stringify({ phone }),
    });
    const v = (await (
      await api('/auth/otp/verify', {
        method: 'POST',
        headers: json,
        body: JSON.stringify({ phone, code: '123456' }),
      })
    ).json()) as { token: string };
    expect(
      (await api('/panel/mfa/enroll', { method: 'POST', headers: auth(v.token) })).status,
    ).toBe(200);
    const ok = await api('/panel/mfa/verify', {
      method: 'POST',
      headers: auth(v.token),
      body: JSON.stringify({ code: '123456' }),
    });
    expect(ok.status).toBeLessThan(300);
    const st = (await (await api('/panel/mfa', { headers: auth(v.token) })).json()) as {
      verified: boolean;
    };
    expect(st.verified).toBe(true);
  });
});
