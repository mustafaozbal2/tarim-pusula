-- Google ile giriş: telefon numarası olmadan da çiftçi hesabı açılabilir (SMS gerekmez).
-- Yalnız Google'ın değişmez hesap kimliği (sub) saklanır; e-posta saklanmaz (KVKK veri minimizasyonu).
ALTER TABLE users ALTER COLUMN phone DROP NOT NULL;
ALTER TABLE users ADD COLUMN google_sub text UNIQUE;
ALTER TABLE users ADD CONSTRAINT users_kimlik_var CHECK (phone IS NOT NULL OR google_sub IS NOT NULL);
