import { expect, test, type Page } from '@playwright/test';
import { base32Decode, hotp, totpStep } from '../../api/src/auth/totp';

/** G58: esnaf onayı, panelin yayınlanacak statik derlemesiyle: başvuru, iki adımlı yönetici girişi, onay, talep açma. */
const PANEL = `http://127.0.0.1:${process.env['PAZAR_PANEL_PORT'] ?? 8122}`;
const API = `http://127.0.0.1:${process.env['PAZAR_API_PORT'] ?? 3121}`;
const YONETICI = '+905339990099';

async function smsKodu(page: Page, telefon: string) {
  const r = await page.request.get(`/__e2e/otp?phone=${encodeURIComponent(telefon)}`);
  return ((await r.json()) as { code: string }).code;
}

test('esnaf başvurur, yönetici panelde iki adımla girip onaylar, esnaf talep açar', async ({
  page,
  browser,
}) => {
  const ad = 'Panel Onay Manavı';
  const b = encodeURIComponent(
    JSON.stringify({ rol: 'esnaf', il: 'Karabük', ilce: 'Safranbolu', ad, onayli: false }),
  );
  const esnaf = (await (await page.request.get(`/__e2e/kisi?b=${b}`)).json()) as { token: string };
  await page.addInitScript((t) => localStorage.setItem('pazar.token', t), esnaf.token);
  await page.goto('/');
  await expect(page.getByText('onay bekliyor')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ürün iste', exact: true })).toBeDisabled();

  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const panel = await ctx.newPage();
  // Oturum yokken adres doğrudan yazılsa da liste açılmaz.
  await panel.goto(`${PANEL}/pazar/`);
  await panel.getByTestId('giris-tel').fill(YONETICI);
  await panel.getByTestId('giris-kod-iste').click();
  await expect(panel.getByTestId('giris-sms')).toBeVisible();
  await panel.getByTestId('giris-sms').fill(await smsKodu(page, YONETICI));
  await panel.getByTestId('giris-sms-gonder').click();
  const anahtar = (await panel.getByTestId('giris-anahtar').innerText()).trim();

  // Yalnız SMS adımı geçmiş yönetici jetonu başvuruları göremez, onay veremez.
  const jeton = await panel.evaluate(() => sessionStorage.getItem('panel.token'));
  const yarim = await page.request.get(`${API}/pazar/yonetim/basvurular`, {
    headers: { authorization: `Bearer ${jeton}` },
  });
  expect(yarim.status()).toBe(403);

  await panel.getByTestId('giris-totp').fill(hotp(base32Decode(anahtar), totpStep(new Date())));
  await panel.getByTestId('giris-totp-gonder').click();
  await panel
    .getByRole('navigation', { name: 'Menü' })
    .getByRole('link', { name: /Pazar/ })
    .click();
  const satir = panel.getByRole('row').filter({ hasText: ad });
  await expect(satir).toContainText('Onay bekliyor');
  await satir.getByTestId('pazar-onayla').click();
  await expect(satir).toContainText('Onaylı');
  // Sayfa yenilenince statik barındırıcıda da aynı ekran açılır.
  await panel.reload();
  await expect(satir).toContainText('Onaylı');
  await ctx.close();

  await page.reload();
  await page.getByRole('button', { name: 'Ürün iste', exact: true }).click();
  await page.getByRole('button', { name: /^Ürün:/ }).click();
  await page.getByRole('textbox', { name: 'Ürün ara' }).fill('elm');
  await page.getByRole('button', { name: 'Elma', exact: true }).click();
  await page.getByRole('textbox', { name: 'Miktar' }).fill('150');
  await page.getByRole('button', { name: 'Talebi yayınla', exact: true }).click();
  await expect(page.getByText('Talebiniz yayında')).toBeVisible();
});
