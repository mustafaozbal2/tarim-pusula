-- 15.12.2026 "Arazime Bakan": traktörü/ekipmanı olan çiftçi hizmet kartı açar; uzaktaki arazi sahibi arazisine
-- en yakın hizmet verenleri görür, arar ve iş sonrası puanlar. Puan yalnız iletişime geçmiş kişiden gelir.
-- Pazar tablolarıyla aynı desen: tp_app doğrudan erişemez; yetki hizmet/ kodundadır (sistem bağlamı).

CREATE TABLE hizmet_kartlari (
  user_id     uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  ad          text NOT NULL CHECK (length(ad) BETWEEN 2 AND 60),
  telefon     text NOT NULL CHECK (telefon ~ '^\+905[0-9]{9}$'),
  isler       text[] NOT NULL CHECK (cardinality(isler) BETWEEN 1 AND 12),
  ekipman     jsonb NOT NULL DEFAULT '{}'::jsonb,
  aciklama    text CHECK (aciklama IS NULL OR length(aciklama) <= 300),
  lat         double precision NOT NULL CHECK (lat BETWEEN 35 AND 43),
  lon         double precision NOT NULL CHECK (lon BETWEEN 25 AND 45),
  il          text,
  ilce        text,
  koy         text,
  yaricap_km  smallint NOT NULL CHECK (yaricap_km BETWEEN 1 AND 50),
  aktif       boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hizmet_kartlari_yer_idx ON hizmet_kartlari(aktif, lat, lon);

CREATE TABLE hizmet_iletisim (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  isteyen     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hizmet_user uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  field_id    uuid REFERENCES fields(id) ON DELETE SET NULL,
  is_turu     text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hizmet_iletisim_idx ON hizmet_iletisim(isteyen, hizmet_user);

CREATE TABLE hizmet_puanlari (
  puanlayan   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hizmet_user uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  puan        smallint NOT NULL CHECK (puan BETWEEN 1 AND 5),
  yorum       text CHECK (yorum IS NULL OR length(yorum) <= 300),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (puanlayan, hizmet_user),
  CHECK (puanlayan <> hizmet_user)
);
CREATE INDEX hizmet_puanlari_hizmet_idx ON hizmet_puanlari(hizmet_user, updated_at DESC);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['hizmet_kartlari', 'hizmet_iletisim', 'hizmet_puanlari'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON %I FROM tp_app', t);
  END LOOP;
END $$;
