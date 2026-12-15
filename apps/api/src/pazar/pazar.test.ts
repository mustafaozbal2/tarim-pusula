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
import { Places } from '../places';
import { siralaTalepler, teklifKabulEdilebilir } from './kurallar';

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
