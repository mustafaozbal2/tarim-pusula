# Devir notları

## G0 (2026-10-20) — tamam
Yapılan: pnpm+Turborepo monorepo (apps: mobile/panel/api/workers; packages: agro-core/schemas/ui/device-sim), kök `pnpm run verify` (lint+typecheck+test+prettier) yeşil, docker-compose (PostGIS+pgvector, Redis, Mosquitto), CI iş akışı, @tarim/ui (token, Button/Card/Chip/Badge/BigChoice), mobil 4 sekmeli iskelet (tr i18n), `expo export --platform web` başarılı.
Yarım / doğrulanamayan: GitHub'da CI çalıştırılmadı (uzak depo yok; iş akışı yerel komutların aynısı). `docker compose up` bu oturumda denenmedi. `expo start --web` yerine `expo export --platform web` ile paketleme doğrulandı. Panel `next build` çalıştırılmadı (typecheck geçiyor). Bileşenler cihazda/tarayıcıda görsel olarak karşılaştırılmadı.
Sonraki görev için: yeni paketlere `lint/typecheck/test` script'i ekle (turbo bunları arar). Mobil testleri yalnız saf TS (RN bileşen testi altyapısı yok). `pnpm approve-builds` ile esbuild izinli (pnpm-workspace.yaml). Veri tohumu `data/kc_fao56_seed.csv` henüz şemaya yüklenmedi (G-sonrası). Ses/fotoğraf düğmeleri şimdilik işlevsiz.

## G1 (2026-10-20) — tamam
Yapılan: apps/api'de SQL migration (users, user_roles, fields, field_access, devices, consents, otp_codes, sessions, audit_log), RLS + `tp_app` rolü + sütun bazlı yetki, zincirli değiştirilemez audit_log (tetikleyici + `write_audit()`), SMS-OTP (sahte sağlayıcı, hız sınırı, deneme sınırı), oturum jetonları, global `AccessGuard` (varsayılan kapalı, `@Public`, `@Roles`), uçlar: /auth, /fields (+access), /devices, /me (profil, rıza, export, silme), /admin (audit, doğrulama, rol). 51 api + 14 schemas testi; kök `pnpm run verify` yeşil.
Yarım / doğrulanamayan: `PgDb` (gerçek Postgres) ve migration'ın PostGIS imajında çalışması denenmedi (testler PGlite ile); gerçek SMS sağlayıcısı yok; mobil tarafta giriş ekranı yok (UI görevi sonrası); KVKK aydınlatma metni/rıza sürüm içeriği taslak değil, yalnız teknik uç var; süresi geçmiş otp/oturum temizliği için zamanlanmış iş henüz yok (workers).
Sonraki görev için: yeni mutasyon tablosu eklerken `audit_row()` tetikleyicisi + RLS politikası + `GRANT` ekle (migration 0002+). Yetkili sorgular `DataService.run/runOne` (403 + denetim) üzerinden geçsin. G2'de `fields.lat/lon` yanına PostGIS geometrisi eklenebilir; `field_access` paylaşım kodu ("Yakınım yapsın") G2 konum akışında kullanılacak. Admin ucuna rol atamak için kullanıcı kimliği gerekir; telefonla arama ucu yok (veri minimizasyonu).

## G2 (2026-10-20) — tamam
Yapılan: agro-core'a `geo.ts` (WGS84 alan, kendini kesme, nokta-çokgen) ve `cropPack.ts` (CSV/Kc tohum ayrıştırma, `waterNeedAdvice`/`frostAdvice` kapıları); schemas'a `fields.ts` (sınır, parsel, konum yolu, clientId, yakın kodu); API migration 0002 (tarla sınırı/parsel/kaynak/clientId, koşullu PostGIS, crops + sürümlü paket + evre, nearby kod/öneri/deneme + SECURITY DEFINER işlevleri), `/places`, `/crops` (+`water-need`), `/nearby`, tarla CRUD güncellemesi (sunucuda alan); `data/yerlesim.csv` (GeoNames, 81 il) ve `data/crops_tr.csv`; mobilde `/giris`, `/tarla-ekle/*` (konum, gps, koy, harita, urun, yakin, yakin-kod), Tarlalarım listesi + onay kartı, çevrimdışı sıra (expo-sqlite / localStorage), MapLibre haritası (web + cihaz); `apps/e2e` Playwright (9 test) ve CI'ya tarayıcı kurulumu. Kök `pnpm run verify` yeşil (27 görev, e2e dahil).
Yarım / doğrulanamayan: cihaz (iOS/Android) haritası ve expo-location/expo-sqlite gerçek cihazda çalıştırılmadı (yalnız tip denetimi + web); `@maplibre/maplibre-react-native` Expo Go'da çalışmaz, geliştirme derlemesi gerekir. PostGIS koşullu SQL'i gerçek PostGIS'te denenmedi; `PgDb` hâlâ gerçek sunucuda denenmedi. Ses düğmeleri ("Sesle söyle") işlevsiz bırakıldı. Web için servis çalışanı yok (açılmamış ekranlar çevrimdışı açılmaz). Tohum Kc ve don eşikleri hâlâ taslak: onay ekranı/akışı yok (uzman paneli G5). `crop_stages` tablosu boş (evre verisi sonraki görevlerde; kapılar hazır). Jeton cihazda düz SQLite'ta, güvenli depo yok. Uydu karosu varsayılanı EOX (lisansı yayında doğrulanmalı).
Sonraki görev için: G3'te `GET /crops/:id/water-need?et0=` ET0'ı sunucu hesabına bağla; don uyarısı için `frostAdvice` ve yalnız onaylı eşikleri kullan. Yeni mutasyon tablosunda `audit_row()` + RLS + GRANT unutma. Mobil ekran sınıfı eklerken `FlowScreen/FlowHeader/ChoiceRow` (src/components/FlowParts.tsx) ve `api`/`queue` (src/session.ts) kullan. e2e: `E2E_SKIP_BUILD=1 pnpm --filter @tarim/e2e test` web paketini yeniden üretmeden çalıştırır; dist'i ekran değişince yeniden üret. Tohum ürün listesini genişletmek için `data/crops_tr.csv` + `kc_fao56_seed.csv` (her tohum satırı bir `seed_key` ile bağlanmalı, aksi halde içe aktarma hata verir).

## G3 (2026-10-20) — tamam
Yapılan: agro-core'a `et0.ts` (FAO-56 Penman-Monteith, Örnek 18 ±0,05 testli), `phenology.ts` (GDD, 6,5 °C/km), `frost.ts` (ensemble oranı, düzeyler, onay kapısı `assessFrost`); API'de `weather/` (Open-Meteo istemcisi: önbellek, stale, ensemble toleransı, ücretli anahtar; `GET /fields/:id/today`; `NotifyService.scanFrost`; `POST /me/push-token`; `POST /admin/jobs/frost-scan`), migration 0003 (`push_tokens`, `notification_log`); `apps/workers`: sessiz saatler, Expo Push, bildirim işleyici, BullMQ/bellek kuyruğu; mobilde gerçek veriyle Bugün ekranı (don kartı, su ihtiyacı, çevrimdışı önbellek, push kaydı) ve Playwright `bugun.spec.ts`; docs/RISKLER.md (Open-Meteo lisansı).
Yarım / doğrulanamayan: BullMQ gerçek Redis'e karşı denenmedi (yalnız arayüz + bellek kuyruğu test edildi); Expo Push gerçek cihaza gönderilmedi (istemci taklit fetch ile testli); `expo-notifications` cihazda çalıştırılmadı (izin/kanal kodu yalnız tip denetimi); Open-Meteo canlı yanıt biçimi curl ile doğrulandı ama istemci canlı ağa karşı test paketinde çalışmıyor (taklit fetch). `crop_stages` boş → canlıda hiçbir üründe don uyarısı çıkmaz (bilinçli; onaylı eşik yok). Parsel yüksekliği sütunu yok (düzeltme yalnız `?elevation=` ile).
Sonraki görev için: don eşiği/evre verisini ve onay akışını G5'te `crop_stages`'e koy (uzman onaylı değilse kart rozetli kalır). Fenoloji (evre tahmini) gelince `pickFrostStage` (apps/api/src/weather/today.ts) en duyarlı evre yerine gerçek evreyi seçsin. `apps/api` artık `@tarim/workers`'a bağlı. Yeni mutasyon tablosunda `audit_row()` + RLS + GRANT unutma. e2e sunucusu hava için `FakeWeatherProvider` kullanır, `/__e2e/approve-frost` ile paket onaylatılabilir. Sulama bildirimleri (G8) `NotificationJob.kind = 'irrigation'` ile aynı kuyruğa girer, sessiz saat otomatik uygulanır.

## G4 (2026-10-20) — tamam
Yapılan: agro-core `targeting.ts` (yer/daire/ürün eşleşme, `explainMatch`) ve `calendar.ts` (taslak etkinlik şablonu → tarla takvimi); schemas `announcements.ts`; API `calendar.ts`, `controllers.g4.ts` (duyuru CRUD/yönetim, `GET /fields/:id/announcements`, takvim ucu), migration 0004, `data/takvim_sablon.csv`; birim + API testleri (başka il görünmez dahil). Kök verify yeşil.
Yarım: mobilde takvim/duyuru ekranı YOK (yalnız API); PostGIS ST_DWithin gerçek sunucuda denenmedi (eşleşme TS'de); şablonlar taslak, onay akışı G5.
Sonraki için: mobil kartta `source`, `publishedAt`, `why` alanlarını göster; taslak olanı rozetle, bildirim üretme.

## G5 (2026-10-20) — tamam
Yapılan: API migration 0005 (`sessions.mfa_at`, `user_mfa`, `crop_stages.entered_by`, onay işlevleri), TOTP (RFC vektörleriyle testli) + `/panel/mfa/*`, `@RequireMfa()`, `/panel/me|review-queue|packs|...` ve evre ekleme/onay (dört göz); schemas `panel.ts` (rol bazlı menü, `canOpen`); Next.js paneli (giriş SMS+TOTP, duyuru yaz/hedef seç, onay kuyruğu, bitki paketleri/evre girişi, denetim); mobil Bugün'e Duyurular kartı; Playwright `panel.spec.ts` (duyuru > onay > mobilde görünür, başka il görünmez, yetkisiz rol). Kök `pnpm run verify` yeşil.
Yarım: TOTP sırrı DB'de düz metin; MFA sıfırlama/yeniden kurulum akışı yok; paket/evre reddetme ve onay geri çekme yok; duyuru düzenleme/silme/sürüm yok; panelde daire (harita) hedefi yok, yalnız il/ilçe + ürün; takvim şablonu onayı panelde yok (yalnız duyuru, paket, evre); mobilde takvim ekranı yok; panel görsel olarak prototiple karşılaştırılmadı (prototipte panel ekranı yok), mobil/e2e tarayıcı yalnız Edge.
Sonraki için: yeni panel sayfası = `PANEL_MENU`'ye ekle + sunucuda `@Roles` + `@RequireMfa()`. G3'teki `pickFrostStage` artık gerçek onaylı evrelerle çalışır (evre girişi panelde). Panel e2e ilk çalıştırmada `next build` yapar (E2E_SKIP_BUILD=1 ile atlanır).

## G6 (2026-10-20) — tamam
Yapılan: agro-core `rag.ts` (cümle sınırlı, sayfa atıflı parçalama; `HashEmbedder`; kosinüs; `rankChunks` ile kaynaksız parçayı eleme + uzman onaylı > kurum > genel sıralama) ve altın küme testi; schemas `library.ts`; API migration 0006 (`library_documents`, `library_chunks`, RLS, koşullu pgvector), `library.ts` (PDF/metin → parça → gömme → arama), `LibraryController`: `GET /library/search?q=`, `GET /library/documents`, `POST /library/documents` (metin ya da PDF base64; kurum rolü + MFA), `POST /library/documents/:id/approve` (uzman/yönetici). 10 API + 12 agro-core testi (altın küme isabet@1, kaynaksız parça, hiyerarşi, PDF).
Yarım / doğrulanamayan: pgvector yolu (`embedding_vec`, `<=>`) hiç çalıştırılmadı; gerçek gömme sağlayıcısı yok (hash gömme anlam benzerliği yapmaz); OCR yok; mobil/panel Kütüphane ekranı ve panelde doküman yükleme formu YOK (yalnız API); çevrimdışı indirme, Yanlışı/Doğrusu, Püf Noktası türleri yok; doküman silme/sürüm güncelleme/reddetme yok; altın küme küçük (8 soru).
Sonraki için (G7): Pusula AI "kütüphane" aracı `searchLibrary(q, query, topK)` (apps/api/src/library.ts) çağırsın; `needsBadge: true` parçalardan öneri/doz üretme, yalnız kaynak kartı göster; atıf için `source` + `page` kullan. Yeni gömme sağlayıcısı = `Embedder` uygula, `EMBEDDER`'ı değiştir, vektör sütunu boyutunu ve eski parçaları gözden geçir.

## G7 (2026-10-20) — tamam
Yapılan: agro-core `pusula.ts` (doz isteği/çıktı kapısı, enjeksiyon, `checkCard`, `isRelevant`); API `pusula/` (LlmProvider: sahte + Claude/tool_use, araçlar hava/takvim/tarla/kütüphane/fiyat/video/devret, `PusulaService` olgu doğrulamalı kart üretimi, `POST /pusula/ask`, `GET /pusula/my`, uzman kuyruğu `GET/POST /pusula/queue*` MFA'lı), migration 0007 (`expert_questions`, görüntü tablosu, RLS, önbellek işlevi); mobil Soru sor ekranı (yaz/ses/foto, kart, sesli oku); `docs/eval/` 205 soru + koşucu + kırmızı takım, `scripts/gen-eval.mjs`; e2e `pusula.spec.ts`. Kök verify yeşil.
Yarım / doğrulanamayan: gerçek Claude API'ye canlı çağrı yapılmadı (taklit fetch); eval skoru sahte sağlayıcıyla (gerçek model skoru bilinmiyor, aşırı uyum riski); fiyat ve video araçları "veri yok" (kaynak yok); panelde uzman kuyruğu sayfası YOK (yalnız API); mobilde uzman cevabı bildirimi yok (`GET /pusula/my` var, ekran yok); cihazda ses girişi yok (yalnız web); fotoğraf teşhisi yok (hep uzmana); alaka eşikleri HashEmbedder'a göre ayarlı; pgvector yolu hâlâ denenmedi; sohbet geçmişi/takip sorusu yok (tek tur).
Sonraki için: panele `PANEL_MENU` + sayfa olarak "Uzman kuyruğu" ekle (`/pusula/queue`, görüntü `/pusula/queue/:id/image`); gerçek gömme sağlayıcısı gelince `PUSULA_MIN_SCORE`/`RELATIVE_CUT`'ı eval ile yeniden ayarla; fiyat kaynağı (G-Pazar) gelince `get_price` aracını doldur (Fact üret). Yeni araç = `tools.ts`'e case + `provider.ts` TOOLS şeması; araç şemasına tarla kimliği KOYMA.

## G8 (2026-10-20) — tamam
Yapılan: `packages/device-sim` (sanal ESP32: imzalı komut, TTL, yinelenme, eski komut, 30 dk sert tavan, kopma/güç kesintisi; `InMemoryBroker`: kimlik + konu ACL + QoS 1 kalıcı oturum + gecikme; `ManualClock`; belirlenimli gecikme ölçümü `bench`); API migration 0008 (`device_secrets`, `device_state`, `irrigation_commands` + RLS/denetim/değiştirilemezlik), `irrigation.ts` (provision, komut, ack/durum işleme, gecikme istatistiği), `controllers.g8.ts` (`POST /devices/:id/provision|commands`, `GET /devices/:id/status`, `GET /commands/:id`, `GET /admin/irrigation/latency`); schemas `irrigation.ts`; mobil `/sulama` ekranı (onay > komut > ack çizelgesi > durdur) + Tarlalarım'da giriş düğmesi; Mosquitto üretim yapılandırması + ACL (`infra/`); `docs/G8_GECIKME.md`; e2e `sulama.spec.ts`. 19 API + 24 sim + 16 mobil yeni test; kök verify yeşil (27 görev, 18 e2e).
Yarım / doğrulanamayan: gerçek MQTT aracısı (Mosquitto/TLS) ile hiç çalıştırılmadı, sunucu tarafı `mqtt` bağdaştırıcısı yok (`Bus` arayüzü hazır); gecikme raporundaki ağ gecikmesi MODEL (gerçek değil); cihaz sırrı DB'de düz metin; sulama bildirimi (`NotificationJob.kind='irrigation'`) bağlanmadı; günlük toplam sulama sınırı yok (G9 kural motoru); toprak nemi simülasyonu ve kalp atışı yok; "Otomatik" sekmesi yalnız not; Pusula önerisi kartı sabit "henüz yok"; cihaz kurulumu/eşleştirme ekranı yok (provision yalnız API); sulama geçmişi listesi ekranı yok (yalnız son sulama); cihazda (iOS/Android) ekran denenmedi, yalnız web.
Sonraki görev için (G9): su bütçesi çıktısını sulama ekranındaki "Pusula önerisi" kartına bağla (yalnız onaylı veriyle); kural motoru komutu `IrrigationService.command` üzerinden vermeli (kendi yetki yolu açma); toplam günlük süre sınırını sunucuda ekle; cihaz sırrını şifrele. Yeni sistem sorgusunu kullanıcı işleminin İÇİNDE açma (PGlite kilitlenir). Test saatini kaydırmak için `AppOptions.now` + sanal cihaza aynı saat verilir (`g8.test.ts`).

## G9 (2026-10-20) — çekirdek tamam, bağlama yarım
Yapılan: agro-core `waterBalance.ts` (TAW, RAW, p düzeltmesi, Ks, günlük Dr dengesi, derine sızma, `decideIrrigation` kural motoru adım adım gerekçeyle, onaysız girdide öneri yok, taslak `SOIL_SEED`) + `waterBalance.test.ts` (~30 test).
Yarım: (1) API ucu YOK: `GET /fields/:id/irrigation-advice` gibi bir uç yazılmadı; Dr durumunun (dünkü eksik su) saklanması için tablo gerekir (migration 0009, `audit_row()`+RLS+GRANT). (2) Mobil sulama ekranındaki "Pusula önerisi" kartı hâlâ "henüz yok". (3) Günlük toplam sulama süresi sınırı sunucuda yok. (4) Cihaz sırrı şifreleme yok. (5) Kök derinliği ve p, ürün paketinde alan olarak yok (crops şemasına onay durumlu sütun eklenmeli); toprak tipi tarlada yok. (6) FAO-56 basılı su dengesi örneğiyle birebir doğrulama yapılmadı.
Sonraki için: `decideIrrigation` çıktısını API'den dön, öneri kartında `steps`'i "Neden?" altında göster; komut yalnız `IrrigationService.command` ile. Onaylı veri olmadığından canlıda öneri çıkmaz (bilinçli).

## G10 (2026-10-20) — tamam
Yapılan: agro-core `market.ts` (kaynak kapısı `sourcedOnly`, P10-P90, trend, net kazanç aralığı; 11 test); API `market/` (`robots.ts`, `parse.ts` İBB hal/TEPGE/borsa ayrıştırıcıları, `collector.ts` robots + Crawl-Delay + tekrar aralığı + künyeli kayıt, `service.ts`, `controller.ts`: `GET /market/crops`, `GET /market/prices?crop=&fieldId=&transport=&commission=`, `POST /admin/jobs/market-collect`), migration 0009 (`market_sources/places/prices`, CHECK ve salt-okunur yetki), Pusula `get_price` gerçek (kaynaklı olgu), mobil Pazar ekranı (fiyat, trend, nerede satarım + mesafe, net aralık, "Neden?", son güncelleme, çevrimdışı önbellek), e2e `pazar.spec.ts`. 28 API + 11 agro-core + 12 mobil yeni test; kök verify yeşil (19 e2e).
Yarım / doğrulanamayan: (1) Toplayıcılar GERÇEK servislere karşı hiç çalıştırılmadı; fixture'lar kayıtlı canlı yanıt değil, biçim örneği; İBB alan adları tahmin (kaynak adresleri `.env`'den: `MARKET_*_URL`, boşsa kapalı). (2) TEPGE PDF→tablo çıkarımı yok (ayrıştırıcı noktalı virgüllü tablo okur). (3) Hal/borsa konumları yaklaşık il merkezi; kooperatif kaynağı yok. (4) Komisyon ve nakliye birim maliyeti için doğrulanmış veri yok; net aralık varsayılanda bunları hesaba katmaz (açıkça yazılır), mobilde girdi formu yok. (5) Net aralık fiyat yayılımıdır, gerçek öngörü aralığı değil. (6) Ürün eşlemesi 6 ürünle sınırlı. (7) Gerçek ağ gecikmesi/Crawl-Delay canlı denenmedi. (8) G9 bağlama işleri (sulama önerisi ucu, Dr saklama, günlük sulama sınırı, cihaz sırrı şifreleme) hâlâ yapılmadı.
Sonraki için: yeni kaynak = `MarketSourceConfig` + ayrıştırıcı + fixture + test; fiyat tablosuna yazma yalnız `MarketCollector` (sistem bağlamı). Gerçek yanıtlar alınınca `fixtures/` değiştirilip alan adları doğrulanmalı. Prettier `fixtures/` klasörünü yok sayar (bayt bayt kayıt).

## G11 (2026-10-20) — tamam (API + çekirdek; mobilde yalnız cüzdan)
Yapılan: agro-core `suitability.ts` (trapez, ağırlıklı geometrik ortalama, onay kapılı `assessSuitability`, `economicRange` P10-P90, `rankCrops`) ve `supports.ts` (`matchSupports`) + ~35 birim testi; schemas `wallet.ts`; API migration 0010 (`suitability_factors`, `supports`, `data_shares`, `shared_fields()`), `decision.ts` (tohum içe aktarma, `GET /suitability`, `GET /supports`, onay uçları, `GET /me/wallet`, `POST/DELETE /me/shares`, `GET /shared/fields`), `wallet.ts` (tam dışa aktarma + `EXPORT_COVERAGE` kapsam testi), 22 API testi; mobil `/veri-cuzdani` ekranı + 3 test. Kök verify yeşil.
Yarım: (1) Mobilde uygunluk ve destek ekranı YOK (yalnız API). (2) Uygunluk faktörleri ve destekler taslak, doğrulanmadı: canlıda skor/“başvur” çıkmaz, uzman onayı + panel ekranı gerekir (onay yalnız API). (3) Paylaşım erişimi yalnız `fields` için uygulandı; diğer kategorilerde alıcıya veri uç noktası yok. (4) Mobilde paylaşım oluşturma ekranı yok. (5) pH/yağış/sıcaklık otomatik gelmiyor (SoilGrids/iklim normali bağlanmadı); verim/maliyet kullanıcıdan. (6) Faktör ağırlıkları eşit; sınıf eşikleri bizim seçimimiz. (7) Gerçek Postgres'te denenmedi (PGlite).
Sonraki için: yeni kullanıcı tablosu = `EXPORT_COVERAGE`'a yaz (test zorlar). Panel `PANEL_MENU`'ye uygunluk/destek onay sayfaları eklenebilir (`/suitability/factors`, `/supports/:id/approve` hazır). Tohum içe aktarma `importCropCatalog` sonunda çağrılır.

## G12 (2026-10-20) — tamam (API + çekirdek; arayüz yok)
Yapılan: `apps/api/src/ingest/` — minimal ZIP okuyucu, `.docx` çıkarıcı (paragraf/tablo/sayfa sonu), biçim tanıma (PDF/docx/txt), künye şeması (`*.kunye.json`, strict), bitki paketi tablo ayrıştırıcı, `ingestFolder` hattı (taslak yükleme, yineleme engeli, `ingest_log`, hata yalıtımı), `POST /admin/jobs/content-ingest` (admin+MFA); migration 0011; `data/icerik/README.md`; `g12.test.ts` (14 test, örnek docx/pdf/txt ile uçtan uca). Kök verify yeşil.
Yarım: takvim şablonunun Word'den içe aktarımı yok; panelde yükleme ekranı yok; OCR/eski .doc yok; Word sayfa numarası yalnız açık sayfa sonlarından; zamanlanmış çalıştırma yok; gerçek kurum belgeleriyle denenmedi (örnekler testte üretilmiş).
Sonraki için (G13): yeni tablo = `audit_row()` + RLS + GRANT; hat onay vermez, onay `/library/documents/:id/approve` ve paket onay uçlarında. `storeDocument` artık `userId: null` kabul eder.

## G13 (2026-10-20) — tamam
Yapılan: agro-core `ndvi.ts` (Statistical API ayrıştırma, kalite kapısı, medyanlı düşüş kuralı; 9 test); API `ndvi/` (`CopernicusNdviClient` OAuth + jeton önbelleği, `FakeNdviProvider` "örnek" işaretli, `GET /fields/:id/ndvi`, 12 sa önbellek + stale), `g13.test.ts` (10 test, kayıtlı-biçim yanıtla istemci); mobil `/ndvi` ekranı (sade grafik, rozet, kaynak, Neden?), Tarlalarım'da düğme, `loadNdvi` önbellekli, kuyruğa `field-update`; `g13.test.ts` mobil (9 test, tam çevrimdışı senaryo). Kök verify yeşil.
Yarım: canlı Copernicus çağrısı yok (fixture biçim örneği, canlı kayıt değil); sınırsız tarlada grafik yok; `field-update` için düzenleme ekranı yok; NDVI e2e yok; servis çalışanı yok; düşüş eşiği (0,15) ve bulut eşiği (0,5) doğrulanmadı, uzman onayı yok.
Sonraki için: gerçek Copernicus yanıtı alınınca fixture'ı değiştir, istemciyi canlı dene. Düşüş uyarısını bildirime bağlamak için önce uzman onaylı eşik gerekir (kural 1). G9 bağlama işleri (sulama önerisi ucu, Dr saklama, günlük sulama sınırı, cihaz sırrı şifreleme) hâlâ açık.

## G14 (2026-10-20) — tamam
Yapılan: mobil erişilebilirlik denetim testi (`apps/mobile/src/g14.test.ts`, kaynak taraması + kontrast + EAS/PWA yapılandırma testleri); API güvenlik başlıkları + üretimde zorunlu CORS + gizli anahtar tarayıcısı (`apps/api/src/security.ts`, `g14.test.ts`, izlenen tüm dosyaları tarar); panel başlıkları; `docs/GUVENLIK_ASVS.md`, `docs/DOGRULAMA_RAPORU.md` (gerçek çıktılarla: ET0 3,880 vs 3,9; eval 205/205 sahte sağlayıcıyla; gecikme p50 333/p95 913 ms model; 597 birim + 19 e2e), `docs/SUS_SABLONU.md`, `docs/GIZLILIK_POLITIKASI.md` (taslak); `apps/mobile/eas.json`, `app.json` kimlik/izinler, PWA (`public/` manifest, simge, `index.html`, `sw.js`). Kök `pnpm run verify` yeşil (27 görev, e2e 19).
Yarım / doğrulanamayan: EAS derlemesi hiç çalıştırılmadı (hesap yok; API adresleri `*.example.invalid`); PWA tarayıcıda el ile denenmedi; SUS yapılmadı (rapor §6 boş, sahte skor yok); eval gerçek Claude ile koşulmadı; erişilebilirlik gerçek ekran okuyucuyla denenmedi; 3 bağımlılık bulgusu (Expo derleme zinciri) kabul edildi; TOTP/cihaz sırrı düz metin, mobil jeton güvenli depoda değil, genel hız sınırı yok; G9 bağlama işleri (sulama önerisi ucu, Dr saklama, günlük sulama sınırı) hâlâ açık.
Sonraki için: prod dağıtımda `NODE_ENV=production` + `CORS_ORIGINS` zorunlu; `eas.json` adreslerini değiştir; gerçek veriyle `docs/DOGRULAMA_RAPORU.md`'yi yeniden üret (sayıları elle değiştirme, komutları yeniden çalıştır); `pnpm run audit:deps` Expo güncellemesinde tekrar. Yeni mobil ekran/Pressable = `accessibilityRole` zorunlu (g14 testi düşürür).

## G15 (2026-10-24) — tamam (panelde yeni işlemlerin ekranı yok)
Yapılan: Docker ile gerçek PostgreSQL+PostGIS+pgvector, Redis, Mosquitto (ACL'li 1884) — `pnpm run infra:test` + `pnpm run test:integration` (296 test: tüm API testleri gerçek PG'de + Redis/BullMQ, MQTT, PostGIS-TS karşılaştırma, pgvector itest'leri; CI'da ayrı `integration` işi); gerçekte bulunan 3 hata düzeltildi (BullMQ iş kimliği `:`, ioredis bağlantısı, `date` türü kayması). TOTP + cihaz sırrı AES-256-GCM (`SECRET_ENC_KEY`), MFA sıfırlama, paket/evre/duyuru reddetme + onay geri çekme (migration 0012), duyuru düzenleme/silme, OTP/oturum temizliği (`CleanupService`); mobil takvim ekranı, duyuru kartı ("Neden?"), jeton expo-secure-store'da, web servis çalışanı çevrimdışı (precache düzeltmesi); prototip görsel karşılaştırma (`docs/gorsel/`); `docs/KABUL_TABLOSU.md`. verify yeşil (27 görev, 26 e2e).
Yarım / doğrulanamayan: panelde reddet/geri çek/düzenle/MFA sıfırla ekranı YOK (yalnız API); expo-secure-store cihazda denenmedi; görsel karşılaştırma 5 ekranda ve düzen düzeyinde (Sulama, Cevap, Köy, Harita, Yakın, Ürün yok); GitHub Actions koşusu görülmedi; gerçek MQTT gecikmesi yerel döngü (p50 79 ms), saha ağı değil; G9 bağlama işleri (sulama önerisi ucu, Dr saklama, günlük sulama sınırı) hâlâ açık; takvim şablonu CSV'si boş (data/takvim_sablon.csv yalnız başlık); DOGRULAMA_RAPORU G14 tarihli, yeniden üretilmeli.
Sonraki için: yeni tablo/işlev = `audit_row()`/`write_audit` + RLS + GRANT; durum geçişi işlevlerini parametreli açma. Üretimde `SECRET_ENC_KEY` zorunlu (64 hane hex; `.env.example`'da). Gerçek altyapı testleri için `pnpm run infra:test` (Docker Desktop açık olmalı). e2e'de yeni spec eklerken Pazar testinin sırası için dosya adı sırasına dikkat. Panele yeni işlem ekranı = `PANEL_MENU` + `@Roles` + `@RequireMfa()`.

## DEMO (2026-10-24) — tamam
Yapılan: kökte `pnpm run demo` (`scripts/demo.mjs`): Docker'sız; API+mobil web (apps/api/src/demo-server.ts, 8210/8200) ve panel (8201) birlikte kalkar, sağlık uçları beklenir, tarayıcı açılır (`--rebuild`, `--no-open`). Demo verisi (`demo.ts`): 2 tarla, don uyarısı, duyuru, pazar fiyatı, Pusula hazır cevapları, sanal sulama cihazı, takvim; "Örnek veri" rozeti; giriş ekranında "Demo kodu: 123456" (yalnız sunucu DEMO_MODE=1 iken); panelde SMS+doğrulayıcı sabit kod; mobil web dar sütun; `docs/DEMO_REHBERI.md`. 15 api + mobil/panel demo testi; Edge ile giriş > Bugün elle denendi.
Yarım: demo uzman hesabı yok (onay akışları gezilemez); panel demo ekranı elle gezilmedi (yalnız giriş sayfası görüldü, API testi MFA'yı kanıtlar); G15 "yarım" maddeleri aynen duruyor (rehberde listeli); demo e2e (Playwright) yok, yalnız API testi + elle.
Sonraki için: Mustafa'nın demo notları bir sonraki görevin girdisi. Demo tohumunu genişletmek = `demo.ts`/`demo-server.ts`. Yeni mobil ekran `Screen`/`FlowScreen` kullanırsa rozet kendiliğinden gelir.

## G16 + G17 + G18 (2026-10-24) — tamam
Yapılan: **G16** yeni tema (`packages/ui` tokens/styles/components; renkler TASARIM_REFERANSI), Bugün (konum+ısı+çiftçi SVG, ince don bandı, Duyurular|Bildirimler, hızlı erişim), Tarlalarım (liste/harita, özet karoları), Ayarlar (yazı boyutu Normal/Büyük, ses rehberi, Hakkında), Bitki Kc ve Toprak listeleri (`GET /crops/kc-table`, `GET /soils`), bilgi kartlarıyla dolu ekranlar, `zgorsel.spec.ts` (13 ekran + yoğunluk/44 px/etiket testleri) ve `docs/gorsel/KARSILASTIRMA.md`. **G17** panel: `PANEL_MENU` ikonlu açılır gruplar, üst çubuk (breadcrumb/kullanıcı/çıkış), ana sayfa özeti (`/panel/summary`), duyuru formu (Tümü açık seçenek, il/ilçe/köy, çoklu ürün, görsel yükleme [migration 0013], telefon önizlemesi, düzenle/sil), DataTable (arama/süzgeç/sıralama/sayfalama), reddet/geri çek, MFA sıfırla, arazi/cihaz/kullanıcı/uzman kuyruğu/toprak/Kc sayfaları, `panel-akis.spec.ts` + `docs/gorsel/PANEL_KARSILASTIRMA.md`. **G18** EAS (preview APK, development), paket adı com.tarimpusula.app, yer tutucu logo (`scripts/gen-icons.py`), sunucu adresi yokken çökmeme + "Sunucuya bağlanılamadı" kartı, `demo -- --lan`, `docs/APK_REHBERI.md`, PWA yönergesi, Hakkında.
Yarım / doğrulanamayan: **EAS derlemesi ve APK hiç çalıştırılmadı** (Expo hesabı gerekir; yalnız yapılandırma testle doğrulandı, `usesCleartextTraffic` eklentisi gerçek derlemede denenmedi); `Text.render` sarmalayıcısı (Büyük mod) yalnız web'de e2e ile sınandı, iOS/Android'de denenmedi; çiftçi SVG'si ve tema telefon ekranında görülmedi (yalnız 390×844 Edge); `--lan` modu gerçek telefonla/güvenlik duvarıyla denenmedi (yalnız yardımcılar ve betik sözdizimi testli); Ürün arz talep ve Verim haritası sayfaları veri kaynağı olmadığından "veri bekleniyor"; Kc/toprak tablolarında Düzenle/Sil kasıtlı yok (sürümlü veri); panelde köy listesi en çok 300 satır (API sınırı); duyuru görseli veritabanında (nesne deposu yok); panel dar ekran düzeni yapılmadı (masaüstü 1280); G9 bağlama işleri (sulama önerisi ucu, Dr saklama, günlük sulama sınırı) hâlâ açık.
Sonraki için: gerçek telefon denemesi sonrası Mustafa'nın notları girdi olsun. Yeni mobil ekran = `Screen` + `BilgiKarti` ile dolu tut; yeni liste = `Tablo`/`DataTable`. Yeni panel sayfası = `PANEL_MENU` (ikon + grup) + sunucuda `@Roles` + `@RequireMfa()`. Üretim https'e geçince `plugins/with-cleartext.js`'i app.json'dan çıkar ve `eas.json` adreslerini değiştir.

## G19 (2026-10-25) — tamam
Yapılan: ana sayfa hedefe göre (turkuaz bant + 7 SVG ikon, otomatik kayan 5 kart şeridi, arazi bloğu, 5 sekmeli kart, sol "Dikkat" rozeti, sağ kenar menü), alt sekme çubuğu kalktı (rotalar duruyor), ikon yönlendirmeleri, Ayarlar tek giriş + sunucu kartı yalnız geliştirici modunda (7 dokunuş), `images/` yer tutucuları + `pnpm run images` + `assets.ts`; e2e `anasayfa.spec.ts` (yerleşim, 390x844 ve 360x780 görüntü, ikon rotaları, şerit kayması, yan menü, sunucu kartı); onaysız duyuru artık çiftçide görünmez (eski e2e güncellendi); `docs/gorsel/ANASAYFA_FARK.md`. verify yeşil (52 e2e).
Yarım: gerçek telefonda denenmedi; hedefle fark raporu renk örneklemesi + yerleşim düzeyinde (piksel piksel otomatik fark yok); sürüm 7 dokunuş e2e'si yok (birim testi var); G9 bağlama işleri açık.
Sonraki için: gerçek görselleri aynı adla `images/` içine koy, `pnpm run images`. G20/G21 dosyaları çalışma ağacında; bu turda yalnız G19 doğrulandı.

## G20 (2026-10-25) — tamam (madde 7 sadeleştirme hariç)
Yapılan: takvim ay görünümü + .ics + telefon takvimi, hatırlatıcı çekirdeği (agro-core) + API ucu + mobil ekran `/hatirlaticilar`, ÇKS adaptör + sahte sağlayıcı + `/entegrasyonlar`, Veri cüzdanı Ayarlar'da, Pazar satış yeri + Yol tarifi, Uzmana sor açıklama + yerel ses, Kc/toprak arama tabloları, hava kaynağı/saat. Önceki çalıştırma çoğunu yazmıştı; bu turda eksik iki ekran + giriş yardımcıları + testler eklendi.
Yarım: tarla ekleme akışı sadeleştirilmedi; hatırlatıcı yalnız uygulama açıkken/elle kontrol (arka plan görevi yok); ekranlar telefonda denenmedi.
Sonraki: G21.

## G21 (2026-10-25) — tamam (araştırma belgeleri okunmamış kaynaklara dayanır)
Yapılan: önceki turlarda yazılan cihaz adaptörleri/ekle ekranı/tasarruf çekirdeği+API doğrulandı; bu turda harita sağlayıcı adaptörü (`mapProvider.ts`, bayrak + anahtarsız geri düşme + test), NDVI ekranındaki "sınır çiz" ifadesi kaldırıldı, `docs/CIHAZ_ENTEGRASYON.md`, `docs/ARASTIRMA_HARITA.md`, KARARLAR.
Yarım: lisans/ücret koşulları "doğrulanamadı" (web sayfaları okunmadı); altlık sağlayıcıları gerçek anahtarla/görsel olarak denenmedi; gerçek üretici adaptörü yok; ekranlar telefonda denenmedi.
Sonraki için: sağlayıcı koşulları okunup tablo güncellensin; TKGM izni gelirse ayrı adaptör + docs/ARASTIRMA_HARITA.md güncelle.

## G22 (2026-10-25) — tamam (APK ve OTA: EAS girişi olmadığı için yapılamadı)
Yapılan: `expo-updates` paketi kuruldu (app.json/eas.json OTA ayarları zaten vardı). Gerçek görseller (amblem, çiftçi, 7 ikon, 5 kart) artık yer tutucu sayılmıyor (`sync-images.mjs` kaydı kendiliğinden temizler; görsel ezilmedi). Ana sayfa hedef ölçülerinde (`HOME_LAYOUT`; amblem 77x97 = %19,7, ikon 39,6, kart 71x119,5, bant 125); e2e ölçüm testi, son koşuda en büyük sapma 0,3 px (`docs/gorsel/ANASAYFA_FARK.md`, `anasayfa_yanyana.png`, `anasayfa_olcum.generated.md`). Web çerçeve kenarlığı yalnız 430 px üstünde (telefonda 2 px kaymaya yol açıyordu). Boş durum (arazi yokken içerik yok + "Tarla ekle"). 45 ürün için örnek içerik (`scripts/gen-ornek-icerik.mjs` → `data/ornek_icerik/*.json`, 5x5 kayıt, ilaç/doz/kesin tarih yok, testli); `GET /demo/ornek-icerik/:cropId` yalnız demo/e2e sunucusunda (gerçek modda 404). Onaylı gerçek kayıt önce, örnek veri 5'e tamamlar; örnek uyarı Dikkat rozeti yakmaz. Hava: demo varsayılanı GERÇEK Open-Meteo (`FallbackWeatherProvider`, hata olursa "Örnek veri"); şu an sıcaklık/hissedilen/nem/rüzgâr/yağış, 5 gün, kaynak+sürüm+saat, CC BY 4.0 atfı; demo'da gerçek veriyle elle doğrulandı. "Yükleniyor": `withDeadline` 10 sn + iskelet + "Veri alınamadı, tekrar dene." (ana sayfa, Tarlalarım, Arazi İşlemleri, Hava, Bildirimler, Üretim planı, Takvim, haber detayı); e2e: API asılıyken her sayfada hata kartı. Ortak turkuaz üst bant + geri düğmesi (`UstBant`; Screen ve FlowHeader). Zil ikonu SVG (görseldeki sabit "1" rozeti yüzünden). Ekran görüntüleri `docs/gorsel/IKON_SAYFALARI/`. verify yeşil (e2e 57).
Yapılamadı / doğrulanamadı: **EAS: `eas-cli whoami` = Not logged in, EXPO_TOKEN yok → APK derlemesi başlatılmadı, `scripts\guncelle.ps1` (OTA) çalıştırılmadı.** Telefonda "Yükleniyor" sorununun kök nedeni web'de yeniden üretilemedi (web'de sayfalar veri getiriyor); telefondaki takılma için en olası neden olan uzun ağ beklemesi giderildi ama gerçek cihazda denenmedi. Cihaz ekle, Cihazlarım ve bilgi listeleri hâlâ düz "alınıyor" metni kullanıyor (ikon sayfası değiller). g22 "ürüne göre içerik" e2e testi bir kez aralıklı kırmızı oldu, 8 tekrarda yeniden üretilemedi; sonraki 2 tam koşu yeşil. `urun_*.jpg` hâlâ yer tutucu.
Sonraki için: Mustafa `cd apps\mobile; npx eas-cli login` yapsın → `npx eas-cli build -p android --profile preview` → APK'yı telefona kursun. Sonraki her kod değişikliğinde kökten `powershell -ExecutionPolicy Bypass -File scripts\guncelle.ps1 "mesaj"` (OTA; aynı `version` 0.1.0 kaldıkça APK yeniden kurulmaz). Rozetsiz zil görseli gelirse `HomeIcons.tsx` `glyphOnly` kaldırılsın.

## G23 (2026-10-26) — telefon geri bildirimi + eski proje arşivi + genel tasarım
Yapılan: "internet yok" kökü bulundu ve düzeltildi (eski kurulumdan kalan sunucu adresi; OTA ile telefona gitti). Turkuaz tema her sayfada (yuvarlak köşe, gölge). Ana sayfa: büyük ikonlar, 12 kartlık uzun slayt, Dikkat rozeti ve sağ menü yok, arazi seçici her zaman ("Arazi ekle" ile), konumdan il/ilçe. Uzman test verileri (10 kayıt, 5 kategori, görselli, demo). Genel örnek içerik (ürünsüz arazi). Sayfalar: Arazi İşlemleri (ekle/güncelle/sil + ikonlu araçlar), /arazi-duzenle, aramalı gruplu ürün seçici, /tasarruf (yeni), Verim Haritası (bölge ürünleri, TÜİK buğday, AFAE), Hava (kaynak satırları yok), Uzman Desteği (arazi seçimi), Bildirimler (gruplu kartlar), Ayarlar (yazı boyutu en altta, Kaynaklar), Kc ve toprak kartları (9 toprak sınıfı), NDVI yeşillik düzeyi, Takvim/Üretim planı/Pazar/Cihaz ekle/ÇKS görsel başlıklar. Net harita (Esri). Uygulama simgesi ve açılış ekranı amblem. Arşivden 21 görsel (`scripts/arsiv-gorselleri.py`), simgeler `scripts/gen-icons-logo.py`. Migration 0015 (duyuru kategorisi, toprak tarifleri).
Yarım / doğrulanamayan: telefonda yeni APK ve OTA'nın görünümü elle doğrulanmadı (web'de Playwright ile). Esri lisans koşulları okunmadı. Panelde duyuru kategorisi seçimi yok. Cihaz eklemede gerçek üretici bağlantısı yok (adaptör ve izin gerekir). Bölge ürün listesi genel bilgi (il bazında TÜİK verisi bağlanmadı). Pusula AI Mustafa'da.
Sonraki için: telefonda yeni APK kurulunca simge değişir; sonraki her değişiklik `scripts\guncelle.ps1` (OTA, sürüm 0.1.0 aynı kaldıkça). Bilgisayarın IP'si değişirse eas.json preview ve guncelle.ps1'deki adres güncellenmeli (şimdi 192.168.1.21). Demo: `pnpm run demo -- --lan` açık kalmalı.

## G24 (2026-11-01) — giriş/kayıt, yetkili kademeleri, uzmana sor, canlı yayın
Yapılan: Sunucu: şifreli kayıt/giriş/sıfırlama (scrypt, kilit), 90 gün kayan oturum, yetkili başvurusu + yönetici onayı + SMS ikinci adım, kademe denetimi (ilçe/il/Türkiye; agro-core `yetki.ts`), uzman doğrudan yayın, kurum taslağının kapsamdaki uzmanca onayı (`/staff/drafts`, approve'da kapsam denetimi), uzmana sor yönlendirmesi (ilçe>il>bakanlık + ürün), bildirim kutusu + Expo push, migration 0017-0019. Mobil: açılış ekranı (tarla fotoğrafı, Çiftçi/Yetkili), çiftçi giriş/kayıt/şifre yenile, yetkili giriş (SMS adımı) ve 3 adımlı başvuru, yetkili paneli (`/yetkili`: profil+yetki alanı, Duyuru yayınla [tür, hedef, ürün, fotoğraf], Duyurularım, Gelen sorular [fotoğraf, cevap+dayanak], Onay bekleyen duyurular, Başvurular), web'de geniş (1040 px). Çiftçi: Sorularım, uzman cevabı Bildirimler'de ve zil rozetinde, bildirime dokununca Sorularım. Demo hesapları her kademeden (şifre Tarla2026, kod 123456). Testler: api 451, mobil 253, e2e 61 (yeni `yetkili.spec.ts`: başvuru→onay→fotoğraflı duyuru yalnız doğru çiftçiye→soru→cevap→bildirim). verify yeşil.
Canlı: Neon Postgres (Frankfurt, proje crimson-heart-02563739) + Render API (Frankfurt) + Render statik web. DATABASE_URL yalnız .env (NEON_EU_DATABASE_URL) ve Render ortamında. OTA adresi canlı API'ye çevrildi (`scripts/guncelle.ps1`, eas.json preview).
Yarım: Google girişi (OAuth istemcisi yok), Android telefon bildirimi için FCM anahtarı EAS'a yüklenmedi, gerçek SMS sağlayıcısı yok (canlı DEMO_MODE, kod 123456), telefonda fotoğraf küçültme yerel modülü yok (kalite 0,25 + uyarı), Render ücretsiz uyuma (UptimeRobot önerildi). İlk Neon projesi (ABD, purple-meadow-27718693) deneme verisiyle duruyor, kullanılmıyor.
Sonraki için: panel (Next.js) G24 yetkili ekranlarıyla birleştirilebilir.

### G24 ek (2026-11-01, gece)
- OTA yayımlandı: "G24 yeni giris ekrani yetkili paneli Sorularim canli sunucu" (grup 4d6d04c9), canlı API'ye bağlı.
- scripts/guncelle.ps1: npx+cmd üzerinden takılıyordu; artık eas doğrudan, CI=1, mesajdaki ; ve " temizlenir.

### G25 (2026-11-02)
- Gerçek SMS (Netgsm/Twilio) kodu hazır; sağlayıcı hesabı sonra (ücretli). Demo numaraları sabit kodla kalır.
- Canlıda PUSH_PROVIDER=expo. Firebase (FCM) kuruluyor; google-services.json gelince yeni APK gerekir.
- Uygulama kendisi güncellenir (src/updates); CI deploy işi: Render + EAS Update (sırlar GitHub'da).

### G26 tasarım (2026-11-02)
- Saydam amblem, yeni giriş ekranı (fide fotoğrafı, gömülü geçiş, hale, canlı yazı), ana sayfa hava efekti, yeşil robot asistan (Nuvia adı; yerel niyet eşleyici, Nuvia uç sözleşmesi hazır).
- Ekran görüntüleri: docs/gorsel/giris.png, giris-ciftci.png, anasayfa-asistan.png, asistan-panel.png.
- Açık: Nuvia tarafında /v1/tarim/niyet ucu (D:\jarvis, depo dışı); sesli komut; diğer ekranların (Tarlalarım, Hava vb.) aynı dille cilalanması.

## G28 (2026-11-02) — deneme sürümü paketi
Yapıldı: 20 örnek kurum/uzman duyurusu (kiraz, fıstık, zeytin; açık lisanslı fotoğraflar), yeni uygulama simgesi + açılış ekranı, ARM-only APK (75 MB), `site/` indirme sitesi + Render statik site `tarimpusula`.
Yarım/sonraki: (1) `site/config.js` içine WhatsApp/e-posta yazılmalı (geri bildirim düğmesi). (2) Telefon kablosuz adb'den koptu: yeni APK'nın simgesi/açılışı gerçek cihazda görülmedi (önizleme simülasyonla yapıldı). (3) UptimeRobot hâlâ kurulmadı (site API'yi uyandırıyor ama ping daha güvenli). (4) SMS telefon kapalıyken gitmez (SmsGate telefon hattıyla çalışır); demo hesabı yedek.

## G30 (2026-11-08) — resmî kaynak taraması, don 7 gün, Nuvia hazırlığı, robot sohbeti
Yapıldı: tarama servisi + 81 il müdürlüğü CSV, 7 günlük don, Nuvia geçidi + bekleme servisi, sohbet robotu, ada/parsel isteğe bağlı, resmi-kaynaklar sayfası, NUVIA_ISTEKLERI/NUVIA_ENTEGRASYON dolduruldu.
Yarım: Nuvia işlevleri (haber_analiz, soru_cevapla) Nuvia tarafında yazılacak; fotoğraf için geçit metin-only; e2e tasarim.spec güncellendi ama koşulmadı; g14 APK gizli tarama testi (önceden var).
Sonraki: Render'a HABER_TARAMA=1, anahtar gelince NUVIA_* ve NUVIA_SAHTE silinmesi.

## G32 — Son sürüm turu (2026-11-09)
Yapıldı:
- Ana sayfa: haber şeridi ve sekmeler artık tüm arazilerden doluyor.
- Gece don kartı (saatlik grafik, "Neler yapabilirim?" ürün grubuna göre kaynaklı rehber).
- Don push + SMS bildirimi.
- Kar, rüzgâr ve kuvvetli yağış tehlikeleri.
- Takvim notları: o gün ve 1-2 gün önce yerel bildirim.
- Menü düğmesi ve sağ yan menü.
- Tam ekran yapay zekâ sayfası (geçmiş, fotoğraf, ses).
- Hava efekti köşelere alındı.
- Test verisi silindi; `ORNEK_TOHUM=0`.
- Haber bitiş tarihi, ilçe hedefleme, başlık kuralı ve `scan_log` tablosu.
- 243 → 93 incelemesi yapıldı; ayrıntı VERITABANI_ANALIZ_RAPORU.md'de.

Yarım:
- Zeytin hasat tarihi: kaynaklı olgunluk eşiği bulunamadı, bekletildi (KARARLAR G32).
- Ürün don eşikleri ve takvim şablonları uzman onayı bekliyor; şu an onaylı kayıt yok.

Sonraki:
- Uzmanlar panelden eşik ve şablon onaylamalı.
- `scan_log`'dan haftalık red oranı izlenmeli.

## G33 — Telefon turu (2026-11-09)
- Başka arazinin haberi detayda "artık yok" diyordu: detay artık tüm arazilerin listesinde arar.
- Aynı başlıklı haberler tek kart; şerit kopyası yalnız kartlar ekrana sığmıyorsa çizilir (az kartta çift görünüyordu).
- Alt gezinme çubuğu: Ana sayfa, Takvim, Yapay zekâ, Pazar (üst bantla aynı renk). Sohbet, form ve giriş ekranlarında görünmez.
- Üst düğmeler: saf beyaz yerine nane tonu, ince kenar ve gölge.
- Telefonda (Redmi, kablosuz hata ayıklama) ana sayfa, haber detayı, menü, yapay zekâ ve takvim elle denendi.

## G34 — İkiz Tarım (2026-11-14)
Yapıldı: agro-core `twin.ts` (durum motoru, Kalman, topluluk senaryoları, Ky/FAO-66 verim, karne, FAO-56 Tablo 22 taslakları) + 22 test; Open-Meteo ikiz paketi (past_days + 16 gün ensemble + ERA5 arşiv); `twin_events`, `twin_forecasts` tabloları (0023); `TwinController` + 6 API testi; mobil `/ikiz-tarim` ekranı (durum, zaman çubuğu, 4-5 senaryo, kayıt, toprak, karne, neden); alt çubuk Takvim → İkiz Tarım; yan menü; e2e `ikiz.spec.ts`.
Yarım: geçmişe dönük sınama (sezon ortasından başlatıp hata ölçme), uydu LAI özümsemesi, sesli senaryo sorusu (yapay zekâ niyeti yalnız ekrana yönlendirir), Ky uzman onayı (fıstık/badem/kiraz varsayım), sensörle saha sınaması.
Sonraki: Nuvia'ya "sulamayı 3 gün ertelesem" cümlesini senaryo parametresine çeviren işlev; EnKF.

## G35 — Ne Eksem? (2026-11-15)
Yapıldı: agro-core `neEksem.ts` (Olofsson alan tahmini + SH, ters varyans birleştirme, yaş-kohort, açık oranı/bant/çubuk, sıralama, kota/niyet, sıralama isabeti, kip kapısı) + 12 test (makale örneği birebir); veri `denge_tuik.csv`, `havza_urun_deseni.csv` (8859 OCR, 846 ilçe), `bahce_kisit.csv`; göç 0024 `ekim_niyetleri` (RLS, cüzdan); `NeEksemController` + 8 API testi; mobil `/ne-eksem` ekranı (tarla seçici, bölge, özet, ilk 3 halka + kartlar, denge çubuğu, sıralama tablosu, kısıtlı kutusu, niyet formu, neden); alt çubuk Pazar → Ne Eksem; yan menü; robot niyeti; e2e `ne-eksem.spec.ts`.
Yarım: uydu sınıflandırma (ÇKS etiketi yok → güven "temel"), talep tonajı ve kota (TÜİK tablo tonajı çekilecek), tarla uygunluğunun puana girmesi (onaylı faktör yok), OCR plan satırlarının uzman kontrolü (78 ilçe adı eşleşmedi), geçmişe dönük sıralama isabeti (yıllık fiyat serisi yok).
Sonraki: TÜİK denge tablosu CSV'sini doğrudan indirip tonajla kota; GEE/Sentinel-2 ile il bazlı ekili alan tahmini ve Olofsson ile düzeltme; ÇKS/çiftçi etiketiyle "yerinde doğrulanmış" düzeyi.

## G36 — Son sürüm turu (2026-11-15)
Yapıldı: uygulama içi tanıtım (karşılama kartı, 32 sayfanın adım adım turu, mavi ampul, Ayarlar'da "Tanıtımı baştan göster"; `apps/mobile/src/tanitim/`); uzman onayı aşaması kapatıldı (`apps/api/src/onay.ts`, `UZMAN_ONAYI=1` ile açılır); ülke geneli kaynaklar (TKDK, TİGEM, TÜİK, 22 enstitü), duyuru ömrü 120 gün, başvuru son günü (`apply_until`), tarama turu kaydı (`scan_runs`) ve saat denetimi (göç 0025); haberler ana sayfada kendi sekmesine düşer; Nuvia sohbeti (zıplayan robot, hazır sorular, düşünme noktaları, "Cevabı bildir": göç 0026 `yz_bildirimleri`, `POST /robot/bildir`); ortak bileşenlerde kabartmalı tasarım; duyuru listesi sorgusu hızlandırıldı; sürüm 1.0.0 (`runtimeVersion` 0.3.0 sabit, OTA ile gider). Testler: api 553+, mobil 379, e2e 68 (yeni `tanitim.spec.ts` 4 test). Ekran görüntüleri `docs/gorsel/tanitim/`.
Yarım / yapılamayan: TÜİK bülten metni (yalnız TÜİK uygulama servisinde; SDMX başvurusu Mustafa'da); TMO ve TZOB (eksik sertifika zinciri); takvim şablonları hâlâ boş (kaynaklı iş takvimi verisi yok; "Faaliyet Zamanı" başvuru son günleri, notlar ve hava ile dolar); telefonda (gerçek cihaz) tur elle denenmedi (web'de Playwright ile); Play AAB derlemesi alınmadı.
Sonraki için: telefonda turu dene (özellikle Android'de ölçüm ve kaydırma); `scan_runs`'tan günde 5 tur gerçekleşiyor mu izle; TÜİK SDMX anahtarı gelirse `tarama/` altına veri adaptörü; TMO için ara sertifika paketi.

## Güncelleme ekranı (2026-11-23)
Yapıldı: açılıştaki "Güncellemeler denetleniyor" örtüsü kalktı; güncelleme arka planda iner, hazır olunca üstte "Yeni sürüm hazır / Yeniden başlat" şeridi (`src/updates/UpdateGate.tsx`); `fallbackToCacheTimeout` 0; açılış amblemi kenar boşluklu (Android 12 daire maskesi); versionCode 4. Ayrıca `hiz-siniri.test.ts` lint/biçim düzeltmesi (verify kırıktı).
Yarım: telefonda elle denenmedi; yeni APK (amblem düzeltmesi için) EAS hesabı gerektirir.

## 2026-11-24 — Fotoğraf teşhisinde güven puanı
- Yapıldı: /robot/foto cevabı guven (0-100 ya da null) + olasilar (en çok 3) döner; telefonda güven çubuğu, %60 altı ya da bilinmiyorsa "Emin değilim" + olası sebepler + foto ipuçları + Uzmana sor. dev 9950d83, Render + EAS Update (preview) yayınlandı.
- Yarım: Nuvia henüz guven alanını doldurmuyor olabilir; o zaman her foto cevabı "Emin değilim" gösterir (bilinçli).

## 2026-11-24 — Bildirim önceliği + kritik uyarı SMS/WhatsApp (TarimPusula-t-bildirim-oncelik-2311)

- Yapıldı: `apps/workers/src/oncelik.ts` (kritik/önemli/bilgi, `paketle`, `gruplaSatir`) + test. `NotifyService.scanFrost/scanHava` uyarıları önce toplar, gönderilmişleri ayıklar, kişi başına önem sırasıyla (aynı önemde çoksa tek bildirim) kuyruğa koyar; bilgi düzeyi 18:00 sonrası tek "Günlük özet". Kritikler her saatte, yüksek öncelikli. Kritik SMS (`KRITIK_SMS=1` ya da eski `DON_SMS=1`) ve WhatsApp (`WHATSAPP_TOKEN`+`WHATSAPP_PHONE_ID`; yoksa kapalı). Göç 0027: `users.bildirim_sms` (varsayılan açık), `users.bildirim_whatsapp` (kapalı). `GET/PATCH /me/bildirim-ayar`. Ayarlar ekranında "Acil uyarılar" kartı.
- Yayın: dev push, Render yeniden kuruldu (API /me/bildirim-ayar 401 = canlı), EAS Update preview (runtime 0.3.0). APK gerekmedi (yerel kod değişmedi).
- Yarım: dolu ve ilaçlama son günü için sunucuda veri yok; seviye yapısı hazır. WhatsApp gerçek kullanım için Meta'da onaylı şablon + anahtarlar gerekli. Render'da `DON_SMS`/`KRITIK_SMS` ayarı açık mı kontrol edilmedi.

## 2026-11-24 — Kullanıcıya özel haftalık özet (TarimPusula-t-haftalik-2311)

- Yapıldı: agro-core `haftalik.ts` (ISO hafta anahtarı, gönderim kaydından tekil geçmiş uyarılar, hal fiyatı haftalık değişimi 5-10 gün penceresi) + 6 test. API `apps/api/src/haftalik.ts`: `GET /me/haftalik-ozet` (il/ürüne uyan açık destekler + son günü geçmemiş kurum duyuruları, 14 günlük kritik tarihler, son 7 günün uyarıları, ürün başına hal fiyatı değişimi; taslak kayıt girmez) + 4 test. `NotifyService.scanHaftalik`: pazartesi yerel 09-21 arası haftada bir bildirim (`haftalik:<hafta>`), gösterecek şey yoksa gitmez. Mobil `/haftalik-ozet` ekranı, yan menü "Haftalık özet", bildirime dokununca ekrana gider, tanıtım turu.
- Yayın: dev push, Render yeniden kuruldu (`/me/haftalik-ozet` 401 = canlı), EAS Update preview.
- Yarım: takvim şablonları hâlâ boş olduğundan "kritik tarihler" çoğunlukla başvuru son günlerinden oluşur. Telefonda elle denenmedi.
- Ek (24.11): son günü 3 gün içindeki başvuru haftalık özette kırmızı + "Son günler, kaçırmayın"; pazartesi bildiriminde "N başvurunun son günü 3 gün içinde". agro-core sonGunYakin + testler. dev 7b7b08e, Render canlı (7b7b08e), EAS Update preview b6943fc9.

## 2026-11-24 — Hal fiyatları canlıya alındı (TarimPusula-t-hal-davet-2311)

- Bulgu: canlı giriş noktası `demo-server.ts` toplayıcı zamanlayıcısını hiç başlatmıyordu ve Render'da `MARKET_*` yoktu; Pazar ekranı canlıda boştu.
- Yapıldı: İzmir Büyükşehir açık veri hal bülteni (`izmir-hal`, `{tarih}` yer tutuculu günlük adres, ilk çekimde 30 gün), `MarketCollector.zamanla()` (açılışta + `MARKET_COLLECT_INTERVAL_MIN`), biber/patlıcan/salatalık/soğan/patates/çilek/nar/incir/üzüm/fasulye eşlemesi, Pazar kartlarında çeşit adı. Toplayıcının istek başlığındaki kişisel e-posta kaldırıldı.
- Yarım: İBB servisi 404 (adres bilinmiyor). Antep fıstığı, zeytin, buğday, arpa, pamuk İzmir hal bülteninde yok; ticaret borsası kaynağı gerekir. Zincir market raf fiyatı için açık ve güvenilir kaynak bulunmadı, eklenmedi.

## 2026-11-29 — G37 Radar + Maliyet Defteri

- Yapıldı: agro-core radar.ts + maliyet.ts ve testleri; API radar.ts, maliyet.ts, göç 0029, NotifyService.scanRadar, g37.test.ts (11 test); mobil /riskler (Bölgem/Türkiye), /maliyet-defteri (sesle kayıt, PDF), yan menü, bildirim yönlendirmesi, tanıtım turu. Nuvia (D:\jarvis) foto_analiz istemi güncellendi.
- Yarım: telefonda elle denenmedi. Radar kullanıcı azken tetiklenmez (doğru davranış). expo-print APK'da yoksa PDF düğmesi hata mesajı verir.

## 2026-12-03 — G39 Pusula Pazar (ayrı uygulama)

- Yapıldı: arka uç `apps/api/src/pazar` (profil, esnaf talebi + bölge çiftçisine bildirim, mesaj/teklif/kabul/puan, ilan pazarı, MFA'lı yönetici onayı, KVKK dışa aktarımı), göç 0030, 15 test. Ön yüz `apps/pazar` (Expo; giriş/kayıt, profil, Talepler, İlanlar, Mesajlar, Profil). Tarayıcıda yerel demo sunucusuyla uçtan uca denendi; açılışta oturum silinme hatası düzeltildi.
- Yarım: ilan fotoğrafı, pazar uygulamasından push jetonu, anlık mesaj (şimdilik 15 sn yoklama), şikâyet, yönetici panel ekranı, EAS derlemesi/telefon denemesi, kurye ve emanet ödeme. Ayrıntı KARARLAR G39.

## 2026-12-06 — G40 Son geliştirme turu
- Yapıldı: KARARLAR G40'taki her şey. Testler: api 619 (saldırgan 21 dahil), pazar 14, mobil iot testi, agro-core nemSulama 5. Saldırgan test + kırmızı takım: 19 bulgu, 14'ü kodla kapatıldı (kalanlar: MQTT sırrı yetki iptalinde dönmüyor, ağır gövde sınırı 30 MB, mobil cleartext/APK özeti, ne-eksem küçük hücre).
- Yayın YAPILMADI: `scripts/yayinla.ps1` otomatik izin denetimince reddedildi. Yapılacak: `git push origin dev`, Render, `eas update` (Tarım Pusula), Pusula Pazar 0.2.0 için `eas build` + APK + `site/pazar-surum.json`.
- Yarım: telefonda elle deneme yok; pamuk fiyatı; Copernicus anahtarı; kurye ve emanet ödeme (şirket gerekir).

## 2026-12-13 — G41
- Yapıldı: KARARLAR G41. api ve mobil testler, ilgili e2e (anasayfa, g22, sulama, tanitim, tasarim) geçti.
- Yarım: `site/cizim` 125 resimden 70'i (günlük kota); kalanı `python scripts/ciz.py`. Duyuru çizimi için Render'a anahtar: `scripts/cizim-anahtari.ps1`. Telefonda elle deneme yok.

## G42 (2026-12-13)
- Yapıldı: KARARLAR G42'deki her şey. Hoca metinleri `docs/hocalara/`, Pusula Pazar notu `docs/tasks/PUSULA_PAZAR_YENIDEN.md`.
- Yarım: yerel açılış ekranı yeni APK ister. Telefonda elle denenmedi. Sayfalardaki yazı azaltma yalnız Ne Eksem ve maliyet defterinde yapıldı; diğer sayfalar sırada.
- Sonraki: Pusula Pazar baştan elden geçirme.

## G43 (2026-12-15)
- Yapıldı: Arazime Bakan (API 0033_hizmet + HizmetController, mobil app/arazime-bakan.tsx, menü), TOBB kimlik hatası düzeltildi. Testler: api hizmet 6, mobil hizmet modeli 2, e2e arazime-bakan 1, market kimlik koruması.
- Yarım: telefonda elle denenmedi; sayfaya tanıtım turu adımı eklenmedi; hizmet verene "seni arayan oldu" anlık bildirimi yok.

## G44 (2026-12-15) — Rakip incelemesinden seçilenler
- Yapıldı: KARARLAR G44. Pazar: arama (kelime/ilan no), süzgeç (il, ilçe, fiyat aralığı, 48 saat/1 hafta/1 ay, durum), "Size önerilen", favori + fiyat/satıldı bildirimi, fiyat geçmişi, görüntülenme, isteğe bağlı açık telefon + WhatsApp'tan yaz, paylaş, güvenli alışveriş notu. Tarım Pusula: Arazi Kiralama (`/arazi-kirala`, kira + ortakçılık), Arazime Bakan'a WhatsApp + görüntülenme + şikâyet + güvenli not, don kartı/hava/duyuru "Paylaş", İlçe Tarım Müdürlüğüm (`/ilce-mudurlugu`). API göç 0034, `kiralama/`, `paylas/` (`/paylas`, herkese açık `/p/<kod>`), `/ilce-mudurlugu`. Site: "Giriş yap" web sürümüne gider; OG kartları `site/img/og-pazar.jpg`, `og-uyari.jpg`. Belgeler: `docs/hocalara/3_Hocalara_Sorulacaklar_G44.md` (rozet), `docs/SOSYAL_MEDYA_DERSLERI.md`.
- Testler: api pazar/kiralama/paylas/hizmet/g11, mobil kiralama modeli + paylaşım, pazar iletişim, e2e `arazi-kirala.spec.ts`.
- Veri: 451 ilçe müdürlüğü (cep telefonu, kişi adlı e-posta ve belirsiz numaralar çıkarıldı), 75 il müdürlüğü iletişimi. Yarım: ilçe müdürlüğü verisi tüm illerde çıkmıyor (bazı il siteleri ilçe sayfasını boş ya da farklı biçimde tutuyor; bağlantı sıfırlama). Bulunamayan ilçede il müdürlüğü iletişimi + ALO 180 gösterilir. Telefonda elle denenmedi. Pusula Pazar'da yeni ekranlar web'de denenmedi (yalnız tip/lint/birim). Tanıtım turu adımları yeni sayfalara eklenmedi. Paylaşım önizlemesi Render uyurken WhatsApp tarayıcısı zaman aşımına düşebilir (metin yine gider).

## G45 (2026-12-16) — Telefonda uçtan uca deneme
- Telefon (Redmi Note 13 Pro 5G, kablosuz adb) ile ana sayfa, don kartı ve paylaş, Arazi Kiralama (ilan verme, liste, ayrıntı), Arazime Bakan (kart açma), İlçe Tarım Müdürlüğüm, Pusula Pazar (ilan ver, fiyat güncelle, fiyat geçmişi, paylaş, süzgeç), hava, bildirimler, cihaz ekle, Nuvia ve 12 ekran daha denendi.
- Düzeltildi: yalnız hayvancılık haberleri çiftçi akışından çıkar (`apps/api/src/hayvancilik.ts`); "Cihanbeyli District" → "Cihanbeyli" (veri + göç 0035); Nuvia "Bu gece don var mı?" sorusuna gece donuyla açık cevap (`donCumlesi`); don kartında paylaş düğmesi koyu kart görünümünde; Arazime Bakan özet kutuları 2x2; kiralama ilan düğmeleri iki sıra; "Boş arazin mi var?" hitap birliği.
- Telefonda deneme verisi: "Deneme Ciftci" adlı kiralık arazi (ilan no 100001), hizmet kartı ve Pusula Pazar ilanı (100002), numara sitedeki demo numarası.
- Yarım: 38 ilin ilçe müdürlüğü verisi yok (site bağlantıyı kesiyor / sayfa boş). Takvimde seçili gün bugünden farklı açılabiliyor (incelenmedi).

## G46 (2026-12-19) — Pusula Gazete
- Yapıldı: `apps/mobile/app/gazete.tsx`, `src/gazete/model.ts` (+3 test), menü + haftalık özet girişi, tanıtım adımı, e2e `gazete.spec.ts`. KARARLAR G46.
- Yayınlanmadı (Mustafa söyleyecek). Telefonda denenmedi (OTA yok); 3B çevirme yalnız web'de tıklamayla denendi, sürükleme ve gölge gerçek cihazda bakılmalı.
- Açık: gazete ilçeye özel mi herkese aynı mı (varsayılan ilçeye özel).

## G47 (2026-12-20) — Gece işleri
- Yapıldı: KARARLAR G47. Gaziantep hal + 3 TOBB borsası, gazete asla boş kalmaz + PDF paylaşım, çevrimdışı şerit ve ön bellek hazırlığı, hastalık-hava (geç yanıklık) takvim hatırlatıcısı, sesli sayfa tanıtımı ve uçan Nuvia. Testler: market gaziantep 4, gazete 8, bağlantı 2, hastalık-hava (agro-core 8, api 2), ozet 2, e2e sayfa-sesi.
- Yarım: telefonda hiçbiri denenmedi (telefon bağlı değil); Nuvia uçuşu ve alevler yalnız web'de görüldü. Pazar fiyatı için Ankara/Adana/Bursa/Mersin/Antalya kaynakları eklenemedi (nedenleri KARARLAR G47). Sunucuda `MARKET_COLLECT_INTERVAL_MIN` ve İBB/İzmir adresleri tanımlı mı kontrol edilmeli.
- Sonraki: telefon günü (plan defteri), hal fiyatı kaynaklarını genişletme.

## G48 (2026-12-21) — Jüri bulguları
- Yapıldı: KARARLAR G48. Boş ekran kartları, tur/ses sırası, sunucu ısıtma, x86_64 APK ayarı, ÇKS araştırması ve sayfa metni, sade dil, gazete hafta sayısı, Ne Eksem ağaç notu, ilçe müdürlüğü tekrarı, haber geri bağlantısı.
- Yarım: APK derlemesi (EAS yüklemesi ağ hatasıyla düştü, yeniden denenecek); NDVI sınırsız arazi; bildirim/Pazar/Tarla ekle iyileştirmeleri.
- Sonraki: ÇKS belge yükleme (örnek PDF gerek), telefon günü.

## G49 (2026-12-22) — Sabah raporu bulguları
- Yapıldı: ilçe takma ad sistemi (`data/ilce_takma_adlar.csv`, `NeEksemData.canon`), merkez ilçe birleşmesi, CSV otomatik testi, ilçe müdürlüğü telefon düzeltmeleri + test, MFA sabit kod sertleştirmesi, `DEMO_STAFF_KAPALI`, `pnpm audit` sonucu KARARLAR G49.
- Yarım: havza tablosunda hiç olmayan ilçeler (Karar metninden tamamlanmalı); 38 ilin ilçe müdürlüğü verisi; gerçek çiftçi denemesi; telefon testi.
- Sonraki: canlıda `DEMO_STAFF_KAPALI=1` açılsın mı (Mustafa karar verecek); DEVIR.md güvenlik maddesi o zamana kadar AÇIK. Tek harfli ilçe eşlemeleri Karar metninden doğrulanmalı.

## G50 (2026-12-22) — Yeni tasarım dili
- Yapıldı: KARARLAR G50. Bütün çiftçi sayfaları yeni kabuğa geçti, Nuvia yeniden yazıldı, tur metinleri uyarlandı. `apps/e2e/galeri.mjs` bütün ekranların görüntüsünü alır (tasarım denetimi).
- Yarım: tarla sınırı çizme ekranı yok, bu yüzden Bitki yeşilliği sınırsız tarlada ölçüm göstermez.
- Sonraki: Mustafa'nın getireceği 2 yeni özellik.

## G51 (2026-12-22) — Mazot ve Benzin, İlaç ve Gübre
- Yapıldı: KARARLAR G51. Sunucu `apps/api/src/yakin/`, sayfalar `app/yakit.tsx` ve `app/bayi.tsx`, ortak radar `src/yakin/Radar.tsx`. Girişler: yan menü "Yakınımda", Arazi İşlemleri kartları, Nuvia ("en ucuz mazot nerede").
- Telefonda doğrulandı (1.1.1): Hava sayfası açılıyor, alt çubuk köşelerinde siyahlık yok.
- Yarım: canlı sunucu yayınlanmadan iki sayfa telefonda veri göstermez (uçlar yeni). Çiftçi kart listesi çiftçi bildirimiyle dolacak.
- Sonraki: Play Console hazırlığı (kapalı test, 12 kişi, 14 gün).

## Tanıtım videosu 1.2 ve iletişim e-postası (22.12.2026)

Yapılan: iletişim e-postası gizlilik ve hesap silme sayfalarına, mağaza metnine yazıldı. Masaüstüne `Tarim_Pusula_1.2_Yenilikler.mp4` (2 dk 41 sn, sesli ve altyazılı) kondu.
Yarım: site sayfaları yayınlanmadı (`scripts/yayinla.ps1`); `docs/GIZLILIK_POLITIKASI.md` içinde veri sorumlusu adı ve adresi boş.

## G55 (2026-12-22) — Pusula Pazar yenileme (dal `pazar/yenileme`)
- Yapıldı: KARARLAR G55. Testler: `apps/api/src/pazar`, `apps/pazar/src`, uçtan uca `pnpm --filter @tarim/e2e run test:pazar` (3 akış, ayrı sunucu `pazar-server.ts`). Ekran görüntüsü: `apps/e2e/pazar-galeri.mjs`.
- Yarım: telefonda denenmedi; `google-services.json` (paket `tr.tarimpusula.pazar`) bekleniyor; APK derlenmedi; `dev`'e birleştirilmedi.
- Yayın sırası: göç 0037 + API, sonra panel, sonra APK ve `site/pazar-surum.json` (`son` ve `enAz` 0.3.0).

## G56 (2026-12-23) — Pusula Pazar 2. tur (dal `pazar/tur2`, `pazar/yenileme` üstünde)
- Yapıldı: KARARLAR G56. Pazar e2e 4 akış; Tarım Pusula e2e 73 geçti, 3'ü yük altında zaman aşımına düştü, tek başına geçti, 2'si video kaydı (bilerek atlanır). Gerçek 0.2.0 paketi yeni sunucuyla elle denendi.
- Yarım: telefon denemesi, APK ve Firebase dosyası. Sıradaki aday: arama alarmı (bildirim gelince).

## G57 (2026-12-23) — Pusula Pazar 3. tur (dal `pazar/tur3`)
- Yapıldı: KARARLAR G57. Yayın denendi, `dev`'e gönderim otomatik izin denetimince reddedildi; canlı `0d6ffea`'da kaldı.
- **Birleştirme notu:** sıra `pazar/yenileme` (e3ed1de) < `pazar/tur2` (3942574) < `pazar/tur3`; her biri öncekini içerir, `dev` (0d6ffea) hepsinin atasıdır. Göçler: 0037 ve 0038 (`pazar/tur2`), 0039 (`pazar/tur3`); üçü de yalnız ekleme yapar. `apps/mobile` ve `packages` değişmedi, OTA tetiklenmez.
- **Yayın:** `git push origin 3942574:refs/heads/dev` (ya da `pazar/tur3`), `canli-guncelle.ps1 -Servis API`, sağlık denetimi, `-Servis Site`. Geri dönüş: `canli-guncelle.ps1 -Servis API,Site -Commit <0d6ffea tam sha>`.
- `site/pazar-surum.json` 0.2.0'da kalır; 0.3.0 APK yayınlanınca `son` ve `enAz` 0.3.0 olur.
- Sınama (`0c3170d`): API 60 dosya 715/715, Pazar uçtan uca 6/6. `3942574`: API 709/709.
- **Açık karar:** `scripts/canli-guncelle.ps1` içinde panel (apps/panel) servisi yok; canlı yönetim sayfası `site/admin.html` ve orada Pazar bölümü yok. Bu yüzden canlıda esnaf başvurusu onaylama ve şikâyet inceleme ekranı görünmüyor. `site/admin.html` yalnız şifreyle girilen, salt-okunur bir sayfa; Pazar yönetimi ise yönetici rolü + ikinci adım doğrulama ister. Bu koruma delinmesin diye oraya onay düğmesi EKLENMEDİ. Önerilen: apps/panel'i ayrı servis olarak yayınlamak.

## 2026-12-23 — Play öncesi son denemeler

- Yapıldı: `verify` testleri (76 tarayıcı testi dahil) geçti; gerçek Postgres ile 20/100/400 kullanıcı yük denemesi; yük altında veritabanı yeniden başlatma; bozuk istek ve yetki denemeleri; AAB denetimi (sürüm kodu 15, hedef API 36, 16 KB uyumlu). Dört düzeltme KARARLAR'da.
- Yayınlanmadı: düzeltmeler `dev` dalında, canlıda değil.
- Açık: SMS servisi tek telefona bağlı; kayıt ve şifre ekranında "kodu tekrar gönder" yok; veritabanı yedeği yok; canlı sunucu 17 dakika sessizlikten sonra uyumamıştı (0,6 sn), neyin uyanık tuttuğu bilinmiyor; `PLAY_INCELEME_TELEFON` ayarı; gizlilik metninde veri sorumlusu adı.
- Denenmedi: gerçek telefon (bağlı değildi), gerçek SMS gönderimi.

## 2026-12-24 — Google girişi, Verimor, yedek, Play hesabı

- Yapıldı: Google ile giriş (sunucu + uygulama), kodu tekrar gönder, Verimor sağlayıcısı, `scripts/yedekle.mjs` (geri yükleme denendi), gizlilik metni. Bütün testler geçti. Play geliştirici hesabı açıldı.
- Yayınlanmadı.
- Yarım: Google Cloud istemci kimlikleri (web + Android SHA-1), `GOOGLE_CLIENT_ID` ve `EXPO_PUBLIC_GOOGLE_CLIENT_ID`; Verimor aboneliği; `PLAY_INCELEME_TELEFON`. Google girişi yerel kitaplık ekledi: yayından önce `runtimeVersion` 0.5.0 yapılmalı, yeni AAB ve APK derlenmeli. Aksi halde eski kurulumlara giden uzaktan güncelleme çöker.
- Play hesabı: kimlik, satıcı statüsü, Android cihaz ve telefon doğrulaması bekliyor; bitmeden uygulama oluşturulamıyor.

### 2026-12-24 (devam)

- Yapıldı: canlı veritabanı yedeği, API/Web/Site yayını (14e49af), Google istemcileri ve canlı `GOOGLE_CLIENT_ID` (sahte jeton 401 alıyor), 1.3.0 AAB ve APK derlemesi.
- Denenmedi: gerçek telefonda Google girişi ve 1.3.0.
- Sırada: 1.3.0 APK telefonda denenince `site/tarim-pusula.apk` ve `site/surum.json`; Play kimlik onayından sonra uygulama oluşturma ve AAB yükleme; Play imza SHA-1'i için ikinci Android istemcisi; Verimor aboneliği.

### 2026-12-24 (telefon denemesi)

- Yapıldı: gerçek telefonda (Redmi) 1.3.0 + uzaktan güncelleme; Google ile giriş ve tarla ekleme çalıştı; 13 sayfa hatasız açıldı; İkiz Tarım sensörsüz kapalı; hava MET Norway ile aynı.
- EAS ücretsiz derleme hakkı bitti, 1 Ocak 2027'de yenileniyor. Yeni ekranlar `preview` ve `production` kanallarına uzaktan güncellemeyle gitti; Play'e 1.3.0 AAB (sürüm kodu 17) yüklenebilir.
- Sitedeki APK hâlâ 0.3.0: 1.3.0 APK'sı 121 MB, GitHub 100 MB sınırına takılıyor. `eas.json` preview'dan x86_64 (yalnız emülatör) çıkarıldı, sonraki derleme yaklaşık 82 MB olur. 1 Ocak'ta derle, `site/tarim-pusula.apk` ve `surum.json` güncelle.
- Verimor: abonelik ve e-Devlet sözleşmesi tamam; "VERİMOR TELEKOM. A.Ş. DE YENİ HAT AÇMAK İÇİN" ibareli yerleşim yeri belgesi 25 Aralık'ta alınıp yüklenecek (günde bir belge sınırı). Onaydan sonra API bilgileri ve `SMS_PROVIDER=verimor`.
- Play kimliği: ilk belge reddedildi (adres yok). Adresli fatura ya da ekstre gerekiyor.
- Eksik içerik: Antep fıstığında don eşiği ve hazır iş takvimi yok (canlıda örnek tohum kapalı); kaynaklı veri girilmeli.
- Denenmedi: gerçek sensör, "kodu tekrar gönder", Google hesabıyla ikinci giriş.

## 24 Aralık 2026: Play Console

- Yapıldı: kimlik ve telefon doğrulaması; uygulama oluşturuldu (com.tarimpusula.app); gizlilik adresi, reklam, reklam kimliği, resmî kurum, finans ve sağlık beyanları; mağaza metni, simge, kapak ve 3 ekran görüntüsü taslak olarak kaydedildi.
- Yarım: oturum açma bilgisi (zorunlu "tüm bölümlere erişim" kutusu, yetkili ekranları yüzünden bekliyor), hedef kitle, içerik derecelendirmesi, veri güvenliği, yapay zekâ ile üretilmiş öğe beyanı (amblemin kökeni sahibinden sorulacak), 1.3.0 AAB, test listesi.
- Not: Play'e ilk AAB yüklenince Play imzasının SHA-1 değeriyle ikinci Android OAuth istemcisi açılmalı; yoksa Play'den kurulan uygulamada Google girişi çalışmaz.
- Not: `site/gizlilik.html` hava servisleri satırına NASA POWER ve NASA MODIS eklenmeli.
- Güncelleme (24 Aralık akşam): Play kurulumu 10/11. 1.3.0 (17) kapalı test taslağında, ülke Türkiye, test listesinde 6 kişi (en az 12 gerekir). Kalan: içerik derecelendirmesi (IARC şartlarını sahibi onaylamalı), incelemeye gönderme, sonra Play imzasının SHA-1 değeriyle ikinci Android OAuth istemcisi.
- İçerik derecesi tamam: 3+ / tüm yaşlar. Play kurulumu 11/11, sürüm hatasız; 14 değişiklik incelemeye gönderilmeyi bekliyor.
- Play imzası SHA-1 (klasik anahtar): 88:4B:1B:79:AA:4C:A7:FB:3F:04:4C:47:1F:FB:F8:6F:2F:2A:11:7B. Bu değerle Android OAuth istemcisi açılmadan Play'den kurulan uygulamada Google girişi çalışmaz.
- Açık: Arazi Kiralama ve Arazime Bakan'da kişi engelleme yok (yalnız "Bildir" var). Google'ın kullanıcı içeriği politikası üretim yayınından önce bunu isteyebilir.
- Play imzaları için iki Android OAuth istemcisi açıldı ("Tarim Pusula Play" 88:4B…, "Tarim Pusula Play eski imza" A6:0E…). Play'den kurulan uygulamada Google girişi henüz denenmedi.
- 14 değişiklik 24 Aralık'ta incelemeye gönderildi (kapalı test, 1.3.0). Google genelde 7 gün içinde bitirir. Sırada: onay gelince katılım bağlantısı, en az 12 testçi, 14 gün; inceleme bitince `scripts/inceleme-hesabi.ps1 -Kapat`.
- Kişi engelleme yapıldı (`apps/api/src/engel`, `EngelDugmesi`, `/engellenenler`). 24 Aralık 20:32'de canlıya çıktı (API ve Web 666d528, uzaktan güncelleme preview ve production). Gerçek telefonda denenmedi.
- Play test listesi 15 kişi oldu; 14 günlük süre 12 kişi katılınca başlar.
- Google kapalı testi 24 Aralık akşamı onayladı. Katılım bağlantısı: https://play.google.com/apps/testing/com.tarimpusula.app
- Play'in üçüncü imzası (kuantuma dayanıklı, 46:ED…) için de Android OAuth istemcisi açıldı; Google üç imzanın da kaydını istiyor.
- Diğer projeler için rehber: `docs/PLAY_YAYIN_REHBERI.md`.
- Açık: Arazi Kiralama ve Arazime Bakan'da ilan ya da kart açmadan önce kullanım kurallarının kabulü yok; Google kullanıcı içeriği kuralı bunu istiyor. Üretim başvurusundan önce eklenmeli.
- Kullanım kuralları (`site/kurallar.html`, `KuralOnayi`), gizlilik ve kural bağlantıları eklendi. Play panelinde 24 Aralık 21:00'de 0/12 testçi kayıtlıydı.

## 26 Aralık 2026: Verimor geçişine hazırlık

- Play: 12 testçi, 14 günün 1. günü; politika sorunu ve çökme yok. 12 tam sınırda.
- `scripts/sms-verimor.ps1` yazıldı (geri dönüş `-Geri`), çalıştırılmadı. Şifre boşken durur; canlı SMS hâlâ SmsGate.
- Kalan: yerleşim yeri belgesi (e-Devlet, sahibi girer), OİM'e yükleme, Verimor onayı, API şifresinin `.env` `VERIMOR_PASSWORD` satırına yazılması, Render çıkış IP'lerinin OİM'de izni (yoksa 403), 0850 numarasının OTP göndereni olarak kabulü. Geçişte `site/gizlilik.html` SMS sağlayıcı satırı da değişmeli.

## 26 Aralık 2026 akşam: Verimor belgesi yüklendi

- Yerleşim yeri belgesi e-Devlet'ten "Kuruma İbraz / VERİMOR TELEKOM. A.Ş. DE YENİ HAT AÇMAK İÇİN" ifadesiyle alındı ve Verimor OİM > Evraklarım'a yüklendi. Durum: "Onay bekliyor". İnceleme hafta içi 09:00-18:00; en erken 28 Aralık Pazartesi.
- SMS Ayarlarım sayfası onaya kadar kapalı ("Hesabınız henüz kullanıma açılmadığı için"). Kredi 0, kayıtlı başlık yok; paket sayfasına göre abone numarasıyla gönderilebiliyor.
- Onaydan sonra sıra: ücretsiz 2.000 SMS hoş geldin paketi, API şifresi (Mustafa girer, `.env` VERIMOR_PASSWORD), Render çıkış IP'lerinin izni, `scripts/sms-verimor.ps1`, API yayını, gerçek SMS denemesi, `site/gizlilik.html` satır 206'da SmsGate yerine Verimor ve Site yayını.
- Şu an canlı SMS yolu değişmedi: smsgate.

## 28 Aralık 2026: Verimor hesabı açıldı, başlık bekleniyor

- Hesap kullanıma açıldı. Ücretsiz 2.000 SMS paketi alındı (0 TL, tek seferlik, 30.11.2027'ye kadar).
- 26 Aralık notundaki "abone numarasıyla gönderilebiliyor" bilgisi API için geçersiz: BTK kararıyla API'de yalnız rakamdan oluşan başlık kullanılamıyor (`NUMERIC_SOURCE_ADDRESS_NOT_ALLOWED`; kaynak: github.com/verimor/SMS-API user_guide.md, 28.12.2026). Harfli başlık gerekli.
- TARIMPUSULA başlığı tamamlanmış marka tescil belgesi istiyor; belge yok. "Ad Soyad" ilişkisiyle M.OZBAL seçildi. İstenen: yerleşim yeri belgesi ve kimlik fotokopisi, tek ZIP. Form dolduruldu; ZIP'i Mustafa yükleyip gönderecek.
- `.env` VERIMOR_HEADER artık M.OZBAL.
- Başlık onayından sonra: API şifresi, izinli IP'ler (Render panelinde servis > Connect > Outbound; panel girişi gerekiyor; IP aralığı biçimini Verimor'un kabul edip etmediği bilinmiyor), `scripts/sms-verimor.ps1`, API yayını, gerçek SMS, gizlilik sayfası.
- Canlı SMS yolu hâlâ smsgate.

## 29 Aralık 2026: M.OZBAL başlığı KEP onayı bekliyor

- Verimor belgeleri inceledi; durum "KEP Onayı Bekliyor" (tam onay değil). Aynı belgelerin Mustafa'nın kendi KEP adresinden Verimor'a gönderilmesi gerekiyor; KEP'ten göndermek için e-imza ya da mobil imza şart. Kaynak: verimor.com.tr/blog/kep-adresi-nasil-alinir-sms-baslik-onayi-icin-gerekenler (29.12.2026). Arama özetine göre süre 30 gün; Verimor'un e-postasından doğrulanmalı.
- Maliyet (arama özeti, 29.12.2026): PTT KEP yılda 215 TL, PTT e-imza 1 yıl 2.000 TL, gönderim başına yaklaşık 8,70 TL (resmî sayfadan doğrulanmadı).
- Öneri: smsgate ücretsiz çalıştığı sürece bu masrafa girmemek; önce Verimor'a KEP'siz yol sorulsun (0850 532 00 00).
- Canlıda değişiklik yok: SMS_PROVIDER smsgate. API şifresi ve izinli IP'ler henüz girilmedi.
