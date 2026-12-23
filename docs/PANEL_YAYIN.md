# Yönetim panelini yayınlama (apps/panel)

Amaç: esnaf/bayi başvurusunu onaylamak ve şikâyet incelemek. Canlıda bu işi yapan ekran yok: `site/admin.html` salt okunurdur ve Pazar bölümü içermez.

## Seçim: ücretsiz statik site

- Panelin bütün sayfaları tarayıcıda çalışır; sunucu gerekmez. `PANEL_STATIK=1` ile `next build` düz dosya üretir (`apps/panel/out`).
- Render belgelerine göre (23.12.2026'da bakıldı: render.com/docs/free, render.com/docs/static-sites) statik site ücretsizdir; yalnız aylık trafik ve derleme dakikası kotasından yer. Uyumaz.
- Ücretsiz web servisi (`next start`) da olur ama önerilmez: çalışma alanının ayda 750 saatlik ortak kotasını API ile paylaşır, 15 dakika boş kalınca uyur.

## 1. Önce güvenlik (panelden bağımsız, acil)

Durum (23.12.2026): 2. madde canlıda yapıldı; `ADMIN_PHONES` ve `SECRET_ENC_KEY` tanımlı değil. Neden: `/demo/info` demo yönetici numarasını ve sabit kodu herkese açık veriyordu; kod ikinci adımda da geçtiği için bunu bilen herkes yönetici oluyordu. Render'da API servisinin Environment bölümünde:

1. `ADMIN_PHONES`: yöneticinin gerçek telefonu (`+90...`). Önce bu girilmeli; yoksa yönetici kalmaz.
2. `DEMO_STAFF_KAPALI=1`: demo yönetici ve uzman girişleri kapanır, eski oturumları düşer. Demo çiftçi çalışmaya devam eder.
3. `SECRET_ENC_KEY` tanımlı mı bak. Tanımlı değilse doğrulayıcı anahtarları koddaki sabit anahtarla şifrelenir. Sonradan eklemek eski kayıtları (cihaz sırrı, ikinci adım) okunmaz yapar; önce yönetici doğrulayıcısı ve cihazlar için yeniden kurulum planlanmalı.
4. API yeniden kurulunca `/demo/info` içindeki `staff` listesi boş olmalı.

Panele ilk girişte Kullanıcılar sayfasında tanınmayan yönetici, Pusula Pazar sayfasında tanınmayan onaylı esnaf var mı diye bakılmalı.

## 2. Paneli kurma

Render > New > Static Site, aynı GitHub deposu:

| Ayar | Değer |
|---|---|
| Branch | `dev` |
| Root Directory | boş (depo kökü) |
| Build Command | `pnpm install --frozen-lockfile && pnpm --filter @tarim/panel build` |
| Publish Directory | `apps/panel/out` |
| Auto-Deploy | Off |
| `PANEL_STATIK` | `1` |
| `NEXT_PUBLIC_API_URL` | `https://tarim-pusula-api.onrender.com` |

`NEXT_PUBLIC_DEMO` tanımlanmaz. `NEXT_PUBLIC_API_URL` derleme anında dosyaya gömülür; değişirse yeniden derlenir. Gizli değer hiçbir panel değişkenine yazılmaz.

Headers bölümüne (`/*` için): `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`. Statik çıktıda bunları Next veremez.

API'de değişiklik gerekmez: canlı sunucu bütün kökenlere izin veriyor (`access-control-allow-origin: *`). İleride `main.ts` ile açılırsa panelin adresi `CORS_ORIGINS` listesine eklenmeli.

Sonraki güncellemeler için servis kimliği `scripts/canli-guncelle.ps1` içindeki listeye `Panel` adıyla eklenir.

## 3. İkinci adım doğrulaması

Koruma API'dedir, panelin nerede durduğundan etkilenmez: yönetici uçları hem `admin` rolü hem doğrulayıcı kodu (TOTP) ister. İlk girişte SMS kodundan sonra anahtar gösterilir, doğrulayıcı uygulamaya eklenir. İlk giriş kurulumdan hemen sonra yapılmalı. SMS'in gelmesi için SMS geçidi telefonu açık olmalı.

## 4. Yayın sonrası denetim

1. Panel adresi `/giris/` sayfasına düşer; `/pazar/` adresi oturumsuz açılmaz.
2. SMS kodu ve doğrulayıcı koduyla girilir, Pusula Pazar sayfasında bekleyen başvurular görünür.
3. Yanıtta yukarıdaki başlıklar var.

Geri alma: Render'da panel servisi askıya alınır. Veritabanı ve API etkilenmez.

Yerel deneme: `cd apps/e2e && npx playwright test -c playwright.pazar.config.ts panel-onay`
