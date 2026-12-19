import { expect, test, type Page } from '@playwright/test';

/** Pusula Gazete: menüden ayrı sayfa; künye, sayı numarası, sayfa çevirme. Ana sayfa şeridi değişmez. */
async function login(page: Page) {
  const u = (await (await page.request.get('/__e2e/user')).json()) as {
    api: string;
    token: string;
  };
  await page.addInitScript(
    ([api, token]) => {
      localStorage.setItem('config.apiUrl', api!);
      localStorage.setItem('session.token', token!);
    },
    [u.api, u.token],
  );
  return u;
}

test('Pusula Gazete: künye, baskı, sayfa çevirme', async ({ page }) => {
  const u = await login(page);
  await page.request.post(`${u.api}/fields`, {
    headers: { authorization: `Bearer ${u.token}` },
    data: { name: 'Fıstıklık', lat: 37.066, lon: 37.383, cropId: 'antep-fistigi' },
  });
  await page.request.get('/__e2e/announce?approve=1&n=7');
  await page.setViewportSize({ width: 412, height: 900 });
  await page.goto('/gazete');
  await expect(page.getByTestId('gazete')).toBeVisible();
  await expect(page.getByText('TARIM PUSULA GAZETESİ').first()).toBeVisible();
  await expect(page.getByText(/Sayı \d+/).first()).toBeVisible();
  await expect(page.getByText(/okuyucusuna özel ön sayfa/).first()).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('gazete-1.png') });
  const sonraki = page.getByTestId('gazete-sonraki');
  if (await sonraki.isEnabled()) {
    await sonraki.click();
    await expect(page.getByText(/^2 \/ \d+$/)).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('gazete-2.png') });
  }
});
