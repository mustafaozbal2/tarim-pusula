import { expect, test, type Page } from '@playwright/test';

/** Arazi Kiralama (G44): sahibi araziden ilan açar; kiracı yakındakini görür, süzer, arar. */
interface User {
  api: string;
  token: string;
}

async function login(page: Page): Promise<User> {
  const u = (await (await page.request.get('/__e2e/user')).json()) as User;
  await page.addInitScript(
    ([api, token]) => {
      localStorage.setItem('config.apiUrl', api!);
      localStorage.setItem('session.token', token!);
    },
    [u.api, u.token],
  );
  return u;
}

test('Arazi Kiralama: araziden ilan, yakındaki liste, süzgeç, ara', async ({ page, browser }) => {
  // 1) Arazi sahibi: 24 dekarlık arazisini kiraya verir (dekar araziden gelir).
  const ctx = await browser.newContext();
  const sahip = await ctx.newPage();
  const u2 = await login(sahip);
  await sahip.request.post(`${u2.api}/fields`, {
    headers: { authorization: `Bearer ${u2.token}` },
    data: { name: 'Ova tarla', lat: 38.92, lon: 27.84, areaDecare: 24 },
  });
  await sahip.goto('/arazi-kirala');
  await sahip.getByTestId('kira-sekme-ver').click();
  await sahip.getByTestId('kira-yeni').click();
  await expect(sahip.getByTestId('kira-dekar')).toHaveValue('24');
  await sahip.getByTestId('kira-kaydet').click();
  await expect(sahip.getByTestId('kira-hata')).toContainText('Adını yaz');
  await sahip.getByTestId('kira-ad').fill('Hasan Bey');
  await sahip.getByTestId('kira-telefon').fill('0533 222 33 44');
  await sahip.getByTestId('kira-fiyat').fill('48000');
  // Kurallar kabul edilmeden ilan yayınlanmaz.
  await sahip.getByTestId('kira-kaydet').click();
  await expect(sahip.getByTestId('kira-hata')).toContainText('kullanım kurallarını kabul et');
  await sahip.getByTestId('kural-kabul').click();
  await expect(sahip.getByText('Kullanım kurallarını kabul ettin.')).toBeVisible();
  await expect(sahip.getByTestId('kira-hata')).toHaveCount(0);
  if (process.env['E2E_EKRAN'])
    await sahip.screenshot({ path: `${process.env['E2E_EKRAN']}/kural.png` });
  await sahip.getByTestId('kira-kaydet').click();
  await expect(sahip.getByTestId('kira-ilanim')).toContainText('dekarı 2.000 TL');
  await ctx.close();

  // 2) Kiracı: kendi arazisinin yerinden başlayarak görür.
  const u = await login(page);
  await page.addInitScript(() => {
    const asil = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      if (this.href.startsWith('tel:')) {
        (window as unknown as { aranan?: string }).aranan = this.href;
        return;
      }
      asil.call(this);
    };
  });
  await page.request.post(`${u.api}/fields`, {
    headers: { authorization: `Bearer ${u.token}` },
    data: { name: 'Evin yanı', lat: 38.95, lon: 27.85 },
  });
  await page.goto('/arazi-kirala');
  await expect(page.getByTestId('kira-kart')).toHaveCount(1);
  await expect(page.getByTestId('kira-kart')).toContainText('24 dekar');
  await expect(page.getByTestId('kira-kart')).toContainText('km');
  await page.getByTestId('kira-tur-ortak').click();
  await expect(page.getByTestId('kira-bos')).toBeVisible();
  await page.getByText('Hepsi', { exact: true }).click();
  await page.getByTestId('kira-kart').getByText('Ayrıntı', { exact: false }).click();
  await page.getByTestId('kira-ara').click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { aranan?: string }).aranan))
    .toBe('tel:+905332223344');
  await expect(page.getByTestId('guvenli-alisveris')).toBeVisible();

  // 3) Engelle: ilan kaybolur; Ayarlar > Engellediğim kişiler'den kaldırınca geri gelir.
  await page.getByTestId('engel-ac').click();
  if (process.env['E2E_EKRAN'])
    await page
      .getByTestId('kira-kart')
      .screenshot({ path: `${process.env['E2E_EKRAN']}/engel.png` });
  await page.getByTestId('engel-onay').click();
  await expect(page.getByTestId('kira-kart')).toHaveCount(0);
  await expect(page.getByTestId('kira-bos')).toBeVisible();
  await page.goto('/ayarlar');
  await page.getByTestId('ayar-engellenenler').click();
  await expect(page.getByTestId('engel-kart')).toContainText('Hasan Bey');
  if (process.env['E2E_EKRAN'])
    await page.screenshot({ path: `${process.env['E2E_EKRAN']}/engellenenler.png` });
  await page.getByTestId('engel-kaldir').click();
  await expect(page.getByText('Kimseyi engellemedin.')).toBeVisible();
  await page.goto('/arazi-kirala');
  await expect(page.getByTestId('kira-kart')).toHaveCount(1);
});
