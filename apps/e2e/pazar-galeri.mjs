/* global process, fetch, console, URL, localStorage, document, getComputedStyle -- Node ve tarayıcı betiği */
// Pusula Pazar ekran görüntüleri. Kullanım (önce `pnpm exec tsx pazar-server.ts` açık olmalı):
//   node pazar-galeri.mjs <çıktı klasörü> [web portu] [api portu]
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const [cikti = 'galeri', web = '8121', apiPort = '3121'] = process.argv.slice(2);
const W = `http://127.0.0.1:${web}`;
const A = `http://127.0.0.1:${apiPort}`;
mkdirSync(cikti, { recursive: true });
const kisi = (b) =>
  fetch(`${W}/__e2e/kisi?b=${encodeURIComponent(JSON.stringify(b))}`).then((r) => r.json());
const api = async (k, yol, body, method = 'POST') => {
  const r = await fetch(A + yol, {
    method,
    headers: {
      'content-type': 'application/json',
      'x-pazar-surum': '0.3.0',
      authorization: `Bearer ${k.token}`,
    },
    body: body && JSON.stringify(body),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) console.warn(yol, r.status, JSON.stringify(j));
  return j;
};
const gun = (n) => new Date(Date.now() + 3 * 3.6e6 + n * 864e5).toISOString().slice(0, 10);

const ciftci = await kisi({
  rol: 'ciftci',
  il: 'İzmir',
  ilce: 'Bergama',
  ad: 'Yılmaz Çiftliği',
  urun: 'domates',
});
const komsu = await kisi({
  rol: 'ciftci',
  il: 'İzmir',
  ilce: 'Dikili',
  ad: 'Ege Bahçesi',
  urun: 'zeytin',
});
const esnaf = await kisi({ rol: 'esnaf', il: 'İzmir', ilce: 'Bergama', ad: 'Yıldız Manav' });
const bayi = await kisi({ rol: 'bayi', il: 'İzmir', ilce: 'Bergama', ad: 'Ege Tarım Makine' });
const yalniz = await kisi({
  rol: 'ciftci',
  il: 'Van',
  ilce: 'Erciş',
  ad: 'Van Bostanı',
  urun: 'domates',
});

const t = await api(esnaf, '/pazar/talepler', {
  cropId: 'domates',
  miktarKg: 250,
  sonTarih: gun(3),
  fiyatTlKg: 30,
  aciklama: 'Salkım domates, dükkâna teslim.',
});
await api(esnaf, '/pazar/talepler', { cropId: 'biber', miktarKg: 80, sonTarih: gun(7) });
const ilan = (k, b) =>
  api(k, '/pazar/ilanlar', {
    durumUrun: 'ikinci-el',
    aciklama: 'Bakımlı, kapalı garajda duruyor. Yerinde görülebilir.',
    ...b,
  });
const ilanlar = [
  await ilan(bayi, {
    kategori: 'traktor',
    baslik: '2015 model 75 beygir traktör',
    fiyatTl: 950000,
    telefon: '05329998877',
  }),
  await ilan(bayi, {
    kategori: 'sulama',
    baslik: 'Damla sulama borusu, 400 metre',
    fiyatTl: 3200,
    durumUrun: 'sifir',
  }),
  await ilan(komsu, { kategori: 'ekipman', baslik: 'Zeytin silkeleme makinesi', fiyatTl: 42000 }),
  await ilan(komsu, {
    kategori: 'tohum-fide',
    baslik: 'Gemlik zeytin fidanı, 2 yaş',
    fiyatTl: 180,
    durumUrun: 'sifir',
  }),
  await ilan(komsu, {
    kategori: 'mahsul',
    cropId: 'zeytin',
    miktarKg: 1200,
    baslik: 'Salamuralık zeytin',
    fiyatTl: 85,
    durumUrun: 'sifir',
    aciklama: 'Edremit çeşidi, elle toplandı.',
  }),
  await ilan(komsu, {
    kategori: 'mahsul',
    cropId: 'domates',
    miktarKg: 600,
    baslik: 'Sera domatesi',
    fiyatTl: 32,
    durumUrun: 'sifir',
    aciklama: 'Salkım, kasalı.',
  }),
];
const resim = (n) =>
  readFileSync(new URL(`../mobile/assets/images/${n}`, import.meta.url)).toString('base64');
for (const [i, ad] of [
  [0, 'kart_3.jpg'],
  [2, 'kart_5.jpg'],
  [5, 'urun_1.jpg'],
])
  if (ilanlar[i]?.id)
    await api(
      { token: i === 0 ? bayi.token : komsu.token },
      `/pazar/ilanlar/${ilanlar[i].id}/fotolar/0`,
      { mime: 'image/jpeg', veri: resim(ad) },
      'PUT',
    );
await api(ciftci, `/pazar/ilanlar/${ilanlar[2]?.id}/favori`);
const s = await api(ciftci, `/pazar/talepler/${t.id}/ilgi`, {
  metin: 'Merhaba, domatesim hazır. Bergama merkeze getirebilirim.',
});
await api(esnaf, `/pazar/sohbetler/${s.sohbetId}/mesaj`, { metin: 'Güzel. Kasalı mı?' });
await api(ciftci, `/pazar/sohbetler/${s.sohbetId}/mesaj`, {
  metin: 'Evet, 20 kiloluk kasalarda.',
  teklifFiyat: 32,
  teklifMiktar: 250,
});
await api(esnaf, `/pazar/sohbetler/${s.sohbetId}/mesaj`, {
  metin: '30 olursa hemen alırım.',
  teklifFiyat: 30,
  teklifMiktar: 250,
});

const b = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'msedge' });
const hatalar = [];
async function gez(k, sayfalar) {
  const c = await b.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1.5,
    locale: 'tr-TR',
    timezoneId: 'Europe/Istanbul',
  });
  if (k) await c.addInitScript((x) => localStorage.setItem('pazar.token', x), k.token);
  // YAZI=large: "Büyük" yazı ayarıyla çek.
  if (process.env.YAZI)
    await c.addInitScript((x) => localStorage.setItem('pazar.yazi', x), process.env.YAZI);
  const p = await c.newPage();
  p.on('pageerror', (e) => hatalar.push(e.message));
  p.on('console', (m) => m.type() === 'error' && hatalar.push(m.text().slice(0, 300)));
  for (const [ad, yol, tam] of sayfalar) {
    await p.goto(W + yol);
    await p.waitForTimeout(800);
    await p.getByLabel('Yükleniyor').first().waitFor({ state: 'detached', timeout: 20_000 });
    await p.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {}); // sohbet uzun yoklar
    if (tam) {
      const boy = await p.evaluate(() =>
        Math.max(
          844,
          ...[...document.querySelectorAll('*')]
            .filter(
              (e) =>
                getComputedStyle(e).overflowY === 'auto' ||
                getComputedStyle(e).overflowY === 'scroll',
            )
            .map((e) => e.scrollHeight + 844 - e.clientHeight),
        ),
      );
      await p.setViewportSize({ width: 390, height: Math.min(boy, 2600) });
      await p.waitForTimeout(300);
    }
    await p.screenshot({ path: join(cikti, `${ad}.png`) });
    await p.setViewportSize({ width: 390, height: 844 });
  }
  await c.close();
}
await Promise.all([
  gez(null, [['01-giris', '/giris']]),
  gez(ciftci, [
    ['02-pazar-ciftci', '/', true],
    ['03-ilanlar', '/ilanlar', true],
    ['04-ilan', `/ilan/${ilanlar[0]?.id}`, true],
    ['05-sohbet', `/sohbet/${s.sohbetId}`],
    ['06-mesajlar', '/mesajlar'],
    ['07-hesabim', '/profil', true],
    ['08-ilan-ver', '/ilan-ver?kategori=mahsul', true],
    ['09-favoriler', '/favoriler'],
  ]),
  gez(esnaf, [
    ['10-pazar-esnaf', '/', true],
    ['11-talep-ac', '/talep-ac'],
    ['12-profil-duzenle', '/profil-olustur', true],
  ]),
  gez(komsu, [
    ['13-kendi-ilanim', `/ilan/${ilanlar[2]?.id}`, true],
    ['15-ilanlarim', '/ilanlarim'],
  ]),
  gez(yalniz, [['14-pazar-bos', '/', true]]),
]);
await b.close();
console.log('tarayıcı hataları:', [...new Set(hatalar)]);
