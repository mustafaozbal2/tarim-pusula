/* global console, localStorage, process */
/**
 * Ekran galerisi (tasarım denetimi): e2e sunucusuna karşı bütün çiftçi ekranlarını çeker.
 * Önce sunucu: `pnpm exec tsx server.ts`. Kullanım: node galeri.mjs <klasör> [yol,yol] [genişlik]x[yükseklik]
 * Mağaza görüntüsü (1080x1920): OLCEK=2.5 node galeri.mjs ../../play/ekran ana,hava,yakit 432x768
 */
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [, , out, sec, boyut = '390x1500'] = process.argv;
const [width, height] = boyut.split('x').map(Number);
const WEB = `http://127.0.0.1:${process.env.E2E_WEB_PORT ?? 8111}`;
const YOLLAR =
  '/ hava takvim sulama pazar tarlalarim arazi-islemleri ikiz-tarim ne-eksem bildirimler ayarlar yapay-zeka soru-sor sorularim ndvi tasarruf verim-haritasi uretim-plani cihazlar cihaz-ekle iot-sulama hatirlaticilar veri-cuzdani kc-listesi toprak-turleri haftalik-ozet riskler maliyet-defteri resmi-kaynaklar entegrasyonlar gorsel-kaynaklari ilce-mudurlugu arazi-kirala arazime-bakan yakit bayi gazete tarla-ekle tarla-ekle/koy tarla-ekle/harita arazi-duzenle'.split(
    ' ',
  );
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'msedge' });
const ctx = await b.newContext({
  viewport: { width, height },
  deviceScaleFactor: Number(process.env.OLCEK ?? 1.5),
  locale: 'tr-TR',
  permissions: ['geolocation'],
  geolocation: { latitude: 37.0662, longitude: 37.3833 },
});
const q = ctx.request;
const u = await (await q.get(`${WEB}/__e2e/${process.env.CIHAZLI ? 'irrigation' : 'user'}`)).json();
const h = { authorization: `Bearer ${u.token}` };
for (const f of [
  {
    name: 'Burç Köyü Fıstık Bahçesi',
    district: 'Şehitkamil',
    village: 'Burç',
    lat: 37.0662,
    lon: 37.3833,
    cropId: 'antep-fistigi',
    areaDecare: 40,
  },
  {
    name: 'Yayla Zeytinliği',
    district: 'Nizip',
    lat: 37.0,
    lon: 37.8,
    cropId: 'zeytin',
    areaDecare: 25,
  },
  {
    name: 'Dere Kenarı',
    district: 'Oğuzeli',
    lat: 36.9,
    lon: 37.5,
    cropId: 'domates',
    areaDecare: 8,
  },
])
  await q.post(`${u.api}/fields`, { headers: h, data: { province: 'Gaziantep', ...f } });
for (const p of ['calendar-seed?approve=1', 'announce?set=sunum', 'market-collect'])
  await q.get(`${WEB}/__e2e/${p}`).catch(() => undefined);
await ctx.addInitScript(
  ([api, token]) => {
    localStorage.setItem('config.apiUrl', api);
    localStorage.setItem('session.token', token);
  },
  [u.api, u.token],
);
const yollar = sec && sec !== '-' ? sec.split(',').map((y) => (y === 'ana' ? '/' : y)) : YOLLAR;
const cek = async (yol) => {
  const p = await ctx.newPage();
  const hatalar = [];
  p.on('pageerror', (e) => hatalar.push(e.message));
  p.on('console', (m) => m.type() === 'error' && hatalar.push(m.text().slice(0, 200)));
  await p.goto(`${WEB}/${yol === '/' ? '' : yol}`);
  await p.waitForTimeout(3200);
  await p.screenshot({ path: `${out}/${yol === '/' ? 'ana' : yol.replaceAll('/', '_')}.png` });
  if (hatalar.length) console.log(yol, [...new Set(hatalar)].slice(0, 3));
  await p.close();
};
for (let i = 0; i < yollar.length; i += 4) await Promise.all(yollar.slice(i, i + 4).map(cek));
await b.close();
