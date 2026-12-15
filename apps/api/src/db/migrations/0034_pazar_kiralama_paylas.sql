-- G44 (15.12.2026): rakip incelemesinden seçilen eklemeler.
--  1) Pusula Pazar: ilan numarası, isteğe bağlı açık telefon (sahibi kendisi yazar ve onaylar), satıldı işareti,
--     görüntülenme sayısı, fiyat geçmişi, favoriler (fiyat değişince / satılınca favoriye alana bildirim).
--  2) Arazime Bakan: hizmet kartı görüntülenme sayısı.
--  3) Arazi Kiralama: arazi sahibi arazisini kiraya (yıllık TL) ya da ortakçılığa (ürün payı %) açar;
--     kiralamak isteyen yakından uzağa sıralı görür, arar.
--  4) Paylaşım kartı: ilan, kiralık arazi, duyuru ya da uyarı için herkese açık kısa sayfa (WhatsApp önizlemesi).
-- Pazar ve hizmet tablolarıyla aynı desen: tp_app doğrudan erişemez; yetki kodda (sistem bağlamı).

CREATE SEQUENCE pazar_ilan_no_seq START 100001;
ALTER TABLE pazar_ilanlar
  ADD COLUMN ilan_no bigint NOT NULL DEFAULT nextval('pazar_ilan_no_seq'),
  ADD COLUMN telefon text CHECK (telefon IS NULL OR telefon ~ '^\+905[0-9]{9}$'),
  ADD COLUMN satildi_at timestamptz,
  ADD COLUMN goruntulenme integer NOT NULL DEFAULT 0,
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
CREATE UNIQUE INDEX pazar_ilanlar_no_idx ON pazar_ilanlar(ilan_no);

CREATE TABLE pazar_ilan_fiyatlar (
  id          bigserial PRIMARY KEY,
  ilan_id     uuid NOT NULL REFERENCES pazar_ilanlar(id) ON DELETE CASCADE,
  fiyat_tl    numeric(12, 2) NOT NULL CHECK (fiyat_tl > 0),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pazar_ilan_fiyatlar_idx ON pazar_ilan_fiyatlar(ilan_id, id);
INSERT INTO pazar_ilan_fiyatlar(ilan_id, fiyat_tl, created_at) SELECT id, fiyat_tl, created_at FROM pazar_ilanlar;

CREATE TABLE pazar_favoriler (
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ilan_id     uuid NOT NULL REFERENCES pazar_ilanlar(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, ilan_id)
);
CREATE INDEX pazar_favoriler_ilan_idx ON pazar_favoriler(ilan_id);

-- Görüntülenme: aynı kişi aynı gün bir kez sayılır; sahibin kendi bakışı sayılmaz.
CREATE TABLE goruntulenmeler (
  tur    text NOT NULL CHECK (tur IN ('ilan', 'hizmet', 'kiralik')),
  hedef  uuid NOT NULL,
  bakan  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  gun    date NOT NULL,
  PRIMARY KEY (tur, hedef, bakan, gun)
);

ALTER TABLE hizmet_kartlari ADD COLUMN goruntulenme integer NOT NULL DEFAULT 0;

CREATE TABLE arazi_kiralik (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ilan_no      bigint NOT NULL DEFAULT nextval('pazar_ilan_no_seq') UNIQUE,
  sahip_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  field_id     uuid REFERENCES fields(id) ON DELETE SET NULL,
  ad           text NOT NULL CHECK (length(ad) BETWEEN 2 AND 60),
  telefon      text NOT NULL CHECK (telefon ~ '^\+905[0-9]{9}$'),
  tur          text NOT NULL CHECK (tur IN ('kira', 'ortakcilik')),
  dekar        double precision NOT NULL CHECK (dekar > 0 AND dekar <= 100000),
  -- kira: yıllık TL zorunlu; ortakçılık: arazi sahibinin ürün payı (%) zorunlu.
  fiyat_tl_yil numeric(12, 2) CHECK (fiyat_tl_yil IS NULL OR (fiyat_tl_yil > 0 AND fiyat_tl_yil < 1000000000)),
  sahip_pay    smallint CHECK (sahip_pay IS NULL OR sahip_pay BETWEEN 1 AND 99),
  sure_yil     smallint NOT NULL DEFAULT 1 CHECK (sure_yil BETWEEN 1 AND 30),
  sulu         boolean,
  urun         text CHECK (urun IS NULL OR length(urun) <= 60),
  aciklama     text CHECK (aciklama IS NULL OR length(aciklama) <= 500),
  lat          double precision NOT NULL CHECK (lat BETWEEN 35 AND 43),
  lon          double precision NOT NULL CHECK (lon BETWEEN 25 AND 45),
  il           text,
  ilce         text,
  koy          text,
  adres        text CHECK (adres IS NULL OR length(adres) <= 160),
  aktif        boolean NOT NULL DEFAULT true,
  kiralandi_at timestamptz,
  goruntulenme integer NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CHECK ((tur = 'kira' AND fiyat_tl_yil IS NOT NULL) OR (tur = 'ortakcilik' AND sahip_pay IS NOT NULL))
);
CREATE INDEX arazi_kiralik_yer_idx ON arazi_kiralik(aktif, lat, lon);
CREATE INDEX arazi_kiralik_sahip_idx ON arazi_kiralik(sahip_id);

CREATE TABLE arazi_kiralik_iletisim (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  isteyen     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kiralik_id  uuid NOT NULL REFERENCES arazi_kiralik(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX arazi_kiralik_iletisim_idx ON arazi_kiralik_iletisim(isteyen, created_at);

-- Paylaşım kartı: kısa kod, herkese açık sayfa /p/<kod>. İçerik paylaşım anında dondurulur.
CREATE TABLE paylasimlar (
  kod         text PRIMARY KEY CHECK (kod ~ '^[A-Za-z0-9]{8}$'),
  user_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  tur         text NOT NULL CHECK (tur IN ('ilan', 'kiralik', 'duyuru', 'uyari')),
  hedef_id    text,
  baslik      text NOT NULL CHECK (length(baslik) BETWEEN 2 AND 120),
  metin       text NOT NULL CHECK (length(metin) <= 600),
  kaynak      text CHECK (kaynak IS NULL OR length(kaynak) <= 200),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX paylasimlar_kisi_idx ON paylasimlar(user_id, created_at);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['pazar_ilan_fiyatlar', 'pazar_favoriler', 'goruntulenmeler', 'arazi_kiralik',
                           'arazi_kiralik_iletisim', 'paylasimlar'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON %I FROM tp_app', t);
  END LOOP;
END $$;

-- Şikâyet: Arazime Bakan kartı ve kiralık arazi ilanı da aynı yönetici kuyruğuna düşer.
ALTER TABLE pazar_sikayetler DROP CONSTRAINT pazar_sikayetler_hedef_tur_check;
ALTER TABLE pazar_sikayetler ADD CONSTRAINT pazar_sikayetler_hedef_tur_check
  CHECK (hedef_tur IN ('ilan', 'talep', 'sohbet', 'kullanici', 'hizmet', 'kiralik'));
