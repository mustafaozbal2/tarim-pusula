import { expect, test, type Browser, type Page } from '@playwright/test';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Videolu sunum v2 (yalnız VIDEO_DIR verilince çalışır; verify'a girmez): sahne başına keskin (2x) ekran kaydı,
 * dokunma halkası ve yumuşak kaydırma ile. Kurgu, seslendirme ve geçişler dışarıda (ffmpeg).
 */
const DIR = process.env['VIDEO_DIR'];
test.skip(!DIR, 'VIDEO_DIR yok');

interface User {
  api: string;
  token: string;
}
const W = 412;
const H = 860;
const bekle = (page: Page, ms: number) => page.waitForTimeout(ms);

/** Her dokunuşta parmak izi gibi yumuşak bir halka çizer (videoda neye dokunulduğu görünür). */
const HALKA = `
  window.addEventListener('pointerdown', (e) => {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;z-index:99999;pointer-events:none;border-radius:50%;width:46px;height:46px;margin:-23px 0 0 -23px;background:rgba(255,255,255,.55);border:3px solid rgba(23,163,94,.95);box-shadow:0 0 18px rgba(23,163,94,.7);transition:transform .55s ease-out,opacity .55s ease-out;left:'+e.clientX+'px;top:'+e.clientY+'px';
    document.body.appendChild(d);
    requestAnimationFrame(() => { d.style.transform = 'scale(1.9)'; d.style.opacity = '0'; });
    setTimeout(() => d.remove(), 700);
  }, true);
`;

async function sahne(browser: Browser, ad: string, u: User, govde: (page: Page) => Promise<void>) {
  const sec = process.env['SAHNELER']?.split(',');
  if (sec && !sec.includes(ad)) return;
  const dir = join(DIR!, ad);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({
    viewport: { width: W, height: H },
    deviceScaleFactor: 2,
    locale: 'tr-TR',
  });
  await ctx.addInitScript(
    ([api, token]) => {
      localStorage.setItem('config.apiUrl', api!);
      localStorage.setItem('session.token', token!);
    },
    [u.api, u.token],
  );
  await ctx.addInitScript(HALKA);
  const page = await ctx.newPage();
  // Playwright'ın kendi videosu çözünürlüğü düşürüyor: kareleri kendimiz (2x, jpeg) topluyoruz.
  const cdp = await ctx.newCDPSession(page);
  const kareler: { t: number; ad: string }[] = [];
  cdp.on('Page.screencastFrame', (f) => {
    const ad2 = `${String(kareler.length).padStart(5, '0')}.jpg`;
    writeFileSync(join(dir, ad2), Buffer.from(f.data, 'base64'));
    kareler.push({ t: f.metadata.timestamp ?? Date.now() / 1000, ad: ad2 });
    void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => undefined);
  });
  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 92,
    maxWidth: W * 2,
    maxHeight: H * 2,
    everyNthFrame: 1,
  });
  await govde(page);
  await page.waitForTimeout(400);
  await cdp.send('Page.stopScreencast').catch(() => undefined);
  const satirlar = kareler.map((k, i) => {
    const sonraki = kareler[i + 1]?.t ?? k.t + 0.5;
    return `file '${k.ad}'\nduration ${Math.max(0.01, sonraki - k.t).toFixed(4)}`;
  });
  // concat demuxer son dosyayı süresiz sayar: son kareyi bir kez daha yaz.
  if (kareler.length) satirlar.push(`file '${kareler[kareler.length - 1]!.ad}'`);
  writeFileSync(join(dir, 'liste.txt'), satirlar.join('\n'));
  await ctx.close();
}

/** Parmakla yumuşak kaydırma: küçük adımlarla tekerlek. */
async function kaydir(page: Page, toplam: number, sure: number) {
  const adim = 24;
  for (let i = 0; i < adim; i++) {
    await page.mouse.wheel(0, toplam / adim);
    await page.waitForTimeout(sure / adim);
  }
}

test('sunum kaydı v2', async ({ browser, request }) => {
  test.setTimeout(900_000);
  const u = (await (await request.get('/__e2e/user')).json()) as User;
  const auth = { authorization: `Bearer ${u.token}` };
  await request.post(`${u.api}/fields`, {
    headers: auth,
    data: {
      name: 'Burç Köyü Antep fıstığı',
      lat: 37.09,
      lon: 37.36,
      cropId: 'antep-fistigi',
      areaDecare: 40,
    },
  });
  await request.post(`${u.api}/fields`, {
    headers: auth,
    data: { name: 'Yayla zeytinliği', lat: 37.05, lon: 37.41, cropId: 'zeytin', areaDecare: 25 },
  });
  await request.get('/__e2e/announce?approve=1&set=sunum');
  await request.get('/__e2e/market-collect');

  // 1) Gazete: ön sayfa, sayfa çevirme (ileri üç, geri bir), paylaş düğmesi.
  await sahne(browser, 'v2_gazete', u, async (page) => {
    await page.goto('/gazete');
    await expect(page.getByTestId('gazete')).toBeVisible();
    await bekle(page, 4200);
    const sonraki = page.getByTestId('gazete-sonraki');
    for (let i = 0; i < 3 && (await sonraki.isEnabled()); i++) {
      await sonraki.click();
      await bekle(page, i === 0 ? 4500 : 3800);
    }
    const onceki = page.getByRole('button', { name: 'Önceki sayfa' });
    if (await onceki.isEnabled()) {
      await onceki.click();
      await bekle(page, 3800);
    }
    await page.getByTestId('gazete-paylas').scrollIntoViewIfNeeded();
    await bekle(page, 1500);
  });

  // 2) Nuvia sesli sayfa tanıtımı: hava ve pazar sayfasında hoparlör düğmesi.
  await sahne(browser, 'v2_nuvia', u, async (page) => {
    await page.goto('/hava');
    await expect(page.getByTestId('sayfa-sesi')).toBeVisible();
    await bekle(page, 2200);
    await page.getByTestId('sayfa-sesi').click();
    await bekle(page, 11000);
    await page.getByTestId('sayfa-sesi').click(); // durdur
    await bekle(page, 2500);
  });

  // 3) Çevrimdışı mod.
  await sahne(browser, 'v2_cevrimdisi', u, async (page) => {
    await page.goto('/hava');
    await bekle(page, 4500);
    await page.route(`${u.api}/**`, (r) => r.abort());
    await page.reload();
    await expect(page.getByTestId('cevrimdisi-seridi')).toBeVisible({ timeout: 30_000 });
    await bekle(page, 4500);
    await page.unroute(`${u.api}/**`);
    await expect(page.getByTestId('cevrimdisi-seridi')).toBeHidden({ timeout: 40_000 });
    await bekle(page, 2500);
  });

  // 4) Pazar: kaynaklı fiyat.
  await sahne(browser, 'v2_pazar', u, async (page) => {
    await page.goto('/pazar');
    await expect(page.getByTestId('pazar-fiyat')).toBeVisible();
    await bekle(page, 3500);
    await kaydir(page, 520, 2600);
    await bekle(page, 2500);
  });

  // 5) Ana sayfa: haber şeridi ve don kartı.
  await sahne(browser, 'v2_anasayfa', u, async (page) => {
    await page.goto('/');
    await bekle(page, 5500);
    await kaydir(page, 420, 2400);
    await bekle(page, 2500);
  });

  // 6) Nuvia sohbeti: haftalık hava.
  await sahne(browser, 'v2_sohbet', u, async (page) => {
    await page.goto('/yapay-zeka');
    await bekle(page, 2500);
    const kutu = page.getByPlaceholder(/Bir şey sor/);
    await kutu.click();
    await kutu.pressSequentially('Bu hafta hava nasıl olacak?', { delay: 70 });
    await bekle(page, 700);
    await page.getByRole('button', { name: 'Gönder' }).click();
    await bekle(page, 8000);
  });

  writeFileSync(join(DIR!, 'tamam2.txt'), new Date().toISOString());
});
