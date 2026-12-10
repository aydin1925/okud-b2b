const express = require('express');
const crypto = require('crypto');
const documentExpiryJob = require('../jobs/documentExpiryJob');

const router = express.Router();

/**
 * Gizli anahtarı sabit sürede karşılaştırır.
 *
 * Düz `===` karşılaştırması, eşleşen karakter sayısına göre mikro saniyelik
 * süre farkı yaratır; saldırgan bunu ölçerek anahtarı karakter karakter
 * tahmin edebilir. timingSafeEqual bu farkı ortadan kaldırır.
 */
function secretMatches(provided, expected) {
  if (!provided || !expected) return false;
  const a = Buffer.from(String(provided));
  const b = Buffer.from(String(expected));
  if (a.length !== b.length) return false; // timingSafeEqual eşit uzunluk ister
  return crypto.timingSafeEqual(a, b);
}

function requireCronSecret(req, res, next) {
  const expected = process.env.CRON_SECRET;

  // Anahtar tanımlı değilse uç tamamen kapalı. Aksi halde yanlış
  // yapılandırılmış bir sunucuda herkese açık bir tetikleyici kalırdı.
  if (!expected) {
    return res.status(404).json({ error: 'not_found' });
  }

  const provided =
    req.get('X-Cron-Secret') ||
    (req.get('Authorization') || '').replace(/^Bearer\s+/i, '') ||
    req.query.key;

  if (!secretMatches(provided, expected)) {
    console.warn('[cron] yetkisiz tetikleme denemesi, IP:', req.ip);
    return res.status(403).json({ error: 'forbidden' });
  }
  next();
}

/**
 * Gece taramasını dışarıdan tetikler.
 *
 * Hostinger'ın yönetilen Node.js ortamında uygulama trafik yokken uykuya
 * geçtiği için node-cron gece çalışmaz; bu ucu hPanel'in cron'u çağırır.
 * İstek hem süreci uyandırır hem taramayı başlatır.
 *
 * DİKKAT: hPanel cron'u UTC çalışır. Türkiye saatiyle 03:00 için "0 0 * * *".
 *
 * GET de kabul ediliyor: hPanel cron'u genelde curl/wget ile çağırır ve
 * bazı kurulumlarda yalnızca GET yapılabiliyor.
 */
router.all('/cron/nightly', requireCronSecret, async (req, res) => {
  try {
    const result = await documentExpiryJob.runScan();
    res.json({ ok: true, ...result });
  } catch (err) {
    console.error('[cron] tetikleme hatası:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

/**
 * Taramanın gerçekten çalıştığını dışarıdan görebilmek için.
 * Sessizce ölen bir zamanlayıcının en kötü yanı, öldüğünün fark edilmemesi.
 */
router.get('/cron/status', requireCronSecret, (req, res) => {
  const last = documentExpiryJob.getLastRunAt();
  res.json({
    ok: true,
    lastRunAt: last ? last.toISOString() : null,
    // Süreç uyuyup uyandığında sayaç sıfırlanır; bu değerin küçük olması
    // sorun değil, lastRunAt'in null kalması sorundur.
    processUptimeSeconds: Math.round(process.uptime()),
  });
});

module.exports = router;
