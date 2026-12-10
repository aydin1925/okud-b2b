-- ==========================================
-- OKUD Migration 029 — Hesap bazlı giriş kilidi
--
-- Mevcut durumda brute-force'a karşı tek savunma IP+email bazlı rate limiter
-- (config/rateLimit.js). Saldırgan IP değiştirince sayaç sıfırlanıyor; hesabın
-- KENDİSİNİ koruyan bir sayaç yoktu. Bu iki kolon onu ekliyor:
--
--   failed_login_attempts — ardışık başarısız deneme sayısı.
--                           Başarılı girişte 0'a döner.
--   locked_until          — NULL ise kilit yok. Doluysa o ana kadar
--                           şifre doğru olsa bile giriş reddedilir.
--
-- Kilit kalıcı DEĞİL: süresi dolunca kendiliğinden geçer (bkz. AuthService.login).
-- Kalıcı kilit, saldırganın bir kullanıcıyı kasten kilitleyip hizmet dışı
-- bırakmasına (DoS) izin verirdi.
-- ==========================================

ALTER TABLE users
    ADD COLUMN failed_login_attempts INT NOT NULL DEFAULT 0 AFTER password_hash,
    ADD COLUMN locked_until DATETIME NULL DEFAULT NULL AFTER failed_login_attempts;
