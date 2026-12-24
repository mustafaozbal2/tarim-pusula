import { expect, test, type Browser, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Videolu sunum için ekran kaydı (yalnız VIDEO_DIR verilince çalışır; verify'a girmez).
 * Her sahne ayrı bir kayıt dosyası üretir: <VIDEO_DIR>/<sahne>.webm. Kurgu ve seslendirme dışarıda (ffmpeg).
 */
const DIR = process.env['VIDEO_DIR'];
test.skip(!DIR, 'VIDEO_DIR yok');

interface User {
  api: string;
  token: string;
}

const bekle = (page: Page, ms: number) => page.waitForTimeout(ms);

async function sahne(
  browser: Browser,
  ad: string,
  u: User,
  govde: (page: Page) => Promise<void>,
  gen = 412,
) {
  mkdirSync(DIR!, { recursive: true });
  const ctx = await browser.newContext({
    viewport: { width: gen, height: 860 },
    deviceScaleFactor: 2,
    locale: 'tr-TR',
    recordVideo: { dir: join(DIR!, '_ham'), size: { width: gen, height: 860 } },
  });
  await ctx.addInitScript(
    ([api, token]) => {
      localStorage.setItem('config.apiUrl', api!);
      localStorage.setItem('session.token', token!);
    },
    [u.api, u.token],
  );
  const page = await ctx.newPage();
  await govde(page);
  const v = page.video();
  await ctx.close();
  await v!.saveAs(join(DIR!, `${ad}.webm`));
}

test('sunum kaydı', async ({ browser, request }) => {
  test.setTimeout(600_000);
  const u = (await (await request.get('/__e2e/user')).json()) as User;
  const auth = { authorization: `Bearer ${u.token}` };
  await request.post(`${u.api}/fields`, {
    headers: auth,
    data: {
      name: 'Fıstıklık',
      lat: 37.066,
      lon: 37.383,
      cropId: 'antep-fistigi',
      areaDecare: 24,
    },
  });
  await request.get('/__e2e/announce?approve=1&n=9');
  await request.get('/__e2e/market-collect');

  // 1) Gazete: ileri üç sayfa, geri üç sayfa.
  await sahne(browser, 'gazete', u, async (page) => {
    await page.goto('/gazete');
    await expect(page.getByTestId('gazete')).toBeVisible();
    await bekle(page, 3500);
    const sonraki = page.getByTestId('gazete-sonraki');
    for (let i = 0; i < 3 && (await sonraki.isEnabled()); i++) {
      await sonraki.click();
      await bekle(page, 3200);
    }
    const onceki = page.getByRole('button', { name: 'Önceki sayfa' });
    for (let i = 0; i < 3 && (await onceki.isEnabled()); i++) {
      await onceki.click();
      await bekle(page, 2600);
    }
  });

  // 2) Pazar.
  await sahne(browser, 'pazar', u, async (page) => {
    await page.goto('/pazar');
    await expect(page.getByTestId('pazar-fiyat')).toBeVisible();
    await bekle(page, 4000);
    await page.mouse.wheel(0, 500);
    await bekle(page, 3500);
  });

  // 3) İlçe Tarım Müdürlüğüm.
  await sahne(browser, 'ilce', u, async (page) => {
    await page.goto('/ilce-mudurlugu');
    await bekle(page, 4500);
    await page.mouse.wheel(0, 500);
    await bekle(page, 3500);
  });

  // 4) Arazi Kiralama: ilan açma akışı.
  await sahne(browser, 'kiralama', u, async (page) => {
    await page.goto('/arazi-kirala');
    await bekle(page, 2500);
    await page.getByTestId('kira-sekme-ver').click();
    await bekle(page, 1500);
    await page.getByTestId('kira-yeni').click();
    await bekle(page, 2000);
    await page.getByTestId('kira-ad').pressSequentially('Hasan Bey', { delay: 90 });
    await page.getByTestId('kira-telefon').pressSequentially('0533 222 33 44', { delay: 70 });
    await page.getByTestId('kira-fiyat').pressSequentially('48000', { delay: 90 });
    await bekle(page, 1500);
    await page.getByTestId('kural-kabul').click();
    await expect(page.getByText('Kullanım kurallarını kabul ettin.')).toBeVisible();
    await page.getByTestId('kira-kaydet').click();
    await expect(page.getByTestId('kira-ilanim')).toBeVisible();
    await bekle(page, 3500);
  });

  // 5) Arazime Bakan.
  await sahne(browser, 'bakan', u, async (page) => {
    await page.goto('/arazime-bakan');
    await bekle(page, 2500);
    await page.getByTestId('bakan-sekme-bakarim').click();
    await bekle(page, 1500);
    await page.getByTestId('bakan-olustur').click();
    await bekle(page, 1500);
    await page.getByTestId('bakan-ad').pressSequentially('Ahmet Usta', { delay: 90 });
    await page.getByTestId('bakan-telefon').pressSequentially('0532 111 22 33', { delay: 70 });
    await page.getByTestId('bakan-form-is-surme').click();
    await page.getByText('Fıstıklık', { exact: true }).click();
    await bekle(page, 1500);
    await page.getByTestId('kural-kabul').click();
    await expect(page.getByText('Kullanım kurallarını kabul ettin.')).toBeVisible();
    await page.getByTestId('bakan-kaydet').click();
    await expect(page.getByTestId('bakan-kartim')).toBeVisible();
    await bekle(page, 3500);
  });

  // 6) Ana sayfa: haber şeridi.
  await sahne(browser, 'anasayfa', u, async (page) => {
    await page.goto('/');
    await bekle(page, 5000);
    await page.mouse.wheel(0, 600);
    await bekle(page, 3000);
  });

  writeFileSync(join(DIR!, 'tamam.txt'), new Date().toISOString());
});
