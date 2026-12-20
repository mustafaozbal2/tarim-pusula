import { expect, test } from '@playwright/test';

/** İnternet gidince üstte "Çevrimdışı moddasınız" şeridi çıkar; bağlantı gelince kalkar. */
test('Çevrimdışı şeridi: ağ kopunca görünür, gelince kalkar', async ({ page, context }) => {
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
  await page.goto('/hava');
  await expect(page.getByTestId('cevrimdisi-seridi')).toHaveCount(0);
  await page.route(`${u.api}/**`, (r) => r.abort());
  await page.goto('/takvim');
  await expect(page.getByTestId('cevrimdisi-seridi')).toBeVisible();
  await expect(page.getByTestId('cevrimdisi-seridi')).toContainText('Çevrimdışı moddasınız');
  await page.unroute(`${u.api}/**`);
  await expect(page.getByTestId('cevrimdisi-seridi')).toBeHidden({ timeout: 40_000 });
  void context;
});
