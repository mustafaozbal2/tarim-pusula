/* eslint-disable @typescript-eslint/no-explicit-any -- testlerde yanıt gövdesi serbest biçimli */
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NotificationJob, NotificationQueue } from '@tarim/workers';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from './app.module';
import { FakeSmsProvider } from './auth/sms';
import { importCropCatalog } from './crops';
import { migrate, systemTx } from './db/db';
import { createTestDb } from './db/testdb';
import { iotImzala, imzaMetni } from './iot';
import { Places } from './places';
import { mfaGec } from './test-mfa';

/**
 * SALDIRGAN TEST PAKETİ (kalıcı). Her bulgu buraya test olarak eklenir; kapandıktan sonra da geri dönmesin.
 * Kapsam: IDOR (ilan, talep, sohbet, mesaj, tarla, cihaz), telefon numarası sızıntısı, yetki yükseltme
 * (esnaf onayı, yönetici MFA), eşzamanlı teklif kabulü ve ilan sınırı, sahte IoT verisi, bozuk/büyük girdi,
 * enjeksiyon, kişi başı hız sınırları, uzun yoklama, Türkçe karakter.
 */

const db = createTestDb();
const sms = new FakeSmsProvider();
const jobs: NotificationJob[] = [];
const queue: NotificationQueue = {
  enqueue: async (j) => void jobs.push(j),
  process: async () => async () => {},
};
let app: INestApplication;
let base: string;

async function call(
  method: string,
  path: string,
  token?: string,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  const res = await fetch(base + path, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let parsed: any = text;
  try {
    parsed = text ? JSON.parse(text) : undefined;
  } catch {
    /* ikili yanıt */
  }
  return { status: res.status, body: parsed, text, type: res.headers.get('content-type') };
}
async function login(phone: string) {
  await call('POST', '/auth/otp/request', undefined, { phone });
  const r = await call('POST', '/auth/otp/verify', undefined, { phone, code: sms.lastCode(phone) });
  return { ...(r.body as { token: string; userId: string }), phone };
}
const sql = <T = Record<string, unknown>>(text: string, params: unknown[] = []) =>
  systemTx(db, (q) => q.query<T>(text, params));
const gunSonra = (n: number) =>
  new Date(Date.now() + 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);

type Kisi = Awaited<ReturnType<typeof login>>;
let esnaf: Kisi;
let ciftci: Kisi; // Bergama domates
let komsu: Kisi; // Dikili (Bergama'ya komşu) domates
let saldirgan: Kisi; // onaylı çiftçi, hiçbir kaydın tarafı değil
let admin: Kisi;
let adminMfasiz: Kisi;
let ciftciTarla: string;
let talepId: string;
let sohbetId: string;
let ilanId: string;

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(400, 7)]);

async function tarla(k: Kisi, il: string, ilce: string, urun: string) {
  const id = (
    await call('POST', '/fields', k.token, { name: `${urun} ${ilce}`, lat: 39.1, lon: 27.2 })
  ).body.id as string;
  await sql(
    `UPDATE fields SET province = $2, district = $3, crop_id = $4, area_decare = 5 WHERE id = $1`,
    [id, il, ilce, urun],
  );
  return id;
}

beforeAll(async () => {
  await migrate(db);
  await importCropCatalog(db);
  app = await NestFactory.create(
    AppModule.register({ db, sms, auth: { otpSecret: 'test' }, places: Places.load(), queue }),
    { logger: false },
  );
  await app.listen(0);
  base = await app.getUrl();
  esnaf = await login('+905321470001');
  ciftci = await login('+905321470002');
  komsu = await login('+905321470003');
  saldirgan = await login('+905321470004');
  adminMfasiz = await login('+905321470005');
  admin = await login('+905321470006');
  for (const a of [admin, adminMfasiz])
    await sql(`INSERT INTO user_roles(user_id, role) VALUES ($1, 'admin')`, [a.userId]);
  await mfaGec(call, admin.token);
  // Ad alanına telefon yazan çiftçi: pazarda bu ad hiç gösterilmemeli.
  await sql(`UPDATE users SET display_name = '0532 147 00 02' WHERE id = $1`, [ciftci.userId]);
  ciftciTarla = await tarla(ciftci, 'İzmir', 'Bergama', 'domates');
  await tarla(komsu, 'İzmir', 'Dikili', 'domates');
  for (const [k, t] of [
    [ciftci, 'tok-sald-ciftci-1'],
    [komsu, 'tok-sald-komsu-01'],
  ] as const)
    await sql(`INSERT INTO push_tokens(user_id, token, platform) VALUES ($1,$2,'android')`, [
      k.userId,
      t,
    ]);
  for (const k of [ciftci, komsu, saldirgan])
    expect(
      (
        await call('PUT', '/pazar/profil', k.token, {
          rol: 'ciftci',
          province: 'İzmir',
          district: k === komsu ? 'Dikili' : 'Bergama',
          kvkk: true,
        })
      ).status,
    ).toBe(200);
}, 120_000);

afterAll(async () => {
  await app?.close();
});

describe('yetki yükseltme', () => {
  it("esnaf gövdeye durum yazarak onayı atlatamaz; onay ucu esnafa ve MFA'sız yöneticiye kapalı", async () => {
    const r = await call('PUT', '/pazar/profil', esnaf.token, {
      rol: 'esnaf',
      isletmeAdi: 'Ege Manav',
      vergiNo: '1234567890',
      province: 'İzmir',
      district: 'Bergama',
      kvkk: true,
      durum: 'onayli',
    });
    expect(r.body.durum).toBe('onay-bekliyor');
    expect(
      (
        await call('POST', '/pazar/talepler', esnaf.token, {
          cropId: 'domates',
          miktarKg: 10,
          sonTarih: gunSonra(3),
        })
      ).status,
    ).toBe(403);
    const yol = `/pazar/yonetim/${esnaf.userId}/durum`;
    expect((await call('POST', yol, esnaf.token, { durum: 'onayli' })).status).toBe(403);
    expect((await call('POST', yol, adminMfasiz.token, { durum: 'onayli' })).status).toBe(403);
    expect((await call('GET', '/pazar/yonetim/sikayetler', adminMfasiz.token)).status).toBe(403);
    expect((await call('POST', yol, admin.token, { durum: 'onayli' })).status).toBe(200);
  });

  it('yalnız yöneticili uçlar MFA ister (uç başına unutulmasa da varsayılan)', async () => {
    for (const [m, p] of [
      ['POST', '/admin/jobs/market-collect'],
      ['GET', '/admin/irrigation/latency'],
      ['GET', '/admin/audit'],
    ] as const) {
      expect((await call(m, p, adminMfasiz.token)).status, p).toBe(403);
      expect((await call(m, p, ciftci.token)).status, p).toBe(403);
    }
    expect((await call('GET', '/admin/irrigation/latency', admin.token)).status).toBe(200);
  });

  it('aynı vergi numarasıyla ikinci işletme hesabı açılamaz', async () => {
    const r = await call('PUT', '/pazar/profil', saldirgan.token, {
      rol: 'bayi',
      isletmeAdi: 'Sahte Bayi',
      vergiNo: '1234567890',
      province: 'İzmir',
      kvkk: true,
    });
    expect(r.status).toBe(400);
    expect(r.body.message).toContain('vergi numarası');
  });

  it('işletme adına telefon numarası yazılamaz', async () => {
    const r = await call('PUT', '/pazar/profil', saldirgan.token, {
      rol: 'bayi',
      isletmeAdi: 'Ucuz Traktör 0532 111 22 33',
      vergiNo: '9876543210',
      province: 'İzmir',
      kvkk: true,
    });
    expect(r.status).toBe(400);
  });

  it('yönetim paneli girişinin deneme sınırı X-Forwarded-For değiştirerek atlatılamaz', async () => {
    let son = 0;
    for (let i = 0; i < 9; i++)
      son = (
        await call(
          'POST',
          '/yonetim/giris',
          undefined,
          { kullanici: 'admin', sifre: `yanlis${i}` },
          {
            'x-forwarded-for': `10.0.0.${i}`,
          },
        )
      ).status;
    expect(son).toBe(400);
  });
});

describe('talep, komşu ilçe ve IDOR', () => {
  it('talep aynı il ve komşu ilçeye gider; az eşleşme sayısı sızmaz', async () => {
    jobs.length = 0;
    const r = await call('POST', '/pazar/talepler', esnaf.token, {
      cropId: 'domates',
      miktarKg: 500,
      sonTarih: gunSonra(5),
      fiyatTlKg: 20,
      aciklama: 'Şırnak İğdır Çanakkale ğüşıöç',
    });
    expect(r.status).toBe(201);
    talepId = r.body.id;
    // Bu test 0.2.0 gibi sürüm yollamaz: sayı yerine sabit yazı döner (kaç çiftçi olduğu anlaşılmaz).
    expect(r.body.bildirilen).toBe('bildirimi açık');
    expect(new Set(jobs.map((j) => j.userId))).toEqual(new Set([ciftci.userId, komsu.userId]));
  });

  it('komşu ilçedeki farklı ildeki çiftçi talebi görür ve "komşu" işaretlidir', async () => {
    const m = await login('+905321470010');
    // Manisa Soma, Bergama'ya ~40 km.
    await tarla(m, 'Manisa', 'Soma', 'domates');
    const r = await call('GET', '/pazar/talepler', m.token);
    const t = r.body.bolge.find((x: any) => x.id === talepId);
    expect(t).toBeTruthy();
    expect(t.komsu).toBe(true);
    expect(t.aciklama).toBe('Şırnak İğdır Çanakkale ğüşıöç');
  });

  it('çiftçi ilgi gösterir; başkası sohbeti okuyamaz, yazamaz, kabul edemez, şikâyet edemez', async () => {
    sohbetId = (
      await call('POST', `/pazar/talepler/${talepId}/ilgi`, ciftci.token, { metin: 'Merhaba' })
    ).body.sohbetId;
    for (const [m, p, b] of [
      ['GET', `/pazar/sohbetler/${sohbetId}`, undefined],
      ['POST', `/pazar/sohbetler/${sohbetId}/mesaj`, { metin: 'sızma' }],
      ['POST', `/pazar/sohbetler/${sohbetId}/kabul`, { mesajId: 1 }],
      ['POST', `/pazar/sohbetler/${sohbetId}/puan`, { puan: 1 }],
      ['GET', `/pazar/sohbetler/${sohbetId}/bekle?son=0`, undefined],
    ] as const)
      expect((await call(m, p, saldirgan.token, b)).status, p).toBe(404);
    expect(
      (
        await call('POST', '/pazar/sikayet', saldirgan.token, {
          hedefTur: 'sohbet',
          hedefId: sohbetId,
          neden: 'taciz',
        })
      ).status,
    ).toBe(404);
    expect((await call('POST', `/pazar/talepler/${talepId}/kapat`, saldirgan.token)).status).toBe(
      404,
    );
    const liste = await call('GET', '/pazar/sohbetler', saldirgan.token);
    expect(liste.body.find((s: any) => s.id === sohbetId)).toBeUndefined();
  });

  it('telefon numarası hiçbir pazar yanıtında karşı tarafa gitmez (ad alanına yazılmış olsa bile)', async () => {
    const yanitlar = [
      await call('GET', '/pazar/sohbetler', esnaf.token),
      await call('GET', `/pazar/sohbetler/${sohbetId}`, esnaf.token),
      await call('GET', '/pazar/talepler', esnaf.token),
      await call('GET', '/pazar/talepler', ciftci.token),
      await call('GET', '/pazar/ilanlar', esnaf.token),
    ];
    for (const r of yanitlar) {
      for (const k of [esnaf, ciftci, komsu]) {
        const yerel = k.phone.slice(3); // 532...
        expect(r.text).not.toContain(yerel);
        expect(r.text.replace(/\D/g, '')).not.toContain(yerel);
      }
      expect(r.text).not.toMatch(/"phone"/);
    }
    const s = await call('GET', `/pazar/sohbetler/${sohbetId}`, esnaf.token);
    expect(s.body.karsi.ad).toBe('Çiftçi');
  });
});

describe('eşzamanlılık', () => {
  it('aynı teklif eşzamanlı 6 kez kabul edilse de tek anlaşma yazılır', async () => {
    const t = await call('POST', `/pazar/sohbetler/${sohbetId}/mesaj`, ciftci.token, {
      metin: 'Teklifim',
      teklifFiyat: 19,
      teklifMiktar: 500,
    });
    const sonuc = await Promise.all(
      Array.from({ length: 6 }, () =>
        call('POST', `/pazar/sohbetler/${sohbetId}/kabul`, esnaf.token, { mesajId: t.body.id }),
      ),
    );
    expect(sonuc.filter((r) => r.status === 200)).toHaveLength(1);
    expect(sonuc.filter((r) => r.status === 400)).toHaveLength(5);
    const [{ n }] = (await sql<{ n: number }>(
      `SELECT count(*)::int AS n FROM pazar_mesajlar WHERE sohbet_id = $1 AND metin = 'Teklifi kabul ettim.'`,
      [sohbetId],
    )) as [{ n: number }];
    expect(n).toBe(1);
    // Anlaşmadan sonra yeni teklif verilemez.
    expect(
      (
        await call('POST', `/pazar/sohbetler/${sohbetId}/mesaj`, ciftci.token, {
          metin: 'x',
          teklifFiyat: 1,
        })
      ).status,
    ).toBe(400);
  });

  it('eşzamanlı 15 ilan isteği aktif ilan sınırını (10) aşamaz', async () => {
    const k = await login('+905321470011');
    await call('PUT', '/pazar/profil', k.token, { rol: 'ciftci', province: 'Konya', kvkk: true });
    await Promise.all(
      Array.from({ length: 15 }, (_, i) =>
        call('POST', '/pazar/ilanlar', k.token, {
          kategori: 'ekipman',
          baslik: `Pulluk ${i}`,
          aciklama: 'Az kullanılmış',
          fiyatTl: 1000,
          durumUrun: 'ikinci-el',
        }),
      ),
    );
    const [{ n }] = (await sql<{ n: number }>(
      `SELECT count(*)::int AS n FROM pazar_ilanlar WHERE sahip_id = $1 AND aktif`,
      [k.userId],
    )) as [{ n: number }];
    expect(n).toBeLessThanOrEqual(10);
  });
});

describe('ilan, fotoğraf, şikâyet, enjeksiyon', () => {
  it('Türkçe ilan; enjeksiyon ve joker karakterli arama güvenli', async () => {
    const r = await call('POST', '/pazar/ilanlar', komsu.token, {
      kategori: 'traktor',
      baslik: 'Şahin Çiftçi İğdır Traktörü',
      aciklama: "Bakımlı'; DROP TABLE pazar_ilanlar; --",
      fiyatTl: 450000,
      durumUrun: 'ikinci-el',
    });
    expect(r.status).toBe(201);
    ilanId = r.body.id;
    const d = await call('GET', `/pazar/ilanlar/${ilanId}`, esnaf.token);
    expect(d.body.baslik).toBe('Şahin Çiftçi İğdır Traktörü');
    for (const q of ["' OR 1=1 --", '%', '_', '\\', 'İğdır']) {
      const l = await call('GET', `/pazar/ilanlar?q=${encodeURIComponent(q)}`, esnaf.token);
      expect(l.status, q).toBe(200);
      if (q === '%') expect(l.body.length, q).toBe(0); // '_' ilan açıklamasındaki pazar_ilanlar'a düz karakter olarak eşleşir
    }
    expect((await call('GET', '/pazar/ilanlar?kategori=traktor%27--', esnaf.token)).status).toBe(
      400,
    );
    expect((await sql('SELECT 1 FROM pazar_ilanlar LIMIT 1')).length).toBe(1);
  });

  it('bozuk, büyük ve sayı dışı girdiler 400 döner, sunucu çökmez', async () => {
    const yol = '/pazar/ilanlar';
    expect((await call('POST', yol, komsu.token, '{"kategori":')).status).toBe(400);
    expect(
      (
        await call(
          'POST',
          yol,
          komsu.token,
          '{"kategori":"traktor","baslik":"abc","aciklama":"abc","fiyatTl":1e999,"durumUrun":"sifir"}',
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await call('POST', yol, komsu.token, {
          kategori: 'traktor',
          baslik: 'a'.repeat(81),
          aciklama: 'abc',
          fiyatTl: 1,
          durumUrun: 'sifir',
        })
      ).status,
    ).toBe(400);
    expect((await call('POST', yol, komsu.token, [1, 2, 3])).status).toBe(400);
    expect((await call('POST', yol, komsu.token, { __proto__: { admin: true } })).status).toBe(400);
    expect((await call('GET', '/pazar/ilanlar/not-a-uuid', komsu.token)).status).toBe(400);
    expect(
      (await call('POST', '/pazar/talepler/../yonetim', komsu.token)).status,
    ).toBeGreaterThanOrEqual(400);
    expect(
      (await call('GET', '/pazar/sohbetler/' + sohbetId + '/bekle?son=-1', ciftci.token)).status,
    ).toBe(400);
  });

  it('fotoğraf: yalnız sahibi yükler; imzası tutmayan ve büyük dosya reddedilir; kaldırılan ilanın fotoğrafı gizlenir', async () => {
    const yol = `/pazar/ilanlar/${ilanId}/fotolar/0`;
    const veri = JPEG.toString('base64');
    expect((await call('PUT', yol, saldirgan.token, { mime: 'image/jpeg', veri })).status).toBe(
      404,
    );
    const html = Buffer.concat([Buffer.from('<html><script>alert(1)</script>'), Buffer.alloc(200)]);
    expect(
      (await call('PUT', yol, komsu.token, { mime: 'image/jpeg', veri: html.toString('base64') }))
        .status,
    ).toBe(400);
    const buyuk = Buffer.concat([JPEG, Buffer.alloc(610 * 1024)]).toString('base64');
    expect([400, 413]).toContain(
      (await call('PUT', yol, komsu.token, { mime: 'image/jpeg', veri: buyuk })).status,
    );
    expect(
      (
        await call('PUT', `/pazar/ilanlar/${ilanId}/fotolar/3`, komsu.token, {
          mime: 'image/jpeg',
          veri,
        })
      ).status,
    ).toBe(400);
    expect((await call('PUT', yol, komsu.token, { mime: 'image/jpeg', veri })).status).toBe(200);
    const g = await call('GET', yol, esnaf.token);
    expect(g.status).toBe(200);
    expect(g.type).toContain('image/jpeg');
    expect((await call('GET', yol)).status).toBe(401);
    expect((await call('GET', `/pazar/ilanlar/${ilanId}`, esnaf.token)).body.fotolar).toEqual([0]);
    expect((await call('DELETE', yol, saldirgan.token)).status).toBe(404);
    await call('POST', `/pazar/ilanlar/${ilanId}/kaldir`, komsu.token);
    expect((await call('GET', yol, esnaf.token)).status).toBe(404);
    expect((await call('GET', yol, komsu.token)).status).toBe(200);
  });

  it('şikâyet: kendi kaydı şikâyet edilemez, ikinci şikâyet çift sayılmaz, yönetici görür ve kapatır', async () => {
    const yeni = (
      await call('POST', '/pazar/ilanlar', komsu.token, {
        kategori: 'sulama',
        baslik: 'Damla boru',
        aciklama: 'Yeni',
        fiyatTl: 100,
        durumUrun: 'sifir',
      })
    ).body.id;
    const b = {
      hedefTur: 'ilan',
      hedefId: yeni,
      neden: 'dolandiricilik',
      aciklama: 'Kapora istedi',
    };
    expect((await call('POST', '/pazar/sikayet', komsu.token, b)).status).toBe(400);
    expect((await call('POST', '/pazar/sikayet', esnaf.token, b)).body).toMatchObject({
      yeni: true,
    });
    expect((await call('POST', '/pazar/sikayet', esnaf.token, b)).body).toMatchObject({
      yeni: false,
    });
    expect(
      (await call('POST', '/pazar/sikayet', esnaf.token, { ...b, hedefTur: 'kullanici' })).status,
    ).toBe(400);
    const l = await call('GET', '/pazar/yonetim/sikayetler', admin.token);
    const k = l.body.find((x: any) => x.hedefId === yeni);
    expect(k).toMatchObject({ konu: 'Damla boru', durum: 'acik' });
    expect(JSON.stringify(l.body)).not.toContain(komsu.phone.slice(3));
    expect(
      (await call('POST', `/pazar/yonetim/sikayetler/${k.id}/incelendi`, admin.token)).status,
    ).toBe(200);
    expect((await call('POST', `/pazar/yonetim/ilanlar/${yeni}/kaldir`, admin.token)).status).toBe(
      200,
    );
    expect((await call('GET', `/pazar/ilanlar/${yeni}`, esnaf.token)).status).toBe(404);
  });
});

describe('anlık mesaj ve hız sınırı', () => {
  it('uzun yoklama yeni mesaj gelince hemen döner', async () => {
    const s = await call('GET', `/pazar/sohbetler/${sohbetId}`, ciftci.token);
    const son = Math.max(...s.body.mesajlar.map((m: any) => m.id));
    const t0 = Date.now();
    const bekle = call('GET', `/pazar/sohbetler/${sohbetId}/bekle?son=${son}`, ciftci.token);
    await new Promise((r) => setTimeout(r, 300));
    await call('POST', `/pazar/sohbetler/${sohbetId}/mesaj`, esnaf.token, {
      metin: 'Yarın gelirim',
    });
    const r = await bekle;
    expect(r.body).toEqual({ yeni: true });
    expect(Date.now() - t0).toBeLessThan(5_000);
  });

  it('kişi başı mesaj sınırı: dakikada 20 mesajdan sonra 429', async () => {
    const durumlar: number[] = [];
    for (let i = 0; i < 22; i++)
      durumlar.push(
        (await call('POST', `/pazar/sohbetler/${sohbetId}/mesaj`, ciftci.token, { metin: `m${i}` }))
          .status,
      );
    expect(durumlar).toContain(429);
    expect(durumlar.filter((d) => d === 201).length).toBeLessThanOrEqual(20);
  });
});

describe('IoT: sahte ve tekrar oynatılan veri', () => {
  let cihaz: string;
  let sir: string;
  let baska: { id: string; sir: string };
  const gonder = (id: string, s: string, olcumler: any[], zaman = Date.now(), imza?: string) =>
    call(
      'POST',
      '/iot/olcum',
      undefined,
      { olcumler },
      {
        'x-cihaz': id,
        'x-zaman': String(zaman),
        'x-imza': imza ?? iotImzala(s, imzaMetni(id, zaman, olcumler)),
      },
    );

  beforeAll(async () => {
    const [d] = await sql<{ id: string }>(
      `INSERT INTO devices(field_id, name, kind) VALUES ($1, 'Nem 1', 'nem-sensoru') RETURNING id`,
      [ciftciTarla],
    );
    cihaz = d!.id;
    const p = await call('POST', `/devices/${cihaz}/provision`, ciftci.token);
    expect(p.status).toBe(201);
    sir = p.body.secret;
    const t2 = await tarla(komsu, 'İzmir', 'Dikili', 'domates');
    const [d2] = await sql<{ id: string }>(
      `INSERT INTO devices(field_id, name, kind) VALUES ($1, 'Nem K', 'nem-sensoru') RETURNING id`,
      [t2],
    );
    baska = {
      id: d2!.id,
      sir: (await call('POST', `/devices/${d2!.id}/provision`, komsu.token)).body.secret,
    };
    await sql(
      `INSERT INTO crop_water_params(crop_id, root_depth_m, p_table, source, source_version, source_date)
       VALUES ('domates', 0.7, 0.4, 'FAO-56 Tablo 22', 'test', '2026-12-05') ON CONFLICT DO NOTHING`,
    );
  });

  it('başkasının cihazı provizyonlanamaz, tarlasının IoT özeti okunamaz', async () => {
    expect((await call('POST', `/devices/${cihaz}/provision`, saldirgan.token)).status).toBe(403);
    expect((await call('GET', `/fields/${ciftciTarla}/iot`, saldirgan.token)).status).toBe(403);
  });

  it('geçerli imzalı ölçüm yazılır; tekrar oynatma etkisiz; makul olmayan değer reddedilir', async () => {
    const at = new Date().toISOString();
    const o = [
      { at, metric: 'soil-moisture', value: 0.15 },
      { at, metric: 'air-temp', value: 18.5 },
      { at, metric: 'soil-moisture', value: 7 },
    ];
    const z = Date.now();
    const r1 = await gonder(cihaz, sir, o, z);
    expect(r1.status).toBe(201);
    expect(r1.body).toEqual({ yazilan: 2, tekrar: 0, reddedilen: 1 });
    const r2 = await gonder(cihaz, sir, o, z);
    expect(r2.body).toEqual({ yazilan: 0, tekrar: 2, reddedilen: 1 });
  });

  it('sahte imza, başka cihazın sırrı, bilinmeyen cihaz, eski zaman ve gelecek tarih reddedilir', async () => {
    const at = new Date().toISOString();
    const o = [{ at, metric: 'soil-moisture', value: 0.3 }];
    const red = [
      await gonder(cihaz, sir, o, Date.now(), 'a'.repeat(64)),
      await gonder(cihaz, baska.sir, o),
      await gonder('00000000-0000-4000-8000-000000000000', sir, o),
      await gonder(cihaz, sir, o, Date.now() - 10 * 60_000),
      await gonder('cihaz; DROP TABLE devices', sir, o),
    ];
    expect(red.map((r) => r.status)).toEqual([401, 401, 401, 401, 401]);
    // Bilinmeyen cihaz ile yanlış imza aynı yanıtı alır (cihaz kimliği yoklanamaz).
    expect(red[2]!.body.message).toBe(red[0]!.body.message);
    const ileri = new Date(Date.now() + 3_600_000).toISOString();
    const r = await gonder(cihaz, sir, [{ at: ileri, metric: 'soil-moisture', value: 0.3 }]);
    expect(r.body).toEqual({ yazilan: 0, tekrar: 0, reddedilen: 1 });
    // Komşunun cihazına geçerli imzayla yazılan veri komşunun tarlasına düşer, çiftçininkine değil.
    await gonder(baska.id, baska.sir, [{ at, metric: 'soil-moisture', value: 0.01 }]);
    const [{ n }] = (await sql<{ n: number }>(
      `SELECT count(*)::int AS n FROM device_readings WHERE field_id = $1 AND value = 0.01`,
      [ciftciTarla],
    )) as [{ n: number }];
    expect(n).toBe(0);
  });

  it('tarla IoT özeti: son ölçüm ve FAO-56 nem önerisi; toprak seçilmeden öneri yok', async () => {
    const yok = await call('GET', `/fields/${ciftciTarla}/iot`, ciftci.token);
    expect(yok.body.oneri).toEqual({ durum: 'toprak-sec' });
    const r = await call('GET', `/fields/${ciftciTarla}/iot?toprak=tinli`, ciftci.token);
    expect(r.status).toBe(200);
    // Tınlı: θFC 0,25, θWP 0,11; Zr 0,7; p 0,4 → TAW 98, RAW 39,2; θ 0,15 → Dr 70 ≥ RAW: sulayın, 5 da → 350 m³.
    expect(r.body.oneri).toMatchObject({
      durum: 'sulayin',
      tawMm: 98,
      rawMm: 39.2,
      drMm: 70,
      netMm: 70,
      hacimM3: 350,
    });
    expect(r.body.cihazlar[0].son['soil-moisture'].value).toBe(0.15);
    expect(
      (await call('GET', `/fields/${ciftciTarla}/iot?toprak=../../etc`, ciftci.token)).status,
    ).toBe(400);
  });
});

describe('yetki iptali: cihaz sırrı', () => {
  it('yazma yetkisi kalkan kişinin kurduğu cihazın sırrı geçersizleşir', async () => {
    const [d] = await sql<{ id: string }>(
      `INSERT INTO devices(field_id, name, kind) VALUES ($1, 'Nem İptal', 'nem-sensoru') RETURNING id`,
      [ciftciTarla],
    );
    const yetki = { userId: komsu.userId, level: 'write' };
    expect((await call('POST', `/fields/${ciftciTarla}/access`, ciftci.token, yetki)).status).toBe(
      201,
    );
    const p = await call('POST', `/devices/${d!.id}/provision`, komsu.token);
    expect(p.status).toBe(201);
    const del = await call('DELETE', `/fields/${ciftciTarla}/access/${komsu.userId}`, ciftci.token);
    expect(del.status).toBe(204);

    const olcumler = [{ at: new Date().toISOString(), metric: 'soil-moisture', value: 0.2 }];
    const z = Date.now();
    const r = await call(
      'POST',
      '/iot/olcum',
      undefined,
      { olcumler },
      {
        'x-cihaz': d!.id,
        'x-zaman': String(z),
        'x-imza': iotImzala(p.body.secret, imzaMetni(d!.id, z, olcumler as never)),
      },
    );
    expect(r.status).toBe(401);
    expect(await sql('SELECT 1 FROM device_secrets WHERE device_id = $1', [d!.id])).toEqual([]);
  });
});

describe('cihaz konumu ve çizim ucu', () => {
  it('drone anahtar alır, konum gönderir; olmayan konum reddedilir', async () => {
    const [d] = await sql<{ id: string }>(
      `INSERT INTO devices(field_id, name, kind) VALUES ($1, 'Drone', 'drone') RETURNING id`,
      [ciftciTarla],
    );
    const p = await call('POST', `/devices/${d!.id}/provision`, ciftci.token);
    expect(p.status).toBe(201);
    const at = new Date().toISOString();
    const olcumler = [
      { at, metric: 'lat', value: 39.12 },
      { at, metric: 'lon', value: 27.18 },
      { at: new Date(Date.now() - 1000).toISOString(), metric: 'lat', value: 500 },
    ];
    const z = Date.now();
    const r = await call(
      'POST',
      '/iot/olcum',
      undefined,
      { olcumler },
      {
        'x-cihaz': d!.id,
        'x-zaman': String(z),
        'x-imza': iotImzala(p.body.secret, imzaMetni(d!.id, z, olcumler as never)),
      },
    );
    expect(r.body).toEqual({ yazilan: 2, tekrar: 0, reddedilen: 1 });
  });
  it('çizim ucu: olmayan duyuru ve bozuk ad 404, hata sızdırmaz', async () => {
    for (const ad of ['00000000-0000-0000-0000-000000000000.jpg', '..%2F..%2Fx', 'a.jpg'])
      expect((await call('GET', `/cizim/duyuru/${ad}`)).status).toBe(404);
  });
});
