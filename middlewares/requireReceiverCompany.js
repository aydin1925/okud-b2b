// currentCompany middleware'inin ardından çalışır.
// Aktif kurum receiver tipinde değilse 403 döner.
// (Belge gereksinim şablonu gibi sadece receiver'a anlamlı özellikler için.)
const renderError = require('../utils/renderError');

function requireReceiverCompany(req, res, next) {
  const company = res.locals.currentCompany;

  if (!company) {
    return renderError(res, {
      status: 400,
      message: 'Bu işlem için önce bir çalışma alanı (kurum) seçmelisin.',
      backUrl: '/dashboard',
      backLabel: 'Dashboard',
    });
  }

  if (company.company_type !== 'receiver') {
    return renderError(res, {
      status: 403,
      message: 'Bu özellik sadece hizmet alan (receiver) kurumlar içindir.',
      backUrl: '/dashboard',
      backLabel: 'Dashboard',
    });
  }

  next();
}

module.exports = requireReceiverCompany;
