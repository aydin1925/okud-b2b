const DocumentService = require('../../services/DocumentService');
const renderError = require('../../utils/renderError');

async function uploadDriverDocument(req, res) {
  try {
    await DocumentService.uploadDriverDocument(
      {
        file: req.file,
        document_type: req.body.document_type,
        expires_at: req.body.expires_at,
      },
      req.session.userId
    );
    res.redirect('/driver/profile');
  } catch (err) {
    renderError(res, { status: 400, message: `Yükleme hatası: ${err.message}`, backUrl: '/driver/profile' });
  }
}

async function uploadVehicleDocument(req, res) {
  const vehicleId = parseInt(req.params.id, 10);
  try {
    await DocumentService.uploadVehicleDocument(
      {
        file: req.file,
        document_type: req.body.document_type,
        expires_at: req.body.expires_at,
        vehicleId,
      },
      req.session.userId
    );
    res.redirect(`/vehicles/${vehicleId}`);
  } catch (err) {
    renderError(res, {
      status: 400,
      message: `Yükleme hatası: ${err.message}`,
      backUrl: `/vehicles/${vehicleId}`,
    });
  }
}

// Yetkili belge görüntüleme — dosyayı tarayıcıda inline açar (PDF/JPG).
async function viewFile(req, res) {
  const viewer = {
    userId: req.session.userId,
    isSuperadmin: !!req.session.isSuperadmin,
    companyId: req.session.currentCompanyId || null,
  };
  try {
    const file = await DocumentService.getFileForViewer(parseInt(req.params.id, 10), viewer);
    res.setHeader('Content-Type', file.mimeType);
    // inline → tarayıcıda aç; indirilmek istenirse kullanıcı kaydeder
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(file.filename)}`);
    res.sendFile(file.absolutePath);
  } catch (err) {
    renderError(res, {
      status: 403,
      message: 'Belge görüntülenemedi. Yetkin olmayabilir ya da dosya bulunamadı.',
    });
  }
}

module.exports = { uploadDriverDocument, uploadVehicleDocument, viewFile };
