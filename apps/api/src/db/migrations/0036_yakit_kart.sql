-- G51 (22.12.2026): çiftçi kart ile yakıt veren istasyonlar için çiftçi bildirimi ("geçti" / "geçmedi").
-- Resmî ve güncel bir istasyon listesi yayınlanmadığı için bilgi, istasyona gidip kartını deneyen çiftçiden gelir.
-- Kişi başına istasyon başına tek bildirim; konum saklanmaz. tp_app doğrudan erişemez; yetki kodda (sistem bağlamı).

CREATE TABLE yakit_kart_bildirimleri (
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  istasyon_id  text NOT NULL CHECK (length(istasyon_id) BETWEEN 1 AND 80),
  gecti        boolean NOT NULL,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, istasyon_id)
);
CREATE INDEX yakit_kart_istasyon_idx ON yakit_kart_bildirimleri(istasyon_id);

ALTER TABLE yakit_kart_bildirimleri ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON yakit_kart_bildirimleri FROM tp_app;
