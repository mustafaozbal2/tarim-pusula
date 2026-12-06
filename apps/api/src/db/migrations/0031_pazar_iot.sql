-- 05.12.2026 son geliştirme turu:
--  1) Bildirim jetonu hangi uygulamadan geldi (Tarım Pusula / Pusula Pazar): pazar bildirimi önce Pusula Pazar
--     uygulamasına gider; Pusula Pazar kurulu değilse Tarım Pusula'ya düşer. Tarım Pusula bildirimi pazar
--     uygulamasına gitmez.
--  2) İlan fotoğrafı (ilan başına en çok 3; veritabanında, JPEG/PNG/WebP, en çok 600 KB).
--  3) Şikâyet (ilan, talep, sohbet, kullanıcı). Bir kişi aynı hedefi bir kez şikâyet eder.
-- Pazar tablolarına tp_app erişemez (0030 ile aynı desen); yetki pazar/ kodundadır.

ALTER TABLE push_tokens
  ADD COLUMN uygulama text NOT NULL DEFAULT 'pusula' CHECK (uygulama IN ('pusula', 'pazar'));

CREATE FUNCTION push_register(p_token text, p_platform text, p_uygulama text) RETURNS uuid
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user uuid := app_user_id();
  v_id   uuid;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'oturum yok' USING ERRCODE = '42501'; END IF;
  INSERT INTO push_tokens(user_id, token, platform, uygulama) VALUES (v_user, p_token, p_platform, p_uygulama)
    ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform,
      uygulama = EXCLUDED.uygulama, last_seen_at = now()
    RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION push_register(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION push_register(text, text, text) TO tp_app;

CREATE TABLE pazar_ilan_fotolar (
  ilan_id    uuid NOT NULL REFERENCES pazar_ilanlar(id) ON DELETE CASCADE,
  sira       smallint NOT NULL CHECK (sira BETWEEN 0 AND 2),
  mime       text NOT NULL CHECK (mime IN ('image/jpeg', 'image/png', 'image/webp')),
  veri       bytea NOT NULL CHECK (octet_length(veri) BETWEEN 100 AND 614400),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (ilan_id, sira)
);

CREATE TABLE pazar_sikayetler (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sikayet_eden uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hedef_tur    text NOT NULL CHECK (hedef_tur IN ('ilan', 'talep', 'sohbet', 'kullanici')),
  hedef_id     uuid NOT NULL,
  -- Şikâyet edilen kullanıcı (ilan sahibi, talep sahibi, sohbetteki karşı taraf); yönetici askıya alırken kullanır.
  hedef_kullanici uuid REFERENCES users(id) ON DELETE CASCADE,
  neden        text NOT NULL CHECK (neden IN ('dolandiricilik', 'uygunsuz', 'yaniltici', 'taciz', 'diger')),
  aciklama     text CHECK (aciklama IS NULL OR length(aciklama) <= 500),
  durum        text NOT NULL DEFAULT 'acik' CHECK (durum IN ('acik', 'incelendi')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sikayet_eden, hedef_tur, hedef_id)
);
CREATE INDEX pazar_sikayetler_durum_idx ON pazar_sikayetler(durum, created_at);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['pazar_ilan_fotolar', 'pazar_sikayetler'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON %I FROM tp_app', t);
  END LOOP;
END $$;
