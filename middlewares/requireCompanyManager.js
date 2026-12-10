const { MANAGER_ROLE_NAMES } = require('../utils/constants');
const renderError = require('../utils/renderError');

// currentCompany middleware'inin ardından çalışır.
// Aktif çalışma alanı seçili + kullanıcının o kurumdaki rolü yönetici mi kontrol eder.
function requireCompanyManager(req, res, next) {
  const company = res.locals.currentCompany;

  if (!company) {
    return renderError(res, {
      status: 400,
      message: 'Bu işlem için önce bir çalışma alanı (kurum) seçmelisin.',
      backUrl: '/dashboard',
      backLabel: 'Dashboard',
    });
  }

  if (!MANAGER_ROLE_NAMES.includes(company.role.name)) {
    return renderError(res, { status: 403, message: 'Bu işlem için kurum yöneticisi olman gerekiyor.' });
  }

  next();
}

module.exports = requireCompanyManager;
