const bcrypt = require('bcrypt');
const UserModel = require('../models/UserModel');
const TokenService = require('./TokenService');
const MailService = require('./MailService');
const AuditService = require('./AuditService');
const { assertStrongPassword } = require('../utils/password');
const {
    TOKEN_TYPES, AUDIT_ACTIONS,
    LOGIN_MAX_FAILED_ATTEMPTS, LOGIN_LOCK_MINUTES,
} = require('../utils/constants');

const BCRYPT_COST = 10;

// =====================================================================
// LOGIN
// =====================================================================
async function login({email, password}, ipAddress) {
    if(!email || !password) {
        throw new Error('Email ve şifre zorunludur');
    }

    const user = await UserModel.findByEmail(email);

    if(!user) {
        throw new Error("Email veya şifre yanlış");
    }

    // --- Hesap bazlı kilit (migrations/029) --------------------------------
    // IP+email rate limiter IP değiştirilince aşılabiliyor; bu sayaç hesabın
    // kendisine bağlı, nereden gelirse gelsin geçerli.
    let lockSecondsLeft = 0;
    if (user.locked_until) {
        lockSecondsLeft = await UserModel.lockSecondsLeft(user.id);
        if (lockSecondsLeft === 0) {
            // Kilit süresi dolmuş: sayacı sıfırla, temiz sayfa aç.
            // (Sıfırlamazsak kilit bitiminden sonraki ilk hata anında yeniden kilitler.)
            await UserModel.clearLoginFailures(user.id);
        }
    }

    const match = await bcrypt.compare(password, user.password_hash);

    if (lockSecondsLeft > 0) {
        // Kilitliyken şifre DOĞRU olsa bile giriş yok.
        //
        // Kilit mesajını yalnızca şifreyi bilene gösteriyoruz. Yanlış şifreyle
        // gelene her zaman aynı nötr mesaj gidiyor — aksi halde saldırgan
        // 5 yanlış deneme yapıp "kilitlendi" yanıtından e-postanın kayıtlı
        // olduğunu anlardı (user enumeration).
        if (match) {
            const minutes = Math.ceil(lockSecondsLeft / 60);
            throw new Error(
                `Çok fazla hatalı giriş denemesi nedeniyle hesabın geçici olarak kilitlendi. ` +
                `${minutes} dakika sonra tekrar dene.`
            );
        }
        // Kilitliyken sayacı ARTIRMIYORUZ: her yanlış deneme kilidi uzatsaydı
        // saldırgan bir kullanıcıyı süresiz hizmet dışı bırakabilirdi (DoS).
        throw new Error('Email veya şifre yanlış');
    }

    if(!match) {
        const state = await UserModel.registerFailedLogin(user.id, {
            threshold: LOGIN_MAX_FAILED_ATTEMPTS,
            lockMinutes: LOGIN_LOCK_MINUTES,
        });

        // Bu deneme kilidi tetiklediyse audit'e yaz — süperadmin panelinde
        // "bu hesaba saldırı denemesi var mı" sorusunun cevabı burada.
        if (state.attempts >= LOGIN_MAX_FAILED_ATTEMPTS) {
            AuditService.log({
                actorUserId: user.id,
                action: AUDIT_ACTIONS.AUTH_LOCKOUT,
                entityType: 'user',
                entityId: user.id,
                metadata: { attempts: state.attempts, lockMinutes: LOGIN_LOCK_MINUTES },
                ipAddress,
            });
        }

        throw new Error('Email veya şifre yanlış');
    }

    // Başarılı giriş: sayaç sıfırlanır (5 hata + 1 doğru giriş = temiz hesap).
    await UserModel.clearLoginFailures(user.id);

    AuditService.log({
        actorUserId: user.id,
        action: AUDIT_ACTIONS.AUTH_LOGIN,
        entityType: 'user',
        entityId: user.id,
        ipAddress,
    });

    // Hash ve kilit sayaçları session'a/şablona taşınmasın — iç mekanik.
    const {
        password_hash, failed_login_attempts, locked_until, ...safeUser
    } = user;
    return safeUser;
}

// =====================================================================
// PASSWORD RESET
// =====================================================================

/**
 * Kullanıcı "şifremi unuttum" formuna e-posta yazdı.
 * Kayıtlı ise: token üret, mail at.
 * Kayıtlı DEĞİLSE: sessizce başarı gibi davran (user enumeration'ı önle).
 * Çağıran her durumda "eğer bu adres varsa mail attık" mesajı gösterir.
 */
async function requestPasswordReset(email) {
    const clean = String(email || '').trim().toLowerCase();
    if (!clean) return; // silent

    const user = await UserModel.findByEmail(clean);
    if (!user) return; // silent — attacker enum'ı yakalayamasın

    const { rawToken, expiresAt } = await TokenService.generateAndSave(
        user.id, TOKEN_TYPES.PASSWORD_RESET
    );

    const appUrl = process.env.APP_URL || 'http://localhost:3000';
    const link = `${appUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
    const ttlText = '60 dakika';

    await MailService.send({
        to: user.email,
        subject: 'Filoskope — Şifreni sıfırla',
        body:
            `Merhaba ${user.first_name},\n\n` +
            `Hesabın için şifre sıfırlama isteği aldık. Şu linke tıklayarak yeni şifreni belirleyebilirsin:\n\n` +
            `${link}\n\n` +
            `Link ${ttlText} içinde geçerlidir ve tek kullanımlıktır.\n\n` +
            `Bu isteği sen yapmadıysan bu maili yok sayabilirsin — şifren değişmez.\n\n` +
            `— Filoskope`,
        html: mailShell({
            title: 'Şifreni sıfırla',
            greeting: `Merhaba ${escapeHtml(user.first_name)},`,
            body: `Hesabın için şifre sıfırlama isteği aldık. Aşağıdaki butona tıklayarak yeni şifreni belirleyebilirsin. Link <b>${ttlText}</b> içinde geçerlidir ve tek kullanımlıktır.`,
            ctaText: 'Şifremi sıfırla',
            ctaLink: link,
            footer: 'Bu isteği sen yapmadıysan bu maili yok sayabilirsin — şifren değişmez.',
        }),
    });
}

/**
 * Kullanıcı reset formundaki yeni şifreyi kaydediyor.
 * Token'ı consume et → şifreyi bcrypt'le → users tablosunda güncelle.
 */
async function resetPasswordWithToken(rawToken, newPassword, confirmPassword, ipAddress) {
    assertStrongPassword(newPassword);
    if (newPassword !== confirmPassword) {
        throw new Error('Yeni şifre ile tekrarı eşleşmiyor.');
    }

    const { userId } = await TokenService.consume(rawToken, TOKEN_TYPES.PASSWORD_RESET);
    const password_hash = await bcrypt.hash(newPassword, BCRYPT_COST);
    await UserModel.updatePasswordHash(userId, password_hash);

    AuditService.log({
        actorUserId: userId,
        action: AUDIT_ACTIONS.AUTH_PASSWORD_CHANGE,
        entityType: 'user',
        entityId: userId,
        metadata: { via: 'reset_token' },
        ipAddress,
    });
}

// =====================================================================
// EMAIL VERIFICATION
// =====================================================================

/**
 * Kullanıcı kayıt oldu ya da "doğrulama linkini tekrar gönder" dedi.
 * Zaten doğrulanmışsa: hiçbir şey yapma (idempotent, sessiz).
 * Aksi halde: token üret, mail at.
 */
async function sendEmailVerification(userId) {
    const user = await UserModel.findById(userId);
    if (!user) return;
    if (user.email_verified_at) return; // zaten doğrulanmış

    const { rawToken } = await TokenService.generateAndSave(
        user.id, TOKEN_TYPES.EMAIL_VERIFICATION
    );

    const appUrl = process.env.APP_URL || 'http://localhost:3000';
    const link = `${appUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;

    await MailService.send({
        to: user.email,
        subject: 'Filoskope — E-posta adresini doğrula',
        body:
            `Merhaba ${user.first_name},\n\n` +
            `Filoskope hesabına hoş geldin! E-posta adresini doğrulamak için şu linke tıkla:\n\n` +
            `${link}\n\n` +
            `Link 48 saat içinde geçerlidir.\n\n` +
            `— Filoskope`,
        html: mailShell({
            title: 'E-posta adresini doğrula',
            greeting: `Merhaba ${escapeHtml(user.first_name)},`,
            body: `Filoskope'a hoş geldin! E-posta adresini doğrulamak için aşağıdaki butona tıklaman yeterli. Link <b>48 saat</b> içinde geçerlidir.`,
            ctaText: 'E-postamı doğrula',
            ctaLink: link,
            footer: 'Bu maili beklemiyorsan yok sayabilirsin.',
        }),
    });
}

/**
 * Enumeration korumalı kayıt akışının ikinci yolu:
 * Birisi ZATEN kayıtlı bir e-posta ile kayıt olmaya çalıştığında, o adrese
 * "hesabın zaten var" bilgisi gönderilir. Kayıt formu ise nötr mesaj gösterir,
 * böylece dışarıdan adresin var olup olmadığı ayırt edilemez. Best-effort.
 */
async function sendDuplicateRegisterNotice(email) {
    const clean = String(email || '').trim().toLowerCase();
    if (!clean) return;
    const user = await UserModel.findByEmail(clean);
    if (!user) return; // adres yoksa hiçbir şey yapma (zaten controller nötr mesaj gösterecek)

    const appUrl = process.env.APP_URL || 'http://localhost:3000';
    await MailService.send({
        to: user.email,
        subject: 'Filoskope — Hesabın zaten mevcut',
        body:
            `Merhaba ${user.first_name},\n\n` +
            `Bu e-posta ile Filoskope'ta bir kayıt denemesi yapıldı, ancak hesabın zaten mevcut. ` +
            `Giriş yapmakta sorun yaşıyorsan şifreni sıfırlayabilirsin:\n\n` +
            `${appUrl}/forgot-password\n\n` +
            `Bu denemeyi sen yapmadıysan bu maili yok sayabilirsin.\n\n— Filoskope`,
        html: mailShell({
            title: 'Hesabın zaten mevcut',
            greeting: `Merhaba ${escapeHtml(user.first_name)},`,
            body: `Bu e-posta ile bir kayıt denemesi yapıldı ama hesabın zaten mevcut. Giriş yapamıyorsan aşağıdan şifreni sıfırlayabilirsin.`,
            ctaText: 'Şifremi sıfırla',
            ctaLink: `${appUrl}/forgot-password`,
            footer: 'Bu denemeyi sen yapmadıysan bu maili yok sayabilirsin.',
        }),
    });
}

/**
 * Kullanıcı verify linkine tıkladı.
 * Token'ı consume et → users.email_verified_at = NOW.
 */
async function verifyEmailWithToken(rawToken, ipAddress) {
    const { userId } = await TokenService.consume(rawToken, TOKEN_TYPES.EMAIL_VERIFICATION);
    await UserModel.setEmailVerified(userId);

    AuditService.log({
        actorUserId: userId,
        action: AUDIT_ACTIONS.AUTH_EMAIL_VERIFY,
        entityType: 'user',
        entityId: userId,
        ipAddress,
    });
    return { userId };
}

// =====================================================================
// Yardımcılar — mail HTML şablonu
// =====================================================================
function escapeHtml(s) {
    return String(s || '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function mailShell({ title, greeting, body, ctaText, ctaLink, footer }) {
    return `<!doctype html>
<html><head><meta charset="utf-8"></head>
<body style="margin:0; padding:0; background:#F5F5F3; font-family:'Inter',Arial,sans-serif;">
  <div style="max-width:520px; margin:0 auto; padding:32px 24px;">
    <div style="background:white; border-radius:14px; padding:32px 28px; box-shadow:0 1px 3px rgba(15,42,74,0.06);">
      <div style="display:inline-flex; align-items:center; gap:8px; margin-bottom:24px;">
        <span style="position:relative; display:inline-block; width:32px; height:32px; background:#0F2A4A; border-radius:9px; color:white; text-align:center; line-height:32px; font-weight:800; font-size:14px;">F</span>
        <span style="font-weight:700; font-size:16px; color:#0F2A4A; letter-spacing:-0.02em;">Filoskope</span>
      </div>
      <h1 style="font-size:20px; color:#0F172A; margin:0 0 16px; letter-spacing:-0.01em;">${escapeHtml(title)}</h1>
      <p style="font-size:14px; color:#475569; margin:0 0 8px;">${greeting}</p>
      <p style="font-size:14px; color:#475569; line-height:1.6; margin:0 0 24px;">${body}</p>
      <a href="${ctaLink}" style="display:inline-block; background:#0F2A4A; color:white; padding:12px 24px; border-radius:10px; text-decoration:none; font-weight:600; font-size:14px;">${escapeHtml(ctaText)}</a>
      <p style="font-size:12px; color:#94A3B8; margin:24px 0 0; line-height:1.6;">Butona tıklayamıyorsan bu linki tarayıcına kopyala:<br><a href="${ctaLink}" style="color:#0F2A4A; word-break:break-all;">${ctaLink}</a></p>
      <hr style="border:none; border-top:1px solid #E5E7EB; margin:24px 0;">
      <p style="font-size:12px; color:#94A3B8; margin:0;">${footer}</p>
    </div>
    <p style="text-align:center; font-size:11px; color:#94A3B8; margin:16px 0 0;">Filoskope · Kurumsal Ulaşım ve Belge Denetim</p>
  </div>
</body></html>`;
}

// =====================================================================
// Profil düzenleme (mevcut UserService fonksiyonları burada değil,
//   sadece login + auth-related buradan çıkıyor)
// =====================================================================

module.exports = {
    login,
    requestPasswordReset,
    resetPasswordWithToken,
    sendEmailVerification,
    sendDuplicateRegisterNotice,
    verifyEmailWithToken,
};
