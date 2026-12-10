// jobs/documentExpiryJob.js
const cron = require('node-cron');
const NotificationService = require('../services/NotificationService');

// Aynı taramanın iki kez üst üste başlamasını engeller. Dışarıdan HTTP ile
// tetiklendiğinde bu gerçek bir ihtimal: istek zaman aşımına uğrayıp yeniden
// denenirse, aynı kişilere ikinci kez bildirim giderdi.
let running = false;
let lastRunAt = null;

async function runScan() {
  if (running) {
    console.log('[cron] tarama zaten sürüyor, yeni istek atlandı');
    return { skipped: true, reason: 'already_running' };
  }
  running = true;

  const startedAt = new Date();
  console.log(`[cron] taramalar başladı: ${startedAt.toISOString()}`);
  const result = { startedAt: startedAt.toISOString() };

  try {
    result.documentExpiry = await NotificationService.scanDocumentExpiries();
    console.log('[cron] documentExpiry sonucu:', result.documentExpiry);
  } catch (err) {
    result.documentExpiryError = err.message;
    console.error('[cron] documentExpiry FATAL:', err);
  }

  try {
    result.partnershipReadiness = await NotificationService.scanPartnershipReadiness();
    console.log('[cron] partnershipReadiness sonucu:', result.partnershipReadiness);
  } catch (err) {
    result.partnershipReadinessError = err.message;
    console.error('[cron] partnershipReadiness FATAL:', err);
  }

  running = false;
  lastRunAt = new Date();
  result.finishedAt = lastRunAt.toISOString();
  return result;
}

function getLastRunAt() {
  return lastRunAt;
}

/**
 * Zamanlayıcıyı kurar.
 *
 * İki çalışma biçimi var çünkü iki farklı barındırma ortamı var:
 *
 * - Süreç sürekli ayakta (VPS, kendi sunucun): node-cron burada güvenilir.
 *
 * - Süreç talep üzerine uyanıyor (Hostinger'ın yönetilen Node.js ortamı):
 *   trafik yokken süreç durduruluyor. Gece 03:00'te kimse siteye girmediği
 *   için node-cron hiç tetiklenmez — tarama sessizce hiç çalışmaz. Orada
 *   tetikleme dışarıdan, hPanel cron'unun HTTP isteğiyle yapılır.
 *
 * CRON_SECRET tanımlıysa dış tetikleme bekleniyor demektir ve node-cron
 * kurulmaz; ikisi birden açık olsaydı tarama günde iki kez çalışırdı.
 */
function register() {
  if (process.env.CRON_SECRET) {
    console.log('[cron] dış tetikleme modu: POST /internal/cron/nightly bekleniyor');
    return;
  }
  cron.schedule('0 3 * * *', runScan, { timezone: 'Europe/Istanbul' });
  console.log('[cron] gece taramaları kaydedildi (her gece 03:00 Europe/Istanbul)');
}

module.exports = { register, runScan, getLastRunAt };
