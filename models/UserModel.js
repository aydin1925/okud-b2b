const db = require('../config/db');

async function findByEmail(email) {
    const [rows] = await db.query('SELECT * FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1',
        [email]
    );
    return rows[0] || null;
}

async function create({first_name, last_name, email, password_hash}) {
    const [results] = await db.query(
        `INSERT INTO users (first_name, last_name, email, password_hash)
        VALUES (?, ?, ?, ?)`,
        [first_name, last_name, email, password_hash]
    );
    return results.insertId;
}

async function findById(id) {
    const [rows] = await db.query(
        'SELECT * FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1',
        [id]
    );
    return rows[0] || null;
}

async function updateName(id, first_name, last_name) {
    const [result] = await db.query(
        `UPDATE users SET first_name = ?, last_name = ?
           WHERE id = ? AND deleted_at IS NULL`,
        [first_name, last_name, id]
    );
    return result.affectedRows;
}

// UNIQUE ihlalinde mysql2 'ER_DUP_ENTRY' kodlu hata fırlatır — service seviyesinde yakalanır.
async function updateEmail(id, email) {
    const [result] = await db.query(
        `UPDATE users SET email = ?
           WHERE id = ? AND deleted_at IS NULL`,
        [email, id]
    );
    return result.affectedRows;
}

async function updatePasswordHash(id, password_hash) {
    const [result] = await db.query(
        `UPDATE users SET password_hash = ?
           WHERE id = ? AND deleted_at IS NULL`,
        [password_hash, id]
    );
    return result.affectedRows;
}

// Kullanıcı e-posta doğrulama linkine tıkladığında set edilir.
// Zaten doluysa (ikinci tıklama) yeniden yazar — zararsız.
async function setEmailVerified(id) {
    const [result] = await db.query(
        `UPDATE users SET email_verified_at = NOW()
           WHERE id = ? AND deleted_at IS NULL`,
        [id]
    );
    return result.affectedRows;
}

// ---------------------------------------------------------------------
// Giriş kilidi sayaçları (migrations/029)
// Politika (eşik ve süre) servis katmanında; burada sadece sayma işi var.
// ---------------------------------------------------------------------

// Bir başarısız denemeyi sayaca ekler; eşiğe ulaşıldıysa aynı sorguda hesabı
// lockMinutes kadar kilitler. Artırma ve kilitleme TEK UPDATE içinde yapılıyor:
// iki ayrı sorgu olsaydı eşzamanlı denemeler aynı sayacı okuyup yarışabilirdi.
// Döner: { attempts, locked_until } — denemeden SONRAKİ durum.
async function registerFailedLogin(id, { threshold, lockMinutes }) {
    // SIRA ÖNEMLİ: MySQL SET ifadelerini soldan sağa işler ve sonraki ifadeler
    // kolonun GÜNCELLENMİŞ değerini görür. Bu yüzden locked_until ÖNCE geliyor —
    // böylece CASE içindeki failed_login_attempts hâlâ eski değer ve
    // "eski + 1 >= eşik" doğru karşılaştırmayı yapar.
    // (Sıra ters olsaydı kolon bir kez artmış olurdu ve kilit bir deneme
    //  erken, yani 5 yerine 4. hatada devreye girerdi.)
    await db.query(
        `UPDATE users
            SET locked_until = CASE
                    WHEN failed_login_attempts + 1 >= ?
                    THEN DATE_ADD(NOW(), INTERVAL ? MINUTE)
                    ELSE locked_until
                END,
                failed_login_attempts = failed_login_attempts + 1
          WHERE id = ? AND deleted_at IS NULL`,
        [threshold, lockMinutes, id]
    );

    const [rows] = await db.query(
        `SELECT failed_login_attempts AS attempts, locked_until
           FROM users WHERE id = ? LIMIT 1`,
        [id]
    );
    return rows[0] || { attempts: 0, locked_until: null };
}

// Kilidin bitmesine kaç saniye kaldığını döner (kilit yoksa/geçtiyse 0).
// Karşılaştırmayı MySQL yapıyor: NOW() ile locked_until aynı saat diliminde,
// böylece Node'un yerel saat dilimi ne olursa olsun sonuç doğru.
async function lockSecondsLeft(id) {
    const [rows] = await db.query(
        `SELECT GREATEST(0, TIMESTAMPDIFF(SECOND, NOW(), locked_until)) AS secs
           FROM users WHERE id = ? LIMIT 1`,
        [id]
    );
    return Number(rows[0] && rows[0].secs) || 0;
}

// Başarılı girişten sonra sayacı sıfırlar ve varsa kilidi kaldırır.
// Sadece gerçekten değişiklik varsa yazar — her girişte gereksiz UPDATE atmasın.
async function clearLoginFailures(id) {
    const [result] = await db.query(
        `UPDATE users
            SET failed_login_attempts = 0, locked_until = NULL
          WHERE id = ? AND (failed_login_attempts <> 0 OR locked_until IS NOT NULL)`,
        [id]
    );
    return result.affectedRows;
}

module.exports = {
    findByEmail, create, findById,
    updateName, updateEmail, updatePasswordHash,
    setEmailVerified,
    registerFailedLogin, lockSecondsLeft, clearLoginFailures,
};
