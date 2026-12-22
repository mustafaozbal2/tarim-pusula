import { expect, test, type Browser, type Page } from '@playwright/test';

/** G55: Pusula Pazar ana akışı gerçek API ile: kayıt, talep, teklif, anlaşma, puan; ürün satışı; şikâyet; zayıf ağ. */

interface Kisi {
  phone: string;
  sifre: string;
  token: string;
}
async function kisi(page: Page, b: Record<string, unknown>): Promise<Kisi> {
  const r = await page.request.get(`/__e2e/kisi?b=${encodeURIComponent(JSON.stringify(b))}`);
  expect(r.ok(), await r.text()).toBe(true);
  return (await r.json()) as Kisi;
}
/** Kendi oturumuyla ayrı telefon. */
async function telefon(browser: Browser, k: Kisi): Promise<Page> {
  const c = await browser.newContext();
  await c.addInitScript((t) => localStorage.setItem('pazar.token', t), k.token);
  return c.newPage();
}
const dugme = (p: Page, ad: string | RegExp) => p.getByRole('button', { name: ad, exact: true });
async function listeden(p: Page, etiket: string, yaz: string, sec: string) {
  await p.getByRole('button', { name: new RegExp(`^${etiket}:`) }).click();
  await p.getByRole('textbox', { name: `${etiket} ara` }).fill(yaz);
  await p.getByRole('button', { name: sec, exact: true }).click();
}

test('esnaf kaydolur, onaylanınca talep açar; çiftçi teklif verir, anlaşırlar ve puanlaşırlar', async ({
  page,
  browser,
}) => {
  const tel = '05339990001';
  await page.goto('/');
  await dugme(page, 'Yeni hesap').click();
  await page.getByRole('textbox', { name: 'Telefon' }).fill(tel);
  await page.getByRole('textbox', { name: /Yeni şifre/ }).fill('Manav2026');
  await dugme(page, 'SMS kodu gönder').click();
  const kod = page.getByRole('textbox', { name: 'SMS kodu' });
  await expect(kod).toBeVisible();
  const { code } = (await (
    await page.request.get(`/__e2e/otp?phone=${encodeURIComponent('+90' + tel.slice(1))}`)
  ).json()) as { code: string };
  await kod.fill(code);
  // Onay kutusu işaretlenmeden hesap açılmaz.
  await dugme(page, 'Hesabı oluştur').click();
  await expect(page.getByRole('alert')).toContainText('aydınlatma');
  await page.getByRole('checkbox').click();
  await dugme(page, 'Hesabı oluştur').click();

  // Profil: Türkçe harf kullanmadan aransa da il listeden seçilir.
  await page.getByRole('radio', { name: 'Esnafım' }).click();
  await page.getByRole('textbox', { name: /İşletme adı/ }).fill('Göller Manav');
  await page.getByRole('textbox', { name: /Vergi kimlik/ }).fill('5554443332');
  await listeden(page, 'İl', 'isparta', 'Isparta');
  await listeden(page, 'İlçe', 'egir', 'Eğirdir');
  await page.getByRole('checkbox').click();
  await dugme(page, 'Kaydet').click();
  await expect(page.getByText('onay bekliyor')).toBeVisible();
  await expect(dugme(page, 'Ürün iste')).toBeDisabled();

  await page.request.get(`/__e2e/onayla?phone=${encodeURIComponent('+90' + tel.slice(1))}`);
  await page.reload();
  await dugme(page, 'Ürün iste').click();
  await listeden(page, 'Ürün', 'elm', 'Elma');
  await expect(page.getByTestId('hal-fiyati')).toContainText('30-42 TL');
  await page.getByRole('textbox', { name: 'Miktar' }).fill('200');
  // Yalnız nokta tuşu olan klavye: 28.5 yirmi sekiz buçuktur, 285 değil.
  await page.getByRole('textbox', { name: 'Kilo fiyatı' }).fill('28.5');
  await expect(page.getByText('200 kg × 28,5 TL = 5.700 TL')).toBeVisible();
  await dugme(page, 'Talebi yayınla').click();
  await expect(page.getByText('Talebiniz yayında')).toBeVisible();
  await dugme(page, 'Taleplerime dön').click();
  await expect(page.getByText('200 kg Elma')).toBeVisible();

  // Isparta çiftçisi kendi ilinin talebini görür (I/İ hatası) ve teklif verir.
  const ciftci = await telefon(
    browser,
    await kisi(page, {
      rol: 'ciftci',
      il: 'Isparta',
      ad: 'Eğirdir Bahçesi',
      urun: 'elma-kiraz-armut',
    }),
  );
  await ciftci.goto('/');
  await expect(ciftci.getByText('200 kg Elma')).toBeVisible();
  await expect(ciftci.getByText('Sizin ürününüz')).toBeVisible();
  await dugme(ciftci, 'Teklif ver').click();
  await ciftci.getByRole('textbox', { name: 'Kilo fiyatı' }).fill('30');
  await ciftci.getByRole('textbox', { name: 'Miktar' }).fill('200');
  await dugme(ciftci, 'Gönder').click();
  await expect(ciftci.getByText('30 TL/kg, 200 kg', { exact: true })).toBeVisible();

  // Esnaf sohbeti açar; sonraki mesaj sayfa yenilenmeden düşer.
  await page.reload();
  await dugme(page, '1 çiftçi yazdı').click();
  await page.getByRole('button', { name: /Eğirdir Bahçesi/ }).click();
  await expect(page.getByText('30 TL/kg, 200 kg', { exact: true })).toBeVisible();
  await ciftci.getByRole('textbox', { name: 'Mesaj' }).fill('Yarın getirebilirim.');
  await dugme(ciftci, 'Gönder').click();
  await expect(page.getByText('Yarın getirebilirim.')).toBeVisible({ timeout: 8_000 });

  await dugme(page, 'Teklifi kabul et: 30 TL/kg, 200 kg').click();
  await dugme(page, 'Kabul et').click();
  await expect(page.getByText('Toplam 6.000 TL')).toBeVisible();
  await dugme(page, '5 puan ver').click();
  await expect(page.getByText('Verdiğiniz puan:')).toBeVisible();
  await expect(ciftci.getByText('Toplam 6.000 TL')).toBeVisible({ timeout: 8_000 });
  await ciftci.goto('/profil');
  await expect(ciftci.getByText('Puan (1)')).toBeVisible();
});

test('çiftçi ürününü satışa koyar, düzeltir; esnaf bulur ve yazar; satılınca yeni mesaj kapanır', async ({
  page,
  browser,
}) => {
  const c = await telefon(
    browser,
    await kisi(page, {
      rol: 'ciftci',
      il: 'İzmir',
      ilce: 'Bergama',
      ad: 'Bakırçay',
      urun: 'domates',
    }),
  );
  await c.goto('/');
  await dugme(c, 'Ürünümü sat').click();
  await c.getByRole('textbox', { name: 'Miktar' }).fill('750');
  await c.getByRole('textbox', { name: 'Kilo fiyatı' }).fill('31,5');
  await dugme(c, 'İlanı yayınla').click();
  await expect(c.getByRole('alert')).toContainText('açıklama');
  await c.getByRole('textbox', { name: 'Açıklama' }).fill('Salkım, kasalı.');
  await dugme(c, 'İlanı yayınla').click();
  await expect(c.getByText('İlanınız yayında.')).toBeVisible();
  await expect(c.getByText('31,5 TL/kg')).toBeVisible();
  const ilanYolu = new URL(c.url()).pathname;
  await dugme(c, 'Düzelt').click();
  await c.getByRole('textbox', { name: 'Başlık' }).fill('Bergama salkım domates');
  await dugme(c, 'Kaydet').click();
  await expect(c.getByText('Bergama salkım domates')).toBeVisible();

  const [e, e2] = await Promise.all(
    ['Manav Bir', 'Manav İki'].map(async (ad) =>
      telefon(browser, await kisi(page, { rol: 'esnaf', il: 'İzmir', ilce: 'Bergama', ad })),
    ),
  );
  await e!.goto('/ilanlar');
  // Türkçe harfsiz arama.
  await e!.getByRole('textbox', { name: 'İlan ara' }).fill('SALKIM');
  await e!.keyboard.press('Enter');
  await e!.getByRole('button', { name: /^Bergama salkım domates/ }).click();
  await dugme(e!, 'Favoriye ekle').click();
  await expect(dugme(e!, 'Favoride')).toBeVisible();
  await dugme(e!, 'Mesaj yaz').click();
  await dugme(e!, 'Gönder').click();
  await expect(e!.getByText('Merhaba, ilan hâlâ geçerli mi?')).toBeVisible();

  await e2!.goto(ilanYolu);
  await expect(dugme(e2!, 'Mesaj yaz')).toBeVisible();
  await c.goto(ilanYolu);
  await dugme(c, 'Satıldı olarak işaretle').click();
  await dugme(c, 'Evet, satıldı').click();
  await expect(c.getByText('Bu ilan satıldı.')).toBeVisible();
  // Sayfası açık kalan ikinci esnaf artık yazamaz; sayfa da satıldı durumuna gelir.
  await dugme(e2!, 'Mesaj yaz').click();
  await dugme(e2!, 'Gönder').click();
  await expect(e2!.getByText('Bu ilan satıldı.')).toBeVisible();
  await expect(dugme(e2!, 'Mesaj yaz')).toHaveCount(0);
  await c.goto('/ilanlarim');
  await expect(dugme(c, 'Biten (1)')).toBeVisible();
});

test('zayıf internet: yanıtı kaybolan gönderim tek kayıt olur; talep şikâyet edilir', async ({
  page,
  browser,
}) => {
  const e = await kisi(page, { rol: 'esnaf', il: 'Muğla', ilce: 'Fethiye', ad: 'Fethiye Market' });
  const p = await telefon(browser, e);
  // İlk istek sunucuya ulaşır ama yanıtı telefona dönmez.
  let kopan = 0;
  await p.route(/\/pazar\/(talepler|sohbetler\/[^/]+\/mesaj)$/, async (rota) => {
    if (rota.request().method() !== 'POST' || kopan >= 1) return rota.continue();
    kopan++;
    await rota.fetch();
    await rota.abort('connectionreset');
  });
  await p.goto('/talep-ac');
  await listeden(p, 'Ürün', 'domat', 'Domates');
  await p.getByRole('textbox', { name: 'Miktar' }).fill('90');
  await dugme(p, 'Talebi yayınla').click();
  await expect(p.getByText('Talebiniz yayında')).toBeVisible();
  expect(kopan).toBe(1);
  await p.goto('/');
  await expect(p.getByText('90 kg Domates')).toHaveCount(1);

  const c = await telefon(
    browser,
    await kisi(page, { rol: 'ciftci', il: 'Muğla', ilce: 'Fethiye', ad: 'Ova', urun: 'domates' }),
  );
  await c.goto('/');
  await dugme(c, 'Şikâyet et').click();
  await dugme(c, 'Yanıltıcı bilgi').click();
  await dugme(c, 'Şikâyeti gönder').click();
  await expect(c.getByText('Şikâyetiniz alındı')).toBeVisible();

  await dugme(c, 'Teklif ver').click();
  await dugme(c, 'Tekliften vazgeç').click();
  let mesaj = 0;
  await c.route(/\/mesaj$/, async (rota) => {
    if (rota.request().method() !== 'POST' || mesaj++ > 0) return rota.continue();
    await rota.fetch();
    await rota.abort('connectionreset');
  });
  await c.getByRole('textbox', { name: 'Mesaj' }).fill('Tek mesaj');
  await dugme(c, 'Gönder').click();
  await expect(c.getByRole('textbox', { name: 'Mesaj' })).toHaveValue('');
  expect(mesaj).toBe(2);
  await expect(c.getByText('Tek mesaj')).toHaveCount(1);

  // Engelleme: yazma kutusu kapanır, geri alınabilir.
  await dugme(c, 'Bu kişiyi engelle').click();
  await dugme(c, 'Engelle').click();
  await expect(c.getByText('Bu kişiyi engellediniz.')).toBeVisible();
  await expect(c.getByRole('textbox', { name: 'Mesaj' })).toHaveCount(0);
  await dugme(c, 'Engeli kaldır').click();
  await expect(c.getByRole('textbox', { name: 'Mesaj' })).toBeVisible();
});

test('esnaf biten talebini yeniden ister; uzun ilan listesi sayfa sayfa gelir', async ({
  page,
  browser,
}) => {
  const API = `http://127.0.0.1:${process.env['PAZAR_API_PORT'] ?? 3121}`;
  const esnaf = await kisi(page, { rol: 'esnaf', il: 'Rize', ad: 'Rize Manav' });
  const e = await telefon(browser, esnaf);
  await e.goto('/talep-ac');
  await listeden(e, 'Ürün', 'kivi', 'Kivi');
  await e.getByRole('textbox', { name: 'Miktar' }).fill('62,5');
  await e.getByRole('textbox', { name: 'Kilo fiyatı' }).fill('41,5');
  await dugme(e, 'Talebi yayınla').click();
  await dugme(e, 'Taleplerime dön').click();
  await dugme(e, 'Talebi kapat').click();
  await dugme(e, 'Kapat').click();
  await dugme(e, 'Aynısını yeniden iste').click();
  await expect(e.getByRole('button', { name: 'Ürün: Kivi' })).toBeVisible();
  await expect(e.getByRole('textbox', { name: 'Miktar' })).toHaveValue('62,5');
  await expect(e.getByRole('textbox', { name: 'Kilo fiyatı' })).toHaveValue('41,5');
  await dugme(e, 'Talebi yayınla').click();
  await dugme(e, 'Taleplerime dön').click();
  await expect(e.getByText('62,5 kg Kivi')).toHaveCount(2);

  const bayi = await kisi(page, { rol: 'bayi', il: 'Rize', ad: 'Rize Makine' });
  for (let n = 1; n <= 30; n++)
    expect(
      (
        await page.request.post(`${API}/pazar/ilanlar`, {
          headers: { authorization: `Bearer ${bayi.token}` },
          data: {
            kategori: 'diger',
            baslik: `Çay makası ${n}`,
            aciklama: 'Yeni',
            fiyatTl: 1000 - n,
            durumUrun: 'sifir',
          },
        })
      ).status(),
    ).toBe(201);
  await e.goto('/ilanlar');
  await e.getByRole('textbox', { name: 'İlan ara' }).fill('cay makasi');
  await e.keyboard.press('Enter');
  const kart = e.getByTestId('ilan-karti');
  await expect(e.getByText(/^24\+ ilan/)).toBeVisible();
  await expect(kart).toHaveCount(24);
  await dugme(e, 'Daha fazla göster').click();
  await expect(kart).toHaveCount(30);
  await expect(dugme(e, 'Daha fazla göster')).toHaveCount(0);
  // Sıralama bütün ilanlar üzerinde yapılır, yalnız ekrandakiler üzerinde değil.
  await dugme(e, 'Ucuzdan pahalıya').click();
  await expect(kart.first()).toContainText('970 TL');
  await expect(kart).toHaveCount(24);
});
