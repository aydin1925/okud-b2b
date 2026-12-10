// currentCompany middleware'inin ardından çalışır.
// Aktif kurum provider tipinde değilse 403 döner.
// Fleet OTP kodu üretme, ortaklık daveti üretme gibi sadece
// hizmet sağlayıcı kurumlara mahsus akışlar için.
const renderError = require('../utils/renderError');

function requireProviderCompany(req, res, next) {
  const company = res.locals.currentCompany;

  if (!company) {
    return renderError(res, {
      status: 400,
      message: 'Bu işlem için önce bir çalışma alanı (kurum) seçmelisin.',
      backUrl: '/dashboard',
      backLabel: 'Dashboard',
    });
  }

  if (company.company_type !== 'provider') {
    return renderError(res, {
      status: 403,
      message: 'Bu özellik sadece hizmet sağlayıcı (provider) kurumlar içindir.',
      backUrl: '/dashboard',
      backLabel: 'Dashboard',
    });
  }

  next();
}

module.exports = requireProviderCompany;
