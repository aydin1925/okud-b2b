const multer = require('multer');
const renderError = require('../utils/renderError');
const { safeBackLink } = require('./rateLimit');

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

// Dosya diske değil belleğe alınır; baytlar oradan veritabanına yazılır.
// Barındırma ortamında proje klasörü her deploy'da yeniden kurulduğu için
// diskte kalıcı dosya tutulamıyor (bkz. migrations/031).
const storage = multer.memoryStorage();

function fileFilter(req, file, cb) {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Sadece JPG, PNG, WEBP veya PDF kabul edilir'), false);
  }
}

const documentUpload = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
});

// Magic-byte (sihirli imza) doğrulaması.
// fileFilter yalnızca istemcinin gönderdiği Content-Type'a bakar — bu sahtelenebilir
// (ör. .exe'yi "image/png" diye yollamak). Burada dosyanın GERÇEK ilk baytlarına bakıp
// içeriğin gerçekten izin verilen bir tür olduğunu doğrularız.
const MAGIC = {
  'image/jpeg':      (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png':       (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  'application/pdf': (b) => b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46, // %PDF
  // WEBP: "RIFF"...."WEBP"
  'image/webp':      (b) =>
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50,
};

function sniffType(buf) {
  for (const [type, test] of Object.entries(MAGIC)) {
    try { if (test(buf)) return type; } catch (_) { /* kısa buffer */ }
  }
  return null;
}

// documentUpload.single(...) SONRASINDA çalışır. req.file.buffer bellekte;
// ilk 12 baytına bakıp imzayı doğrular, uymuyorsa isteği reddeder.
// Dosya diske yazılmadığı için temizlenecek bir artık da yok.
function verifyUploadedFile(req, res, next) {
  if (!req.file) return next(); // dosya yoksa (opsiyonel yükleme) devam

  const buf = req.file.buffer;
  if (!buf || buf.length < 12) {
    return renderError(res, {
      status: 400,
      message: 'Dosya okunamadı veya boş. Lütfen tekrar deneyin.',
      backUrl: safeBackLink(req),
    });
  }

  const real = sniffType(buf);
  if (!real || !ALLOWED_MIME_TYPES.includes(real)) {
    return renderError(res, {
      status: 400,
      message: 'Dosya içeriği geçersiz. Sadece gerçek JPG, PNG, WEBP veya PDF kabul edilir.',
      backUrl: safeBackLink(req),
    });
  }

  // İstemcinin bildirdiği tür yerine gerçek tür kaydedilsin: görüntülerken
  // Content-Type olarak bu değer dönüyor.
  req.file.mimetype = real;
  next();
}

module.exports = {
  documentUpload,
  verifyUploadedFile,
  MAX_FILE_SIZE_BYTES,
  ALLOWED_MIME_TYPES,
};
