/* eslint-disable @typescript-eslint/no-explicit-any -- testlerde yanıt gövdesi serbest biçimli */
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NotificationJob, NotificationQueue } from '@tarim/workers';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../app.module';
import { FakeSmsProvider } from '../auth/sms';
import { base32Decode, hotp, totpStep } from '../auth/totp';
import { importCropCatalog } from '../crops';
import { migrate, systemTx } from '../db/db';
import { createTestDb } from '../db/testdb';
import { foldTr, Places } from '../places';
import { katla, siralaTalepler, teklifKabulEdilebilir } from './kurallar';

/** G39: Pusula Pazar — Yerel Ürün Köprüsü (talep, eşleşme, mesaj, teklif, puan) ve İlan Pazarı. */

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
  /** null: sürüm yollamayan 0.2.0 uygulaması. */
  surum: string | null = '0.3.0',
) {
  const res = await fetch(base + path, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(surum ? { 'x-pazar-surum': surum } : {}),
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

type Kisi = Awaited<ReturnType<typeof login>>;
let esnaf: Kisi;
let ciftci: Kisi; // Bergama domates, bildirimi açık
let uzak: Kisi; // Ankara domates: talebi görmez
let bayi: Kisi;
let yabanci: Kisi; // profilsiz
let admin: Kisi;
let adminMfasiz: Kisi;
const bugun = () => new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
const gunSonra = (n: number) =>
  new Date(Date.parse(bugun()) + n * 86_400_000).toISOString().slice(0, 10);

async function tarla(k: Kisi, il: string, ilce: string, urun: string) {
  const id = (
    await call('POST', '/fields', k.token, { name: `${urun} ${ilce}`, lat: 38.9, lon: 27.8 })
  ).body.id as string;
  await sql(`UPDATE fields SET province = $2, district = $3, crop_id = $4 WHERE id = $1`, [
    id,
    il,
    ilce,
    urun,
  ]);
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
  esnaf = await login('+905321390001');
  ciftci = await login('+905321390002');
  uzak = await login('+905321390003');
  bayi = await login('+905321390004');
  yabanci = await login('+905321390005');
  const a = await login('+905321390006');
  await sql(`INSERT INTO user_roles(user_id, role) VALUES ($1, 'admin')`, [a.userId]);
  adminMfasiz = await login('+905321390006');
  // Panel gibi: yönetici uçları TOTP ikinci adımı ister.
  admin = await login('+905321390007');
  await sql(`INSERT INTO user_roles(user_id, role) VALUES ($1, 'admin')`, [admin.userId]);
  const e = await call('POST', '/panel/mfa/enroll', admin.token);
  await call('POST', '/panel/mfa/verify', admin.token, {
    code: hotp(base32Decode(e.body.secret), totpStep(new Date())),
  });
  await tarla(ciftci, 'İzmir', 'Bergama', 'domates');
  await tarla(uzak, 'Ankara', 'Polatlı', 'domates');
  for (const [k, t] of [
    [ciftci, 'tok-ciftci-0001'],
    [uzak, 'tok-uzak-00001'],
  ] as const)
    await sql(`INSERT INTO push_tokens(user_id, token, platform) VALUES ($1,$2,'android')`, [
      k.userId,
      t,
    ]);
}, 120_000);

afterAll(async () => {
  await app?.close();
});

describe('saf kurallar', () => {
  it('bölge akışı: önce benim ürünüm, sonra aynı ilçe, sonra en yeni', () => {
    const r = siralaTalepler(
      [
        { id: 'a', cropId: 'elma', district: 'Bergama', createdAt: '2026-12-03' },
        { id: 'b', cropId: 'domates', district: 'Dikili', createdAt: '2026-12-01' },
        { id: 'c', cropId: 'domates', district: 'Bergama', createdAt: '2026-12-02' },
        { id: 'd', cropId: 'elma', district: null, createdAt: '2026-12-04' },
      ],
      { urunler: new Set(['domates']), ilceler: new Set(['bergama']) },
    );
    expect(r.map((x) => x.id)).toEqual(['c', 'b', 'a', 'd']);
  });
  it('kabul: yalnız karşı tarafın en son teklifi, anlaşmadan önce', () => {
    const t = [
      { id: 1, gonderenId: 'x', fiyat: 20, miktar: 100 },
      { id: 2, gonderenId: 'y', fiyat: 15, miktar: 100 },
      { id: 3, gonderenId: 'x', fiyat: 18, miktar: 100 },
    ];
    expect(teklifKabulEdilebilir(t, 3, 'y', false).ok).toBe(true);
    expect(teklifKabulEdilebilir(t, 1, 'y', false)).toMatchObject({ ok: false });
    expect(teklifKabulEdilebilir(t, 2, 'y', false)).toMatchObject({ ok: false });
    expect(teklifKabulEdilebilir(t, 3, 'y', true)).toMatchObject({ ok: false });
    expect(teklifKabulEdilebilir(t, 9, 'y', false)).toMatchObject({ ok: false });
  });
});

describe('profil ve onay', () => {
  it('profil yokken tarladan il önerir; çiftçi kendiliğinden onaylı', async () => {
    const g = await call('GET', '/pazar/profil', ciftci.token);
    expect(g.body.profil).toBeNull();
    expect(g.body.oneri).toMatchObject({ rol: 'ciftci', province: 'İzmir', district: 'Bergama' });
    expect(g.body.urunlerim.map((u: any) => u.id)).toEqual(['domates']);
    const p = await call('PUT', '/pazar/profil', ciftci.token, {
      rol: 'ciftci',
      province: 'İzmir',
      district: 'Bergama',
      kvkk: true,
    });
    expect(p.body.durum).toBe('onayli');
    await call('PUT', '/pazar/profil', uzak.token, {
      rol: 'ciftci',
      province: 'Ankara',
      kvkk: true,
    });
  });

  it('esnaf vergi no ister, onay bekler, onaysız talep açamaz; yönetici onaylar', async () => {
    const eksik = await call('PUT', '/pazar/profil', esnaf.token, {
      rol: 'esnaf',
      province: 'İzmir',
      kvkk: true,
    });
    expect(eksik.status).toBe(400);
    const kvkksiz = await call('PUT', '/pazar/profil', esnaf.token, {
      rol: 'esnaf',
      isletmeAdi: 'Yıldız Manav',
      vergiNo: '1234567890',
      province: 'İzmir',
    });
    expect(kvkksiz.status).toBe(400);
    const p = await call('PUT', '/pazar/profil', esnaf.token, {
      rol: 'esnaf',
      isletmeAdi: 'Yıldız Manav',
      vergiNo: '1234567890',
      province: 'İzmir',
      district: 'Bergama',
      kvkk: true,
    });
    expect(p.body.durum).toBe('onay-bekliyor');
    const erken = await call('POST', '/pazar/talepler', esnaf.token, {
      cropId: 'domates',
      miktarKg: 100,
      sonTarih: gunSonra(2),
    });
    expect(erken.status).toBe(403);
    expect((await call('GET', '/pazar/yonetim/basvurular', esnaf.token)).status).toBe(403);
    expect((await call('GET', '/pazar/yonetim/basvurular', adminMfasiz.token)).status).toBe(403);
    const liste = await call('GET', '/pazar/yonetim/basvurular', admin.token);
    expect(liste.body.some((x: any) => x.userId === esnaf.userId)).toBe(true);
    const o = await call('POST', `/pazar/yonetim/${esnaf.userId}/durum`, admin.token, {
      durum: 'onayli',
    });
    expect(o.status).toBe(200);
    // Aynı bilgilerle yeniden kaydetmek onayı düşürmez; vergi no değişirse yeniden onay.
    const ayni = await call('PUT', '/pazar/profil', esnaf.token, {
      rol: 'esnaf',
      isletmeAdi: 'Yıldız Manav',
      vergiNo: '1234567890',
      province: 'İzmir',
      district: 'Bergama',
      kvkk: true,
    });
    expect(ayni.body.durum).toBe('onayli');
  });
});

describe('Yerel Ürün Köprüsü', () => {
  let talepId: string;
  let sohbetId: string;

  it('esnaf talep açar; yalnız aynı ildeki domates çiftçisine bildirim gider', async () => {
    jobs.length = 0;
    const gecmis = await call('POST', '/pazar/talepler', esnaf.token, {
      cropId: 'domates',
      miktarKg: 100,
      sonTarih: gunSonra(90),
    });
    expect(gecmis.status).toBe(400);
    const r = await call('POST', '/pazar/talepler', esnaf.token, {
      cropId: 'domates',
      miktarKg: 100,
      sonTarih: gunSonra(2),
      fiyatTlKg: 18,
    });
    expect(r.status).toBe(201);
    talepId = r.body.id;
    // 5'ten az eşleşme sayısı gizlenir (tek çiftçiyi belli etmesin); bildirim yine gider.
    expect(r.body.bildirilen).toBeNull();
    expect(jobs.map((j) => j.userId)).toEqual([ciftci.userId]);
    expect(jobs[0]!.title).toContain('Domates');
    // Çiftçi talep açamaz.
    expect(
      (
        await call('POST', '/pazar/talepler', ciftci.token, {
          cropId: 'domates',
          miktarKg: 5,
          sonTarih: gunSonra(1),
        })
      ).status,
    ).toBe(403);
  });

  it('bölge akışında çiftçi görür, uzak il görmez; telefon numarası yoktur', async () => {
    const a = await call('GET', '/pazar/talepler', ciftci.token);
    const t = a.body.bolge.find((x: any) => x.id === talepId);
    expect(t).toMatchObject({ esnafAdi: 'Yıldız Manav', benimUrunum: true, ayniIlce: true });
    expect(JSON.stringify(a.body)).not.toContain('+90532');
    const u = await call('GET', '/pazar/talepler', uzak.token);
    expect(u.body.bolge.find((x: any) => x.id === talepId)).toBeUndefined();
    const e = await call('GET', '/pazar/talepler', esnaf.token);
    expect(e.body.benim[0]).toMatchObject({ id: talepId, durum: 'acik', teklifSayisi: 0 });
  });

  it('çiftçi ilgi gösterir, mesajla teklif verir; esnaf karşı teklif, çiftçi kabul eder', async () => {
    jobs.length = 0;
    const i = await call('POST', `/pazar/talepler/${talepId}/ilgi`, ciftci.token, {
      metin: 'Merhaba, domatesim hazır.',
    });
    expect(i.status).toBe(200);
    sohbetId = i.body.sohbetId;
    // İkinci ilgi aynı sohbeti döndürür.
    expect(
      (await call('POST', `/pazar/talepler/${talepId}/ilgi`, ciftci.token)).body.sohbetId,
    ).toBe(sohbetId);
    expect(jobs.some((j) => j.userId === esnaf.userId)).toBe(true);

    const t1 = await call('POST', `/pazar/sohbetler/${sohbetId}/mesaj`, ciftci.token, {
      metin: 'Kilosu 20 TL, 100 kg.',
      teklifFiyat: 20,
      teklifMiktar: 100,
    });
    expect(t1.status).toBe(201);
    // Kendi teklifini kabul edemez.
    expect(
      (
        await call('POST', `/pazar/sohbetler/${sohbetId}/kabul`, ciftci.token, {
          mesajId: t1.body.id,
        })
      ).status,
    ).toBe(400);
    const t2 = await call('POST', `/pazar/sohbetler/${sohbetId}/mesaj`, esnaf.token, {
      metin: '18 TL olur mu?',
      teklifFiyat: 18,
      teklifMiktar: 100,
    });
    // Anlaşmadan önce puan verilemez.
    expect(
      (await call('POST', `/pazar/sohbetler/${sohbetId}/puan`, esnaf.token, { puan: 5 })).status,
    ).toBe(400);
    const k = await call('POST', `/pazar/sohbetler/${sohbetId}/kabul`, ciftci.token, {
      mesajId: t2.body.id,
    });
    expect(k.status).toBe(200);
    expect(k.body).toEqual({ fiyat: 18, miktar: 100 });
    // 100 kg'ın tamamı karşılandı: talep "anlaşıldı".
    const e = await call('GET', '/pazar/talepler', esnaf.token);
    expect(e.body.benim[0]).toMatchObject({ durum: 'anlasildi', teklifSayisi: 1 });
    // Anlaşmadan sonra yeni teklif yok.
    expect(
      (
        await call('POST', `/pazar/sohbetler/${sohbetId}/mesaj`, esnaf.token, {
          metin: 'x',
          teklifFiyat: 1,
        })
      ).status,
    ).toBe(400);
  });

  it('sohbet ayrıntısı ve okunmamış sayısı; yabancı sohbeti göremez', async () => {
    const liste = await call('GET', '/pazar/sohbetler', esnaf.token);
    const s = liste.body.find((x: any) => x.id === sohbetId);
    expect(s).toMatchObject({ konu: 'Domates talebi', benimRolum: 'alici', anlasildi: true });
    expect(s.okunmamis).toBeGreaterThan(0);
    const d = await call('GET', `/pazar/sohbetler/${sohbetId}`, esnaf.token);
    expect(d.body.anlasma).toMatchObject({ fiyat: 18, miktar: 100 });
    expect(d.body.konu).toMatchObject({ tur: 'talep', baslik: 'Domates' });
    // ilk ilgi mesajı + 2 teklif + "kabul ettim"
    expect(d.body.mesajlar.length).toBe(4);
    const sonra = await call('GET', '/pazar/sohbetler', esnaf.token);
    expect(sonra.body.find((x: any) => x.id === sohbetId).okunmamis).toBe(0);
    expect((await call('GET', `/pazar/sohbetler/${sohbetId}`, uzak.token)).status).toBe(404);
    expect(
      (await call('POST', `/pazar/sohbetler/${sohbetId}/mesaj`, uzak.token, { metin: 'selam' }))
        .status,
    ).toBe(404);
  });

  it('iki taraf puanlar; ortalama akışta görünür', async () => {
    expect(
      (await call('POST', `/pazar/sohbetler/${sohbetId}/puan`, esnaf.token, { puan: 5 })).status,
    ).toBe(200);
    expect(
      (await call('POST', `/pazar/sohbetler/${sohbetId}/puan`, ciftci.token, { puan: 4 })).status,
    ).toBe(200);
    const p = await call('GET', '/pazar/profil', ciftci.token);
    expect(p.body.puan).toEqual({ ortalama: 5, sayi: 1 });
  });
});

describe('İlan Pazarı', () => {
  let ilanId: string;

  it('bayi onaysız ilan veremez; onaydan sonra verir', async () => {
    await call('PUT', '/pazar/profil', bayi.token, {
      rol: 'bayi',
      isletmeAdi: 'Ege Tarım Makine',
      vergiNo: '9876543210',
      province: 'Manisa',
      kvkk: true,
    });
    const ilan = {
      kategori: 'traktor',
      baslik: '2015 model 75 beygir traktör',
      aciklama: 'Bakımlı, 4200 saatte.',
      fiyatTl: 950000,
      durumUrun: 'ikinci-el',
    };
    expect((await call('POST', '/pazar/ilanlar', bayi.token, ilan)).status).toBe(403);
    await call('POST', `/pazar/yonetim/${bayi.userId}/durum`, admin.token, { durum: 'onayli' });
    const r = await call('POST', '/pazar/ilanlar', bayi.token, ilan);
    expect(r.status).toBe(201);
    ilanId = r.body.id;
    expect((await call('POST', '/pazar/ilanlar', esnaf.token, ilan)).status).toBe(403);
  });

  it('liste süzgeçleri ve arama', async () => {
    const hepsi = await call('GET', '/pazar/ilanlar', ciftci.token);
    expect(hepsi.body[0]).toMatchObject({ id: ilanId, sahipAdi: 'Ege Tarım Makine', benim: false });
    expect((await call('GET', '/pazar/ilanlar?kategori=sulama', ciftci.token)).body.length).toBe(0);
    expect((await call('GET', '/pazar/ilanlar?il=Manisa', ciftci.token)).body.length).toBe(1);
    expect((await call('GET', '/pazar/ilanlar?q=beygir', ciftci.token)).body.length).toBe(1);
    expect((await call('GET', '/pazar/ilanlar?q=100%25', ciftci.token)).body.length).toBe(0);
    expect((await call('GET', '/pazar/ilanlar?kategori=xyz', ciftci.token)).status).toBe(400);
  });

  it('çiftçi ilana mesaj atar; profilsiz kullanıcı atamaz; sahip kendi ilanına atamaz', async () => {
    const m = await call('POST', `/pazar/ilanlar/${ilanId}/ilgi`, ciftci.token, {
      metin: 'Pazarlık payı var mı?',
    });
    expect(m.status).toBe(200);
    const d = await call('GET', `/pazar/sohbetler/${m.body.sohbetId}`, bayi.token);
    expect(d.body).toMatchObject({ benimRolum: 'satici', konu: { tur: 'ilan' } });
    expect((await call('POST', `/pazar/ilanlar/${ilanId}/ilgi`, yabanci.token)).status).toBe(403);
    expect((await call('POST', `/pazar/ilanlar/${ilanId}/ilgi`, bayi.token)).status).toBe(400);
    const a = await call('GET', `/pazar/ilanlar/${ilanId}`, ciftci.token);
    expect(a.body.sohbetId).toBe(m.body.sohbetId);
  });

  it('G44: ilan numarası, gelişmiş süzgeç, görüntülenme, favori, fiyat ve satıldı bildirimi', async () => {
    const a = await call('GET', `/pazar/ilanlar/${ilanId}`, ciftci.token);
    expect(a.body.ilanNo).toBeGreaterThan(100000);
    expect(a.body.fiyatGecmisi).toHaveLength(1);
    expect(a.body.favoriSayisi).toBeNull(); // yalnız sahibi görür
    // aynı gün ikinci bakış sayılmaz, sahibin bakışı sayılmaz
    await call('GET', `/pazar/ilanlar/${ilanId}`, ciftci.token);
    await call('GET', `/pazar/ilanlar/${ilanId}`, bayi.token);
    expect((await call('GET', `/pazar/ilanlar/${ilanId}`, bayi.token)).body.goruntulenme).toBe(1);
    const no = a.body.ilanNo;
    expect((await call('GET', `/pazar/ilanlar?q=${no}`, ciftci.token)).body).toHaveLength(1);
    expect((await call('GET', `/pazar/ilanlar?q=${no + 1}`, ciftci.token)).body).toHaveLength(0);
    expect(
      (await call('GET', '/pazar/ilanlar?fiyatMin=900000&fiyatMax=1000000', ciftci.token)).body,
    ).toHaveLength(1);
    expect((await call('GET', '/pazar/ilanlar?fiyatMax=100000', ciftci.token)).body).toHaveLength(
      0,
    );
    expect((await call('GET', '/pazar/ilanlar?sure=48s', ciftci.token)).body).toHaveLength(1);
    expect((await call('GET', '/pazar/ilanlar?ilce=Soma', ciftci.token)).body).toHaveLength(0);
    expect((await call('GET', '/pazar/ilanlar?sure=2y', ciftci.token)).status).toBe(400);

    expect(
      (await call('POST', `/pazar/ilanlar/${ilanId}/favori`, ciftci.token)).body.favoride,
    ).toBe(true);
    const fav = await call('GET', '/pazar/favoriler', ciftci.token);
    expect(fav.body.map((x: any) => x.id)).toEqual([ilanId]);
    expect((await call('GET', '/pazar/ilanlar', ciftci.token)).body[0].favoride).toBe(true);
    expect((await call('GET', `/pazar/ilanlar/${ilanId}`, bayi.token)).body.favoriSayisi).toBe(1);

    // başkası fiyatı değiştiremez; sahibi düşürünce favoriye alana bildirim
    expect(
      (await call('PUT', `/pazar/ilanlar/${ilanId}/fiyat`, ciftci.token, { fiyatTl: 1 })).status,
    ).toBe(404);
    jobs.length = 0;
    const f = await call('PUT', `/pazar/ilanlar/${ilanId}/fiyat`, bayi.token, { fiyatTl: 855000 });
    expect(f.body).toMatchObject({ degisti: true, yon: 'dustu', yuzde: 10, bildirilen: 1 });
    expect(jobs.at(-1)).toMatchObject({
      userId: ciftci.userId,
      title: 'Favori ilanınızın fiyatı düştü',
    });
    expect(
      (await call('GET', `/pazar/ilanlar/${ilanId}`, ciftci.token)).body.fiyatGecmisi,
    ).toHaveLength(2);

    const sat = await call('POST', `/pazar/ilanlar/${ilanId}/satildi`, bayi.token);
    expect(sat.body).toMatchObject({ satildi: true, bildirilen: 1 });
    expect(jobs.at(-1)).toMatchObject({ userId: ciftci.userId, title: 'Favori ilanınız satıldı' });
    expect((await call('GET', '/pazar/ilanlar', ciftci.token)).body).toHaveLength(0);
    expect((await call('GET', '/pazar/favoriler', ciftci.token)).body[0].satildi).toBe(true);
    expect(
      (await call('DELETE', `/pazar/ilanlar/${ilanId}/favori`, ciftci.token)).body.favoride,
    ).toBe(false);
  });

  it('G44: açık telefon isteğe bağlı ve biçimi denetlenir; öneri listesi çalışır', async () => {
    const ilan = {
      kategori: 'ekipman',
      baslik: 'Zeytin silkeleme makinesi',
      aciklama: 'Az kullanılmış.',
      fiyatTl: 40000,
      durumUrun: 'ikinci-el',
    };
    expect(
      (await call('POST', '/pazar/ilanlar', bayi.token, { ...ilan, telefon: '123' })).status,
    ).toBe(400);
    const r = await call('POST', '/pazar/ilanlar', bayi.token, {
      ...ilan,
      telefon: '0532 999 88 77',
    });
    expect(r.status).toBe(201);
    expect((await call('GET', `/pazar/ilanlar/${r.body.id}`, ciftci.token)).body.telefon).toBe(
      '+905329998877',
    );
    const o = await call('GET', '/pazar/ilanlar-oneri', ciftci.token);
    expect(o.status).toBe(200);
    expect(Array.isArray(o.body)).toBe(true);
    await call('POST', `/pazar/ilanlar/${r.body.id}/kaldir`, bayi.token);
  });

  it('yalnız sahibi kaldırır; kaldırılan ilan listeden ve ayrıntıdan düşer', async () => {
    expect((await call('POST', `/pazar/ilanlar/${ilanId}/kaldir`, ciftci.token)).status).toBe(404);
    expect((await call('POST', `/pazar/ilanlar/${ilanId}/kaldir`, bayi.token)).status).toBe(200);
    expect((await call('GET', '/pazar/ilanlar', ciftci.token)).body.length).toBe(0);
    expect((await call('GET', `/pazar/ilanlar/${ilanId}`, ciftci.token)).status).toBe(404);
    expect((await call('GET', `/pazar/ilanlar/${ilanId}`, bayi.token)).status).toBe(200);
  });

  it('KVKK dışa aktarımı pazar verisini içerir, karşı tarafın kimliğini içermez', async () => {
    const x = await call('GET', '/me/export', ciftci.token);
    expect(x.status).toBe(200);
    expect(x.body.pazar.profil).toMatchObject({ rol: 'ciftci' });
    expect(x.body.pazar.sohbetler.length).toBe(2);
    expect(x.body.pazar.gonderdigimMesajlar.length).toBeGreaterThan(0);
    expect(x.body.pazar.aldigimPuanlar).toEqual([expect.objectContaining({ puan: 5 })]);
    expect(JSON.stringify(x.body.pazar)).not.toContain(esnaf.userId);
  });

  it('askıya alınan hesap mesaj atamaz', async () => {
    await call('POST', `/pazar/yonetim/${ciftci.userId}/durum`, admin.token, { durum: 'askida' });
    const s = (await call('GET', '/pazar/sohbetler', ciftci.token)).body[0];
    expect(
      (await call('POST', `/pazar/sohbetler/${s.id}/mesaj`, ciftci.token, { metin: 'selam' }))
        .status,
    ).toBe(403);
  });
});

describe('G55: yenileme', () => {
  let egirdir: Kisi; // Isparta çiftçisi
  let manav: Kisi; // Isparta esnafı
  const kimlik = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const talep = { cropId: 'elma', miktarKg: 300, sonTarih: gunSonra(5), fiyatTlKg: 30 };

  beforeAll(async () => {
    egirdir = await login('+905321390011');
    manav = await login('+905321390012');
    await tarla(egirdir, 'Isparta', 'Eğirdir', 'elma-kiraz-armut-ortulu');
    // Klavyede Türkçe harf olmadan yazılan il adı listedeki yazılışa çevrilir.
    const p = await call('PUT', '/pazar/profil', egirdir.token, {
      rol: 'ciftci',
      province: 'isparta',
      district: 'egirdir',
      kvkk: true,
    });
    expect(p.body).toMatchObject({ province: 'Isparta', district: 'Eğirdir' });
    await call('PUT', '/pazar/profil', manav.token, {
      rol: 'esnaf',
      isletmeAdi: 'Göller Manav',
      vergiNo: '5554443332',
      province: 'Isparta',
      // İlçe yok: komşu ilçe eşleşmesi devreye girmez, yalnız il adı karşılaştırılır.
      kvkk: true,
    });
    await call('POST', `/pazar/yonetim/${manav.userId}/durum`, admin.token, { durum: 'onayli' });
  });

  it('listede olmayan il reddedilir', async () => {
    const r = await call('PUT', '/pazar/profil', yabanci.token, {
      rol: 'ciftci',
      province: 'Atlantis',
      kvkk: true,
    });
    expect(r.status).toBe(400);
  });

  it('veritabanındaki ve koddaki harf katlaması aynı sonucu verir', async () => {
    for (const ad of ['Isparta', 'Iğdır', 'İzmir', 'IĞDIR', 'Şanlıurfa', 'ÇANAKKALE', 'Muğla'])
      expect((await sql<{ k: string }>(`SELECT ${katla('$1::text')} AS k`, [ad]))[0]!.k, ad).toBe(
        foldTr(ad),
      );
  });

  it('ürün listesi sade adlarla gelir; eski katalog kimliği de tanınır', async () => {
    const l = (await call('GET', '/pazar/urunler', manav.token)).body;
    expect(l.map((u: any) => u.ad)).toEqual(expect.arrayContaining(['Elma', 'Kiraz', 'Marul']));
    expect(l.some((u: any) => /[(%]/.test(u.ad))).toBe(false);
    // Listedeki her karşılık sulama katalogunda gerçekten vardır; katalogdaki her ürün listede bir karşılık bulur.
    expect(
      await sql(
        `SELECT x FROM pazar_urunler u, unnest(u.cropler) x WHERE x NOT IN (SELECT id FROM crops)`,
      ),
    ).toEqual([]);
    expect(
      await sql(
        `SELECT id FROM crops c WHERE NOT EXISTS (SELECT 1 FROM pazar_urunler u WHERE c.id = ANY(u.cropler))`,
      ),
    ).toEqual([]);
    expect(
      (await call('GET', '/pazar/profil', egirdir.token)).body.urunlerim.map((u: any) => u.ad),
    ).toEqual(['Elma', 'Kiraz', 'Armut']);
    expect((await call('GET', '/pazar/urunler/yok-boyle/fiyat', manav.token)).status).toBe(400);
  });

  it('ürün fiyatı: kaynaklı, en yeni gün, kendi ili önce; eski fiyat ve başka ürün çıkmaz', async () => {
    await sql(
      `INSERT INTO market_sources(id, name, url, license_note) VALUES ('t-hal', 'Test Hal', 'https://x.test', 't')`,
    );
    await sql(
      `INSERT INTO market_places(id, source_id, name, province) VALUES ('h-ist', 't-hal', 'İstanbul Hali', 'İstanbul'), ('h-isp', 't-hal', 'Isparta Hali', 'Isparta')`,
    );
    const ekle = (yer: string, ad: string, crop: string | null, en: number, gun: number) =>
      sql(
        `INSERT INTO market_prices(source_id, place_id, crop_id, product_name, price_min, price_max, price_date, fetched_at, source_version, source_url, raw_sha256)
         VALUES ('t-hal', $1, $2, $3, $4::numeric, $4::numeric + 5, $5::date, now(), 'v1', 'https://x.test', repeat('a', 64))`,
        [yer, crop, ad, en, gunSonra(-gun)],
      );
    await ekle('h-ist', 'ELMA (STARKING)', null, 30, 1);
    await ekle('h-isp', 'Elma', null, 25, 2);
    await ekle('h-isp', 'Elma', null, 10, 9);
    await ekle('h-isp', 'Elmalı turta', null, 99, 0);
    await ekle('h-ist', 'Domates', 'domates', 40, 20);
    const f = await call('GET', '/pazar/urunler/elma/fiyat', manav.token);
    expect(f.body.map((x: any) => [x.yer, x.urunAdi, x.enAz, x.enCok])).toEqual([
      ['Isparta Hali', 'Elma', 25, 30],
      ['İstanbul Hali', 'ELMA (STARKING)', 30, 35],
    ]);
    expect((await call('GET', '/pazar/urunler/domates/fiyat', manav.token)).body).toEqual([]);
  });

  it('Isparta: çiftçi kendi ilinin talebini görür; aynı gönderim iki kez talep açmaz', async () => {
    const b = { ...talep, istemciNo: kimlik(1) };
    const [a, c] = await Promise.all([
      call('POST', '/pazar/talepler', manav.token, b),
      call('POST', '/pazar/talepler', manav.token, b),
    ]);
    expect([a.status, c.status]).toEqual([201, 201]);
    expect(a.body.id).toBe(c.body.id);
    const l = await call('GET', '/pazar/talepler', egirdir.token);
    expect(l.body.bolge).toHaveLength(1);
    expect(l.body.bolge[0]).toMatchObject({ id: a.body.id, komsu: false, benimUrunum: true });
  });

  it('aynı mesaj ve ilan yeniden gelirse tek kayıt; başkasının aynı kimliği etkilenmez', async () => {
    const t = (await call('GET', '/pazar/talepler', egirdir.token)).body.bolge[0].id;
    const i = { metin: 'Elmam hazır', istemciNo: kimlik(2) };
    const s1 = await call('POST', `/pazar/talepler/${t}/ilgi`, egirdir.token, i);
    const s2 = await call('POST', `/pazar/talepler/${t}/ilgi`, egirdir.token, i);
    expect(s2.body.sohbetId).toBe(s1.body.sohbetId);
    jobs.length = 0;
    const yol = `/pazar/sohbetler/${s1.body.sohbetId}/mesaj`;
    const m = { metin: 'Kaç kasa?', istemciNo: kimlik(3) };
    const r1 = await call('POST', yol, manav.token, m);
    const r2 = await call('POST', yol, manav.token, m);
    expect(r2.body.id).toBe(r1.body.id);
    expect(jobs).toHaveLength(1);
    // Kimlik kişiye özeldir.
    expect((await call('POST', yol, egirdir.token, m)).body.id).not.toBe(r1.body.id);
    const d = await call('GET', `/pazar/sohbetler/${s1.body.sohbetId}`, egirdir.token);
    expect(d.body.mesajlar.map((x: any) => x.metin)).toEqual([
      'Elmam hazır',
      'Kaç kasa?',
      'Kaç kasa?',
    ]);

    const ilan = {
      kategori: 'ekipman',
      baslik: 'Elma sandığı',
      aciklama: '50 adet',
      fiyatTl: 2500,
      durumUrun: 'ikinci-el',
      istemciNo: kimlik(4),
    };
    const [a, b] = await Promise.all([
      call('POST', '/pazar/ilanlar', egirdir.token, ilan),
      call('POST', '/pazar/ilanlar', egirdir.token, ilan),
    ]);
    expect(a.body).toEqual(b.body);
    expect((await call('GET', '/pazar/ilanlarim', egirdir.token)).body).toHaveLength(1);
    // Türkçe harfsiz arama ve il süzgeci.
    for (const q of ['q=sandigi', 'q=SANDIĞI', 'il=ISPARTA', 'il=isparta&ilce=egirdir'])
      expect(
        (await call('GET', `/pazar/ilanlar?${encodeURI(q)}`, manav.token)).body,
        q,
      ).toHaveLength(1);
  });

  it('500 mesajı geçen sohbette en yeni mesaj görünür', async () => {
    const s = (await call('GET', '/pazar/sohbetler', egirdir.token)).body[0].id;
    await sql(
      `INSERT INTO pazar_mesajlar(sohbet_id, gonderen_id, metin)
       SELECT $1, $2, 'dolgu ' || n FROM generate_series(1, 520) n`,
      [s, egirdir.userId],
    );
    await sql(
      `UPDATE pazar_mesajlar SET created_at = now() - interval '1 hour' WHERE sohbet_id = $1`,
      [s],
    );
    const r = await call('POST', `/pazar/sohbetler/${s}/mesaj`, manav.token, { metin: 'en son' });
    const d = await call('GET', `/pazar/sohbetler/${s}`, egirdir.token);
    expect(d.body.mesajlar).toHaveLength(500);
    expect(d.body.mesajlar.at(-1)).toMatchObject({ id: r.body.id, metin: 'en son' });
    expect(d.body.eskiVar).toBe(true);
  });

  it('okunmamış sayısı; sohbet açılınca sıfırlanır', async () => {
    const s = (await call('GET', '/pazar/sohbetler', egirdir.token)).body[0].id;
    await call('POST', `/pazar/sohbetler/${s}/mesaj`, manav.token, { metin: 'Orada mısınız?' });
    expect((await call('GET', '/pazar/okunmamis', egirdir.token)).body).toEqual({ n: 1, arama: 0 });
    await call('GET', `/pazar/sohbetler/${s}`, egirdir.token);
    expect((await call('GET', '/pazar/okunmamis', egirdir.token)).body).toEqual({ n: 0, arama: 0 });
  });

  it('mahsul ilanı: ürün ve miktar ister, o ürünü arayan bölge esnafına haber gider', async () => {
    const ilan = {
      kategori: 'mahsul',
      baslik: 'Eğirdir elması',
      aciklama: 'Soğuk havada, kasalı.',
      fiyatTl: 32.5,
      durumUrun: 'sifir',
    };
    expect((await call('POST', '/pazar/ilanlar', egirdir.token, ilan)).status).toBe(400);
    expect(
      (
        await call('POST', '/pazar/ilanlar', egirdir.token, {
          ...ilan,
          kategori: 'ekipman',
          cropId: 'elma',
          miktarKg: 5,
        })
      ).status,
    ).toBe(400);
    jobs.length = 0;
    const r = await call('POST', '/pazar/ilanlar', egirdir.token, {
      ...ilan,
      cropId: 'elma',
      miktarKg: 800,
    });
    expect(r.status).toBe(201);
    expect(jobs.map((j) => j.userId)).toEqual([manav.userId]);
    expect(jobs[0]!.title).toContain('Elma');
    const d = await call('GET', `/pazar/ilanlar/${r.body.id}`, manav.token);
    expect(d.body).toMatchObject({ urun: 'Elma', miktarKg: 800, fiyatTl: 32.5 });
    expect(JSON.stringify(d.body)).not.toContain('sahipDurum');

    // Düzeltme yalnız sahibine açık.
    const yeni = { baslik: 'Eğirdir elması, 1. sınıf', aciklama: 'Kasalı.', miktarKg: 600 };
    expect((await call('PUT', `/pazar/ilanlar/${r.body.id}`, manav.token, yeni)).status).toBe(404);
    expect((await call('PUT', `/pazar/ilanlar/${r.body.id}`, egirdir.token, yeni)).status).toBe(
      200,
    );
    expect((await call('GET', `/pazar/ilanlar/${r.body.id}`, manav.token)).body).toMatchObject({
      baslik: 'Eğirdir elması, 1. sınıf',
      miktarKg: 600,
    });

    // Satılan ilana yeni görüşme açılamaz.
    await call('POST', `/pazar/ilanlar/${r.body.id}/satildi`, egirdir.token);
    const g = await call('POST', `/pazar/ilanlar/${r.body.id}/ilgi`, manav.token, {
      metin: 'Var mı?',
    });
    expect(g.status).toBe(400);
    expect(g.body.message).toContain('satıldı');
  });

  it('engelleme: iki yönde mesaj, liste ve talep kapanır; engel kalkınca açılır', async () => {
    const s = (await call('GET', '/pazar/sohbetler', egirdir.token)).body[0].id;
    const yaz = (k: Kisi) =>
      call('POST', `/pazar/sohbetler/${s}/mesaj`, k.token, { metin: 'orada mısın' });
    const ilanSayisi = async () =>
      (await call('GET', '/pazar/ilanlar?q=sandigi', manav.token)).body.length;
    expect(await ilanSayisi()).toBe(1);
    expect((await call('POST', `/pazar/sohbetler/${s}/engel`, yabanci.token)).status).toBe(404);
    expect((await call('POST', `/pazar/sohbetler/${s}/engel`, egirdir.token)).status).toBe(200);
    expect([(await yaz(manav)).status, (await yaz(egirdir)).status]).toEqual([403, 403]);
    expect(await ilanSayisi()).toBe(0);
    expect((await call('GET', '/pazar/talepler', egirdir.token)).body.bolge).toEqual([]);
    // Karşı taraf görüşmenin kapandığını görür ama kimin engellediği söylenmez.
    expect((await call('GET', `/pazar/sohbetler/${s}`, manav.token)).body).toMatchObject({
      engelledim: false,
      kapali: true,
    });
    // Engellenen kişi engeli kaldıramaz.
    await call('DELETE', `/pazar/sohbetler/${s}/engel`, manav.token);
    expect((await yaz(manav)).status).toBe(403);
    await call('DELETE', `/pazar/sohbetler/${s}/engel`, egirdir.token);
    expect((await yaz(manav)).status).toBe(201);
    expect(await ilanSayisi()).toBe(1);
  });

  it('yenilenmeyen ilan listeden düşer; yalnız sahibi yeniler', async () => {
    const i = (await call('GET', '/pazar/ilanlarim', egirdir.token)).body.find(
      (x: any) => x.kategori === 'ekipman',
    );
    expect(i.suresiDoldu).toBe(false);
    const bul = async () =>
      (await call('GET', '/pazar/ilanlar?q=sandigi', manav.token)).body.length;
    await sql(`UPDATE pazar_ilanlar SET updated_at = now() - interval '91 days' WHERE id = $1`, [
      i.id,
    ]);
    expect(await bul()).toBe(0);
    expect((await call('GET', `/pazar/ilanlar/${i.id}`, egirdir.token)).body.suresiDoldu).toBe(
      true,
    );
    expect((await call('POST', `/pazar/ilanlar/${i.id}/yenile`, manav.token)).status).toBe(404);
    expect((await call('POST', `/pazar/ilanlar/${i.id}/yenile`, egirdir.token)).status).toBe(200);
    expect(await bul()).toBe(1);
  });

  it('yeni başvuru ve şikâyet yöneticiye haber verir; aynı bilgi yeniden kaydedilince vermez', async () => {
    const yeni = await login('+905321390013');
    const p = {
      rol: 'esnaf',
      isletmeAdi: 'Deneme Market',
      vergiNo: '7778889990',
      province: 'Uşak',
      kvkk: true,
    };
    jobs.length = 0;
    await call('PUT', '/pazar/profil', yeni.token, p);
    expect(jobs.map((j) => j.userId).sort()).toEqual([admin.userId, adminMfasiz.userId].sort());
    // Bildirimde kişi ya da işletme bilgisi yok.
    expect(JSON.stringify(jobs)).not.toMatch(/Deneme Market|7778889990|90532/);
    jobs.length = 0;
    await call('PUT', '/pazar/profil', yeni.token, p);
    expect(jobs).toEqual([]);
  });

  it('yönetici talebi kaldırır; süresi geçen ve askıdaki esnafın talebi kapanır', async () => {
    const ac = async (n: number) =>
      (await call('POST', '/pazar/talepler', manav.token, { ...talep, istemciNo: kimlik(n) })).body
        .id as string;
    const gorunen = async () =>
      (await call('GET', '/pazar/talepler', egirdir.token)).body.bolge.map((x: any) => x.id);
    const kaldirilan = await ac(20);
    const eski = await ac(21);
    const acik = await ac(22);
    const yol = `/pazar/yonetim/talepler/${kaldirilan}/kaldir`;
    expect((await call('POST', yol, egirdir.token)).status).toBe(403);
    expect((await call('POST', yol, adminMfasiz.token)).status).toBe(403);
    expect((await call('POST', yol, admin.token)).status).toBe(200);
    await sql(`UPDATE pazar_talepler SET son_tarih = current_date - 3 WHERE id = $1`, [eski]);
    expect(await gorunen()).toContain(acik);
    expect(await gorunen()).not.toContain(kaldirilan);
    expect((await call('POST', `/pazar/talepler/${eski}/ilgi`, egirdir.token)).status).toBe(400);

    const ilan = (await call('GET', '/pazar/ilanlarim', egirdir.token)).body.find(
      (x: any) => !x.satildi,
    );
    await call('POST', `/pazar/yonetim/${manav.userId}/durum`, admin.token, { durum: 'askida' });
    expect(await gorunen()).toEqual([]);
    expect((await call('POST', `/pazar/talepler/${acik}/ilgi`, egirdir.token)).status).toBe(400);
    // Askıdaki ilan sahibinin ilanı da ayrıntıda ve iletişimde kapanır.
    await call('POST', `/pazar/yonetim/${egirdir.userId}/durum`, admin.token, { durum: 'askida' });
    expect((await call('GET', `/pazar/ilanlar/${ilan.id}`, bayi.token)).status).toBe(404);
    expect((await call('POST', `/pazar/ilanlar/${ilan.id}/ilgi`, bayi.token)).status).toBe(404);
  });
});

describe('G56: eski uygulama, sayfalama, kalan miktar, yinelenen alım', () => {
  let c1: Kisi;
  let c2: Kisi;
  let uzakta: Kisi; // Hatay; tarlası kayıtlı değil
  let e1: Kisi;
  const eski = (m: string, p: string, k: Kisi, b?: unknown) => call(m, p, k.token, b, null);
  const talep = { cropId: 'nar', miktarKg: 300, sonTarih: gunSonra(4) };
  const teklif = async (sohbet: string, k: Kisi, kg: number, fiyat = 20) =>
    (
      await call('POST', `/pazar/sohbetler/${sohbet}/mesaj`, k.token, {
        metin: `${kg} kg`,
        teklifFiyat: fiyat,
        teklifMiktar: kg,
      })
    ).body.id as number;
  const mahsulAc = async (kg: number, ek = {}) =>
    (
      await call('POST', '/pazar/ilanlar', c1.token, {
        kategori: 'mahsul',
        cropId: 'nar',
        miktarKg: kg,
        baslik: 'Hicaz narı',
        aciklama: 'Elle toplandı.',
        fiyatTl: 32,
        durumUrun: 'sifir',
        ...ek,
      })
    ).body.id as string;

  beforeAll(async () => {
    [c1, c2, uzakta, e1] = (await Promise.all(
      [21, 22, 23, 24].map((n) => login(`+9053213900${n}`)),
    )) as [Kisi, Kisi, Kisi, Kisi];
    for (const [k, il] of [
      [c1, 'Antalya'],
      [c2, 'Antalya'],
      [uzakta, 'Hatay'],
    ] as const)
      await call('PUT', '/pazar/profil', k.token, { rol: 'ciftci', province: il, kvkk: true });
    await call('PUT', '/pazar/profil', e1.token, {
      rol: 'esnaf',
      isletmeAdi: 'Akdeniz Manav',
      vergiNo: '3332221110',
      province: 'Antalya',
      kvkk: true,
    });
    await call('POST', `/pazar/yonetim/${e1.userId}/durum`, admin.token, { durum: 'onayli' });
  });

  it('eski uygulamaya kilo fiyatlı ilan listelenmez, bağlantıda fiyat açıklanır, pazarlık açılmaz', async () => {
    const id = await mahsulAc(500);
    expect((await call('GET', '/pazar/ilanlar?q=hicaz', e1.token)).body).toHaveLength(1);
    expect((await eski('GET', '/pazar/ilanlar?q=hicaz', e1)).body).toEqual([]);
    expect((await eski('GET', '/pazar/ilanlar-oneri', c2)).body.some((x: any) => x.miktarKg)).toBe(
      false,
    );
    const d = (await eski('GET', `/pazar/ilanlar/${id}`, e1)).body;
    expect(d.baslik).toBe('Hicaz narı (1 kg fiyatı)');
    expect(d.aciklama).toContain('Yazan fiyat 1 kilo içindir. Satılan miktar: 500 kg.');
    const i = await eski('POST', `/pazar/ilanlar/${id}/ilgi`, e1, { metin: 'selam' });
    expect(i.status).toBe(400);
    expect(i.body.message).toContain('güncelleyin');
    // Yeni uygulamada başlık değişmez.
    expect((await call('GET', `/pazar/ilanlar/${id}`, e1.token)).body.baslik).toBe('Hicaz narı');
    await call('POST', `/pazar/ilanlar/${id}/kaldir`, c1.token);
  });

  it('eski uygulamanın birden çok ürünü anlatan kaydı tek ürüne çevrilmez', async () => {
    const t = await eski('POST', '/pazar/talepler', e1, { ...talep, cropId: 'kavun-karpuz' });
    expect(t.status).toBe(201);
    const l = (await call('GET', '/pazar/talepler', c1.token)).body.bolge;
    expect(l.find((x: any) => x.id === t.body.id).urun).toBe('Kavun ve karpuz');
    const y = await eski('POST', '/pazar/talepler', e1, { ...talep, cropId: 'bugday-yazlik' });
    expect(
      (await call('GET', '/pazar/talepler', c1.token)).body.bolge.find(
        (x: any) => x.id === y.body.id,
      ).urun,
    ).toBe('Buğday');
    // Yeni uygulamanın seçim listesinde grup adı çıkmaz.
    const ad = (await call('GET', '/pazar/urunler', e1.token)).body.map((u: any) => u.ad);
    expect(ad).not.toContain('Kavun ve karpuz');
  });

  it('eski uygulamanın yeniden denemesi (kimliksiz) ikinci kayıt açmaz; farklı kayıt açılır', async () => {
    const b = { ...talep, miktarKg: 111 };
    const [t1, t2] = [
      await eski('POST', '/pazar/talepler', e1, b),
      await eski('POST', '/pazar/talepler', e1, b),
    ];
    expect(t2.body.id).toBe(t1.body.id);
    // 0.2.0 null gelince "yayında" ekranını açmıyordu; sayı yine verilmez.
    expect([t1.body.bildirilen, t2.body.bildirilen]).toEqual(['bildirimi açık', 'bildirimi açık']);
    const t3 = await eski('POST', '/pazar/talepler', e1, { ...b, miktarKg: 112 });
    expect(t3.body.id).not.toBe(t1.body.id);
    const s = (await eski('POST', `/pazar/talepler/${t1.body.id}/ilgi`, c1)).body.sohbetId;
    const yaz = (metin: string) => eski('POST', `/pazar/sohbetler/${s}/mesaj`, c1, { metin });
    const m1 = await yaz('evet');
    expect((await yaz('evet')).body.id).toBe(m1.body.id);
    expect((await yaz('hayır')).body.id).not.toBe(m1.body.id);
    expect((await yaz('evet')).body.id).not.toBe(m1.body.id); // araya başka mesaj girdi
  });

  it('kilolu alışverişte miktarsız teklif reddedilir', async () => {
    const t = (await call('POST', '/pazar/talepler', e1.token, talep)).body.id;
    const s = (await call('POST', `/pazar/talepler/${t}/ilgi`, c1.token)).body.sohbetId;
    const r = await call('POST', `/pazar/sohbetler/${s}/mesaj`, c1.token, {
      metin: '20 olur',
      teklifFiyat: 20,
    });
    expect(r.status).toBe(400);
    expect(r.body.message).toContain('kg');
    await call('POST', `/pazar/talepler/${t}/kapat`, e1.token);
  });

  it('sayfalama: üç sıralamada da her ilan bir kez gelir; arada yeni ilan girse de kaymaz', async () => {
    await sql(
      `INSERT INTO pazar_ilanlar(sahip_id, kategori, baslik, aciklama, fiyat_tl, durum_urun, province)
       SELECT $1, 'diger', 'Sayfa ' || n, 'deneme', 100 + n % 7, 'sifir', 'Antalya' FROM generate_series(1, 53) n`,
      [bayi.userId],
    );
    const sirali: Record<string, (a: any, b: any) => boolean> = {
      yeni: (a, b) => a.ilanNo > b.ilanNo,
      ucuz: (a, b) => a.fiyatTl < b.fiyatTl || (a.fiyatTl === b.fiyatTl && a.ilanNo < b.ilanNo),
      pahali: (a, b) => a.fiyatTl > b.fiyatTl || (a.fiyatTl === b.fiyatTl && a.ilanNo > b.ilanNo),
    };
    for (const sira of ['yeni', 'ucuz', 'pahali']) {
      const hepsi: any[] = [];
      let devam = '';
      for (let n = 0; n < 5; n++) {
        const l = (
          await call('GET', `/pazar/ilanlar?q=sayfa&adet=20&sira=${sira}${devam}`, c1.token)
        ).body;
        hepsi.push(...l);
        if (l.length < 20) break;
        devam = `&sonNo=${l.at(-1).ilanNo}&sonFiyat=${l.at(-1).fiyatTl}`;
        if (sira === 'yeni' && n === 0)
          await sql(
            `INSERT INTO pazar_ilanlar(sahip_id, kategori, baslik, aciklama, fiyat_tl, durum_urun, province)
             VALUES ($1, 'diger', 'Sayfa araya', 'deneme', 5, 'sifir', 'Antalya')`,
            [bayi.userId],
          );
      }
      expect(hepsi.length, sira).toBe(sira === 'yeni' ? 53 : 54);
      expect(new Set(hepsi.map((x) => x.id)).size).toBe(hepsi.length);
      expect(
        hepsi.every((x, n) => !n || sirali[sira]!(hepsi[n - 1], x)),
        sira,
      ).toBe(true);
    }
    expect((await call('GET', '/pazar/ilanlar?sira=ucuz&sonNo=5', c1.token)).status).toBe(400);
    expect((await call('GET', '/pazar/ilanlar?adet=101', c1.token)).status).toBe(400);
    await sql(`UPDATE pazar_ilanlar SET aktif = false WHERE baslik LIKE 'Sayfa %'`);
  });

  it('satıştaki miktar anlaştıkça düşer; fazlası ve satılmış ilan kabul edilmez', async () => {
    const id = await mahsulAc(500, { baslik: 'Kalan denemesi' });
    const ac = async (k: Kisi) =>
      (await call('POST', `/pazar/ilanlar/${id}/ilgi`, k.token, { metin: 'selam' })).body
        .sohbetId as string;
    const [s1, s2] = [await ac(e1), await ac(bayi)];
    const kabul = (s: string, mesajId: number) =>
      call('POST', `/pazar/sohbetler/${s}/kabul`, c1.token, { mesajId });
    expect((await kabul(s1, await teklif(s1, e1, 200))).status).toBe(200);
    const kalan = async () => (await call('GET', `/pazar/ilanlar/${id}`, c1.token)).body;
    expect((await kalan()).miktarKg).toBe(300);
    const fazla = await kabul(s2, await teklif(s2, bayi, 400));
    expect(fazla.status).toBe(400);
    expect(fazla.body.message).toContain('300 kg');
    expect((await kabul(s2, await teklif(s2, bayi, 300))).status).toBe(200);
    expect((await kalan()).satildiAt).not.toBeNull();
  });

  it('talepte kalan miktar görünür; iki sohbette eşzamanlı kabul talebi kapatır', async () => {
    const t = (await call('POST', '/pazar/talepler', e1.token, { ...talep, miktarKg: 301 })).body
      .id;
    const s = await Promise.all(
      [c1, c2].map(
        async (k) =>
          (await call('POST', `/pazar/talepler/${t}/ilgi`, k.token)).body.sohbetId as string,
      ),
    );
    const s3 = (await call('POST', `/pazar/talepler/${t}/ilgi`, uzakta.token)).body.sohbetId;
    const kabul = (x: string, mesajId: number) =>
      call('POST', `/pazar/sohbetler/${x}/kabul`, e1.token, { mesajId });
    await kabul(s3, await teklif(s3, uzakta, 101));
    const benim = async () =>
      (await call('GET', '/pazar/talepler', e1.token)).body.benim.find((x: any) => x.id === t);
    expect(await benim()).toMatchObject({ kalanKg: 200, durum: 'acik' });
    const m = [await teklif(s[0]!, c1, 100), await teklif(s[1]!, c2, 100)];
    const r = await Promise.all([kabul(s[0]!, m[0]!), kabul(s[1]!, m[1]!)]);
    expect(r.map((x) => x.status)).toEqual([200, 200]);
    expect(await benim()).toMatchObject({ kalanKg: 0, durum: 'anlasildi' });
  });

  it('yinelenen alım: daha önce anlaşılan çiftçiye bölge dışında da haber gider; engelliye gitmez', async () => {
    jobs.length = 0;
    await call('POST', '/pazar/talepler', e1.token, { ...talep, miktarKg: 302 });
    // Üçünün de tarlası kayıtlı değil; yalnız önceki anlaşma sayesinde bulunurlar.
    expect(new Set(jobs.map((j) => j.userId))).toEqual(
      new Set([c1.userId, c2.userId, uzakta.userId]),
    );
    expect(jobs).toHaveLength(3);
    expect(jobs[0]!.title).toBe('Tanıdığınız esnaf Nar arıyor');
    // Haber giden çiftçi talebi kendi akışında da görür (Hatay'dan Antalya'nın talebi).
    const akis = (await call('GET', '/pazar/talepler', uzakta.token)).body.bolge;
    expect(akis.find((x: any) => x.miktarKg === 302)).toMatchObject({
      tanidik: true,
      komsu: false,
    });
    expect(akis.some((x: any) => x.urun !== 'Nar')).toBe(false);
    const s = (await call('GET', '/pazar/sohbetler', uzakta.token)).body[0].id;
    await call('POST', `/pazar/sohbetler/${s}/engel`, uzakta.token);
    jobs.length = 0;
    await call('POST', '/pazar/talepler', e1.token, { ...talep, miktarKg: 303 });
    expect(jobs.map((j) => j.userId)).not.toContain(uzakta.userId);
    // Başka ürün için haber gitmez.
    jobs.length = 0;
    await call('POST', '/pazar/talepler', e1.token, { ...talep, cropId: 'limon' });
    expect(jobs).toEqual([]);
  });
});

describe('G57: arama alarmı ve ilan sınırı', () => {
  let satan: Kisi;
  let arayan: Kisi;
  let baska: Kisi;
  const ilan = (ek: object = {}, k = satan) =>
    call('POST', '/pazar/ilanlar', k.token, {
      kategori: 'ekipman',
      baslik: 'Üç gövdeli pulluk',
      aciklama: 'Sağlam.',
      fiyatTl: 20000,
      durumUrun: 'ikinci-el',
      ...ek,
    });
  const kaydet = (b: object, k = arayan) => call('POST', '/pazar/aramalar', k.token, b);
  const aramalar = async (k = arayan) => (await call('GET', '/pazar/aramalar', k.token)).body;

  beforeAll(async () => {
    [satan, arayan, baska] = (await Promise.all(
      [31, 32, 33].map((n) => login(`+9053213900${n}`)),
    )) as [Kisi, Kisi, Kisi];
    for (const k of [satan, arayan, baska])
      await call('PUT', '/pazar/profil', k.token, {
        rol: 'ciftci',
        province: 'Konya',
        district: 'Karatay',
        kvkk: true,
      });
  });

  it('kayıt kuralları: kategori ya da kelime ister, aynısı iki kez açılmaz, en çok 10', async () => {
    expect((await kaydet({ il: 'Konya' })).status).toBe(400);
    expect((await kaydet({ kelime: 'a' })).status).toBe(400);
    const a = await kaydet({ kelime: 'PULLUK', kategori: 'ekipman', fiyatMax: 25000 });
    expect(a.body.yeni).toBe(true);
    const b = await kaydet({ kelime: 'pulluk', kategori: 'ekipman', fiyatMax: 25000 });
    expect(b.body).toEqual({ id: a.body.id, yeni: false });
    for (let n = 0; n < 9; n++) expect((await kaydet({ kelime: `deneme ${n}` })).status).toBe(200);
    expect((await kaydet({ kelime: 'onbirinci' })).status).toBe(429);
    for (const x of await aramalar())
      if (x.id !== a.body.id) await call('DELETE', `/pazar/aramalar/${x.id}`, arayan.token);
    expect(await aramalar()).toHaveLength(1);
  });

  it('uygun ilan çıkınca bildirim ve uygulama içi sayı; uymayan, pahalı ve kendi ilanı saymaz', async () => {
    jobs.length = 0;
    await ilan({ fiyatTl: 30000 }); // pahalı
    await ilan({ kategori: 'sulama', baslik: 'Damla boru' });
    await ilan({}, arayan); // kendi ilanı
    expect(jobs).toEqual([]);
    const id = (await ilan()).body.id;
    expect(jobs).toEqual([
      expect.objectContaining({ userId: arayan.userId, title: 'Aradığınız ilan çıktı' }),
    ]);
    expect(jobs[0]!.data).toMatchObject({ ilanId: id, uygulama: 'pazar' });
    const [a] = await aramalar();
    expect(a.yeni).toBe(1);
    expect((await call('GET', '/pazar/okunmamis', arayan.token)).body.arama).toBe(1);
    const l = (await call('GET', `/pazar/aramalar/${a.id}/ilanlar`, arayan.token)).body;
    expect(l.map((x: any) => [x.id, x.yeniMi])).toEqual([[id, true]]);
    expect((await aramalar())[0].yeni).toBe(0);
    // Başkasının araması görülemez, değiştirilemez, silinemez.
    expect((await call('GET', `/pazar/aramalar/${a.id}/ilanlar`, baska.token)).status).toBe(404);
    expect(
      (await call('PUT', `/pazar/aramalar/${a.id}`, baska.token, { bildirim: false })).status,
    ).toBe(404);
    await call('DELETE', `/pazar/aramalar/${a.id}`, baska.token);
    expect(await aramalar()).toHaveLength(1);
  });

  it('günde en çok 3 bildirim; sınır dolsa da ilan uygulamada görünür; kapatınca bildirim gelmez', async () => {
    jobs.length = 0;
    for (let n = 0; n < 4; n++) await ilan({ baslik: `Pulluk ${n}` });
    expect(jobs).toHaveLength(2); // önceki testte 1 gitmişti
    const [a] = await aramalar();
    expect(a.yeni).toBe(4);
    // İki alarma birden uyan ilan tek bildirimdir.
    await kaydet({ kelime: 'pulluk' }, baska);
    await kaydet({ kategori: 'ekipman' }, baska);
    jobs.length = 0;
    await ilan({ baslik: 'Pulluk son' });
    expect(jobs.map((j) => j.userId)).toEqual([baska.userId]);
    for (const x of await aramalar(baska))
      await call('PUT', `/pazar/aramalar/${x.id}`, baska.token, { bildirim: false });
    jobs.length = 0;
    await ilan({ baslik: 'Pulluk kapalı' });
    expect(jobs).toEqual([]);
    expect((await aramalar(baska)).map((x: any) => x.yeni)).toEqual([2, 2]);
  });

  it('ürün adı başlıkta geçmese de bulunur (liste ve alarm aynı kural)', async () => {
    await kaydet({ kelime: 'domates', il: 'konya' }, baska);
    const r = await ilan({
      kategori: 'mahsul',
      cropId: 'domates',
      miktarKg: 100,
      baslik: 'Sera salkım',
      aciklama: 'Kasalı.',
      fiyatTl: 30,
    });
    const a = (await aramalar(baska)).find((x: any) => x.kelime === 'domates');
    expect(a.yeni).toBe(1);
    const l = (await call('GET', '/pazar/ilanlar?q=domates&il=Konya', baska.token)).body;
    expect(l.map((x: any) => x.id)).toEqual([r.body.id]);
  });

  it('satılmış ilan sayıya girmez; engellenen satıcının ilanı alarm çalmaz', async () => {
    const s = (await call('GET', '/pazar/ilanlarim', satan.token)).body.find(
      (x: any) => x.baslik === 'Sera salkım',
    );
    await call('POST', `/pazar/ilanlar/${s.id}/satildi`, satan.token);
    expect((await aramalar(baska)).find((x: any) => x.kelime === 'domates').yeni).toBe(0);
    await sql('INSERT INTO pazar_engeller(engelleyen, engellenen) VALUES ($1,$2)', [
      baska.userId,
      satan.userId,
    ]);
    expect((await aramalar(baska)).every((x: any) => x.yeni === 0)).toBe(true);
  });

  it('satılmış ilan aktif ilan sınırını doldurmaz', async () => {
    const k = await login('+905321390034');
    await call('PUT', '/pazar/profil', k.token, { rol: 'ciftci', province: 'Van', kvkk: true });
    const ids: string[] = [];
    for (let n = 0; n < 10; n++) ids.push((await ilan({ baslik: `Tırmık ${n}` }, k)).body.id);
    expect((await ilan({ baslik: 'Tırmık fazla' }, k)).status).toBe(400);
    await call('POST', `/pazar/ilanlar/${ids[0]}/satildi`, k.token);
    expect((await ilan({ baslik: 'Tırmık fazla' }, k)).status).toBe(201);
  });
});
