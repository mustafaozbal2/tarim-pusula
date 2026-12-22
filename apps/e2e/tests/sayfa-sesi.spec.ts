import { expect, test } from '@playwright/test';

/** Sayfa sesli tanıtımı: hoparlör düğmesi Nuvia'yı uçurur, cümle balonda görünür; yeniden dokunmak durdurur. */
test('Sayfa sesi: Nuvia uçarak gelir, sayfayı tek cümleyle anlatır', async ({ page }) => {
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
  await page.goto('/gazete');
  const dugme = page.getByTestId('sayfa-sesi');
  await expect(dugme).toBeVisible();
  await dugme.click();
  await expect(page.getByTestId('ucan-nuvia')).toBeVisible();
  // Söyledikleri robotun üstündeki baloncukta, robotla birlikte gezer.
  const balon = page.getByTestId('nuvia-balon');
  await expect(balon).toContainText('haftalık gazete');
  for (let i = 0; i < 8; i++) {
    await page.screenshot({ path: test.info().outputPath(`ucan-nuvia-${i}.png`) });
    await page.waitForTimeout(250);
  }
  await expect(dugme).toHaveAttribute('aria-label', 'Anlatımı durdur');
});
