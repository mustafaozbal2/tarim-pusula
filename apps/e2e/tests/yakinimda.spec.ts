import { expect, test, type Page } from '@playwright/test';

/** Mazot ve benzin ile İlaç ve gübre: telefonun yerine göre en uygun istasyon, kart bildirimi, en yakın bayi. */
interface User {
  api: string;
  token: string;
}
interface Pencere {
  acilan?: string[];
}

async function login(page: Page): Promise<User> {
  const u = (await (await page.request.get('/__e2e/user')).json()) as User;
  await page.addInitScript(
    ([api, token]) => {
      localStorage.setItem('config.apiUrl', api!);
      localStorage.setItem('session.token', token!);
      // Harita ve telefon bağlantıları dışarı açılmaz, kaydedilir.
      const w = window as unknown as Pencere;
      const asil = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
        if (/^tel:|google\.com\/maps/.test(this.href)) (w.acilan ??= []).push(this.href);
        else asil.call(this);
      };
    },
    [u.api, u.token],
  );
  return u;
}
const acilan = (page: Page) =>
  page.evaluate(() => (window as unknown as Pencere).acilan?.at(-1) ?? '');

test.describe('konum açık', () => {
  test.use({
    permissions: ['geolocation'],
    geolocation: { latitude: 37.0662, longitude: 37.3833 },
  });

  test('mazot: en uygun yer, konuma git, kart bildirimi ve süzgeç', async ({ page }) => {
    await login(page);
    await page.goto('/yakit');
    const en = page.getByTestId('yakit-en-uygun');
    await expect(en).toContainText('litresi 91,');
    await expect(page.getByTestId('yakit-ozet')).toContainText('istasyon bulundu');
    await page.waitForTimeout(1200);
    await page.screenshot({ path: 'test-results/yakit-ust.png' });
    await en.getByTestId('yakit-en-git').click();
    expect(await acilan(page)).toContain('google.com/maps/dir/');

    await page.getByTestId('yakit-benzin').click();
    await expect(en).toContainText(/litresi 7[67],/);

    await page.getByTestId('yakit-kartli').click();
    await expect(page.getByTestId('yakit-bos')).toContainText('bildirilen istasyon yok');
    await page.getByTestId('yakit-hepsi').click();
    const satir = page.getByTestId('yakit-istasyon').first();
    await satir.getByRole('button').first().click();
    await satir.getByTestId('yakit-kart-gecti').click();
    await expect(satir.getByTestId('yakit-kart-durum')).toContainText('1 çiftçi "geçti"');
    await page.screenshot({ path: 'test-results/yakit-liste.png' });
    await page.getByTestId('yakit-kartli').click();
    await expect(page.getByText('Çiftçi kart geçiyor', { exact: true }).first()).toBeVisible();
  });

  test('bayi: en yakını, tür seçimi, reçete notu yalnız ilaçta', async ({ page }) => {
    await login(page);
    await page.goto('/bayi');
    const en = page.getByTestId('bayi-en-yakin');
    await expect(en).toBeVisible();
    await expect(page.getByTestId('bayi-recete')).toBeVisible();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: 'test-results/bayi-ust.png' });
    await en.getByTestId('bayi-en-git').click();
    expect(await acilan(page)).toContain('google.com/maps/dir/');
    await page.getByTestId('bayi-tur-gubre').click();
    await expect(page.getByTestId('bayi-harita')).toContainText('gübre bayi');
    await expect(page.getByTestId('bayi-recete')).toHaveCount(0);
  });
});

test('konum izni yok: arazinin çevresine bakar; arazi de yoksa konum ister', async ({ page }) => {
  const u = await login(page);
  await page.goto('/yakit');
  await expect(page.getByText('Yakınındaki petrolleri görmek için konumunu aç.')).toBeVisible();
  await page.request.post(`${u.api}/fields`, {
    headers: { authorization: `Bearer ${u.token}` },
    data: { name: 'Zeytinlik', lat: 37.066, lon: 37.383 },
  });
  await page.goto('/yakit');
  await expect(page.getByTestId('yakin-uyari')).toContainText('Konum izni kapalı');
  await expect(page.getByTestId('yakit-en-uygun')).toBeVisible();
});
