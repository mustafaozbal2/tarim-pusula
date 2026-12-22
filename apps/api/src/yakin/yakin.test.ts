/* eslint-disable @typescript-eslint/no-explicit-any -- testlerde yanıt gövdesi serbest biçimli */
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../app.module';
import { FakeSmsProvider } from '../auth/sms';
import { migrate } from '../db/db';
import { createTestDb } from '../db/testdb';
import { YakitFiyatlari, anahtar, fiyatBul, opetOku, plakaKodu, tabloOku } from './fiyat';
import { YakinYerler, enYakin } from './yerler';

/** Örnekler 22.12.2026'da şirket sayfalarından alınan gerçek satırların kısaltılmışıdır. */
const PO = `<table><thead><tr class="table-primary"><th>Şehir</th><th>V/Max Kurşunsuz 95</th><th>V/Max Diesel</th><th>Gazyağı</th></tr></thead><tbody>
<tr class="price-row district-02701" data-disctrict-name="ARABAN"><td>ARABAN</td>
<td><span class="with-tax">76.90</span><span class="without-tax">64.09</span> TL/LT <sup class="without-tax">+KDV</sup></td>
<td><span class="with-tax">91.20</span><span class="without-tax">76.00</span> TL/LT <sup class="without-tax">+KDV</sup></td>
<td><span class="with-tax">73.74</span></td></tr></tbody></table>`;
const TP = `<table><thead><tr><th>İL&#199;E</th><th class="numeric">KURŞUNSUZ BENZİN (TL/LT)</th><th>GAZ YAĞI (TL/LT)</th><th>MOTORİN (TL/LT)</th></tr></thead>
<tbody><tr><td data-title="İL&#199;E">GAZIANTEP</td><td data-title="KURŞUNSUZ BENZİN (TL/LT)" class="numeric">
76,87                </td><td>-</td><td>91,12</td></tr></tbody></table>`;
const AYTEMIZ = `<table><tr><td>İl<td>Benzin (Aytemiz Optimum Kurş. 95 Oktan) (TL/lt)<td>Motorin (Aytemiz Dizel) (TL/lt)
<tr><td style="padding:14px 7px"><a href="x.html">Gaziantep</a><td>76,80<td>91,10<tr><td>İstanbul / Anadolu<td>74,77<td>88,92<tr><td>İstanbul / Avrupa<td>74,92<td>89,12</table>`;
const OPET = JSON.stringify([
  {
    districtName: 'ŞEHİTKAMİL',
    prices: [
      { productCode: 'A100', amount: 77.02 },
      { productCode: 'A121', amount: 91.2 },
      { productCode: 'A110', amount: 71.22 },
    ],
  },
  {
    districtName: 'MERKEZ',
    prices: [
      { productCode: 'A100', amount: 77.05 },
      { productCode: 'A121', amount: 91.25 },
    ],
  },
]);

const yanit = (body: string, status = 200) => ({
  ok: status < 400,
  status,
  text: async () => body,
});

describe('fiyat okuma', () => {
  it('Petrol Ofisi: KDV dahil fiyat alınır, KDV hariç olan alınmaz', () => {
    expect(tabloOku(PO)).toEqual([{ yer: 'araban', benzin: 76.9, motorin: 91.2 }]);
  });
  it('TP: virgüllü fiyat, tire olan sütun atlanır', () => {
    expect(tabloOku(TP)).toEqual([{ yer: 'gaziantep', benzin: 76.87, motorin: 91.12 }]);
  });
  it('Aytemiz: kapanmamış hücreli il tablosu', () => {
    expect(tabloOku(AYTEMIZ)[0]).toEqual({ yer: 'gaziantep', benzin: 76.8, motorin: 91.1 });
  });
  it('Opet: ürün koduna göre benzin ve motorin', () => {
    expect(opetOku(OPET)[0]).toEqual({ yer: 'sehitkamil', benzin: 77.02, motorin: 91.2 });
  });
  it('bozuk sayfa fiyat üretmez', () => {
    expect(tabloOku('<html>bakım var</html>')).toEqual([]);
    expect(tabloOku('<table><tr><th>Şehir</th></tr></table>')).toEqual([]);
  });
});

describe('ilçe eşleme', () => {
  it('yazım farkları aynı yere çıkar, 81 ilin plaka kodu bulunur', () => {
    expect(anahtar('Kâğıthane')).toBe(anahtar('KAGITHANE'));
    expect(anahtar('Eyüpsultan')).toBe(anahtar('EYUP'));
    expect([plakaKodu('Gaziantep'), plakaKodu('Istanbul'), plakaKodu('Düzce')]).toEqual([
      27, 34, 81,
    ]);
  });
  it('ilçe varsa ilçe, yoksa il satırı', () => {
    const o = opetOku(OPET);
    expect(fiyatBul(o, 'Gaziantep', 'Şehitkamil')).toEqual({
      benzin: 77.02,
      motorin: 91.2,
      duzey: 'ilce',
    });
    expect(fiyatBul(o, 'Gaziantep', 'Nizip')).toMatchObject({ motorin: 91.25, duzey: 'il' });
    expect(fiyatBul([], 'Gaziantep', 'Nizip')).toBeNull();
  });
  it("İstanbul'da yaka fiyatı karışmaz", () => {
    const a = tabloOku(AYTEMIZ);
    expect(fiyatBul(a, 'Istanbul', 'Kadıköy')?.motorin).toBe(88.92);
    expect(fiyatBul(a, 'Istanbul', 'Silivri')?.motorin).toBe(89.12);
  });
});

describe('fiyat belleği', () => {
  let t: number;
  let istek: string[];
  let bozuk: boolean;
  let robots: string;
  const kur = () =>
    new YakitFiyatlari(
      async (url) => {
        istek.push(url);
        if (url.endsWith('/robots.txt')) return yanit(robots);
        if (bozuk) throw new Error('bağlantı koptu');
        return yanit(TP);
      },
      () => new Date(t),
    );
  beforeEach(() => {
    t = Date.parse('2026-12-22T09:00:00Z');
    istek = [];
    bozuk = false;
    robots = 'User-agent: *\nAllow: /';
  });
  const sayfa = () => istek.filter((u) => !u.endsWith('/robots.txt')).length;

  it('3 saat içinde yeniden çekmez; aynı anda gelen istekler tek çekim yapar', async () => {
    const f = kur();
    await Promise.all([f.al('tp', 'Gaziantep'), f.al('tp', 'Gaziantep')]);
    t += 2 * 3_600_000;
    await f.al('tp', 'Gaziantep');
    expect(sayfa()).toBe(1);
    t += 2 * 3_600_000;
    await f.al('tp', 'Gaziantep');
    expect(sayfa()).toBe(2);
  });
  it('kaynak koparsa son fiyat eski saatiyle döner, 24 saatten sonra dönmez', async () => {
    const f = kur();
    const ilk = await f.al('tp', 'Gaziantep');
    bozuk = true;
    t += 5 * 3_600_000;
    expect((await f.al('tp', 'Gaziantep'))?.alindi).toEqual(ilk?.alindi);
    t += 20 * 3_600_000;
    expect(await f.al('tp', 'Gaziantep')).toBeNull();
  });
  it('robots.txt yasaklarsa fiyat sayfası hiç istenmez', async () => {
    robots = 'User-agent: *\nDisallow: /';
    expect(await kur().al('tp', 'Gaziantep')).toBeNull();
    expect(sayfa()).toBe(0);
  });
});

describe('uçlar', () => {
  const db = createTestDb();
  const sms = new FakeSmsProvider();
  const yerler = YakinYerler.load();
  let app: INestApplication;
  let base: string;
  let a: string;
  let b: string;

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
  async function login(phone: string): Promise<string> {
    await call('POST', '/auth/otp/request', undefined, { phone });
    return (await call('POST', '/auth/otp/verify', undefined, { phone, code: sms.lastCode(phone) }))
      .body.token;
  }

  beforeAll(async () => {
    await migrate(db);
    app = await NestFactory.create(
      AppModule.register({
        db,
        sms,
        auth: { otpSecret: 'test' },
        market: {
          fetch: (async (url: string) => {
            if (url.endsWith('/robots.txt')) return yanit('', 404);
            if (url.includes('opet')) return yanit(OPET);
            if (url.includes('tppd')) return yanit(TP);
            if (url.includes('aytemiz')) return yanit(AYTEMIZ);
            return yanit('', 503);
          }) as unknown as typeof fetch,
        },
      }),
      { logger: false },
    );
    await app.listen(0);
    base = await app.getUrl();
    a = await login('+905321510001');
    b = await login('+905321510002');
  }, 120_000);
  afterAll(async () => {
    await app?.close();
  });

  const ANTEP = 'lat=37.0662&lon=37.3833';

  it('veri dosyaları geçerli: Türkiye sınırında, kimlikler tekil', () => {
    for (const l of [yerler.istasyonlar, yerler.bayiler]) {
      expect(l.length).toBeGreaterThan(1000);
      expect(new Set(l.map((x) => x.id)).size).toBe(l.length);
      expect(l.every((x) => x.lat > 35 && x.lat < 43 && x.lon > 25 && x.lon < 46 && x.ad)).toBe(
        true,
      );
      expect(l.every((x) => plakaKodu(x.il) !== null)).toBe(true);
    }
  });
  it('en yakın: yarıçap dışı elenir, sıra uzaklığa göre', () => {
    const l = [
      { lat: 37.5, lon: 37, k: 'uzak' },
      { lat: 37.01, lon: 37, k: 'iki' },
      { lat: 37.001, lon: 37, k: 'bir' },
    ];
    expect(enYakin(l, 37, 37, 20, 5).map((x) => [x.k, x.mesafeKm])).toEqual([
      ['bir', 0.1],
      ['iki', 1.1],
    ]);
  });

  it('girişsiz 401, Türkiye dışı konum 400', async () => {
    expect((await call('GET', `/yakin/akaryakit?${ANTEP}`)).status).toBe(401);
    expect((await call('GET', '/yakin/akaryakit?lat=51.5&lon=-0.1', a)).status).toBe(400);
  });

  it('istasyonlar yakından uzağa, markanın fiyatıyla; ulaşılamayan kaynak fiyatsız kalır', async () => {
    const r = await call('GET', `/yakin/akaryakit?${ANTEP}`, a);
    expect(r.status).toBe(200);
    const l = r.body.istasyonlar as any[];
    expect(l.length).toBeGreaterThan(20);
    expect(l.map((i) => i.mesafeKm)).toEqual([...l.map((i) => i.mesafeKm)].sort((x, y) => x - y));
    expect(l.find((i) => i.marka === 'opet').fiyat.motorin).toBeGreaterThan(91);
    expect(l.filter((i) => i.marka === 'po').every((i) => i.fiyat === null)).toBe(true);
    expect(l.filter((i) => i.marka === null).every((i) => i.fiyat === null)).toBe(true);
    const k = Object.fromEntries(r.body.fiyatKaynaklari.map((x: any) => [x.marka, x.ulasildi]));
    expect(k).toMatchObject({ opet: true, po: false });
    expect(r.body.kunye.kaynak).toContain('OpenStreetMap');
  });

  it('kart bildirimi: kişi başına tek oy, değiştirilir, geri alınır, veri cüzdanında çıkar', async () => {
    const id = (await call('GET', `/yakin/akaryakit?${ANTEP}`, a)).body.istasyonlar[0].id;
    const yol = `/yakin/akaryakit/${id}/kart`;
    await call('PUT', yol, a, { gecti: false });
    expect((await call('PUT', yol, a, { gecti: true })).body).toEqual({
      gecti: 1,
      gecmedi: 0,
      benim: true,
    });
    expect((await call('PUT', yol, b, { gecti: false })).body).toEqual({
      gecti: 1,
      gecmedi: 1,
      benim: false,
    });
    const disa = await call('GET', '/me/export', a);
    expect(disa.body.yakitKartBildirimleri).toMatchObject([{ istasyonId: id, gecti: true }]);
    expect((await call('DELETE', yol, a)).status).toBe(204);
    const son = (await call('GET', `/yakin/akaryakit?${ANTEP}`, a)).body.istasyonlar[0];
    expect(son.kart).toEqual({ gecti: 0, gecmedi: 1, benim: null });
    expect((await call('PUT', '/yakin/akaryakit/yok/kart', a, { gecti: true })).status).toBe(404);
    expect((await call('PUT', yol, a, { gecti: 'evet' })).status).toBe(400);
  });

  it('bayiler: süzgeç başka şey satanı eler, ne sattığı bilinmeyeni bırakır', async () => {
    const r = await call('GET', `/yakin/bayi?${ANTEP}&satis=ilac`, a);
    const l = r.body.bayiler as any[];
    expect(l.length).toBeGreaterThan(5);
    expect(l.every((x) => x.satis.length === 0 || x.satis.includes('ilac'))).toBe(true);
    expect((await call('GET', `/yakin/bayi?${ANTEP}&satis=doz`, a)).status).toBe(400);
  });
});
