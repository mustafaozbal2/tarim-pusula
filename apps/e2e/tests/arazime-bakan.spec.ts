import { expect, test, type Page } from '@playwright/test';

/** Arazime Bakan: menüden açılır; traktörlü çiftçi kart açar; arazi sahibi onu görür, arar, puanlar. */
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

test('Arazime Bakan: Ben Bakarım kartı, Bakan Bul listesi, ara ve puan', async ({
  page,
  browser,
}) => {
  // 1) Traktörlü çiftçi (ayrı oturum): arazisi Burç'ta; kartını uygulamadan açar.
  const ctx = await browser.newContext();
  const usta = await ctx.newPage();
  const u2 = await login(usta);
  await usta.request.post(`${u2.api}/fields`, {
    headers: { authorization: `Bearer ${u2.token}` },
    data: { name: 'Burç bahçem', lat: 37.09, lon: 37.36 },
  });
  await usta.goto('/arazime-bakan');
  await usta.getByTestId('bakan-sekme-bakarim').click();
  await usta.getByTestId('bakan-olustur').click();
  await usta.getByTestId('bakan-kaydet').click();
  await expect(usta.getByTestId('bakan-hata')).toContainText('Adını yaz');
  await usta.getByTestId('bakan-ad').fill('Ahmet Usta');
  await usta.getByTestId('bakan-telefon').fill('0532 111 22 33');
  await usta.getByTestId('bakan-form-is-surme').click();
  await usta.getByText('Burç bahçem', { exact: true }).click();
  await usta.getByTestId('kural-kabul').click();
  await expect(usta.getByText('Kullanım kurallarını kabul ettin.')).toBeVisible();
  await usta.getByTestId('bakan-kaydet').click();
  await expect(usta.getByTestId('bakan-kartim')).toContainText('Ahmet Usta');
  await expect(usta.getByTestId('bakan-kartim')).toContainText('Çift sürme');
  await ctx.close();

  // 2) Arazi sahibi: menüden açar, yakındaki ustayı görür.
  const u = await login(page);
  // Başsız tarayıcıda tel: gezinmesi sayfayı kilitler; telefonda arama ekranı açılır. Testte bağlantı
  // tıklaması yalnız kaydedilir.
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
    data: { name: 'Zeytinlik', lat: 37.066, lon: 37.383 },
  });
  await page.goto('/arazime-bakan');
  await expect(page.getByTestId('bakan-kisi')).toHaveCount(1);
  await expect(page.getByTestId('bakan-kisi')).toContainText('Ahmet Usta');
  await expect(page.getByTestId('bakan-kisi')).toContainText('km');
  await page.getByTestId('bakan-is-hasat').click();
  await expect(page.getByTestId('bakan-bos')).toBeVisible();
  await page.getByText('Hepsi', { exact: true }).click();

  // 3) Ara (iletişim kaydı) ve puan.
  await page.getByTestId('bakan-ara').click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { aranan?: string }).aranan))
    .toBe('tel:+905321112233');
  await page.getByTestId('bakan-puan-ac').click();
  await page.getByTestId('yildiz-4').click();
  await page.getByTestId('bakan-yorum').fill('Zamanında geldi');
  await page.getByTestId('bakan-puan-gonder').click();
  await expect(page.getByTestId('bakan-kisi')).toContainText('kullanım kurallarını kabul et');
  await page.getByTestId('kural-kabul').click();
  await expect(page.getByText('Kullanım kurallarını kabul ettin.')).toBeVisible();
  await page.getByTestId('bakan-puan-gonder').click();
  await expect(page.getByTestId('bakan-kisi')).toContainText('4,0 (1 puan)');
  await expect(page.getByTestId('bakan-kisi')).toContainText('Zamanında geldi');
});
