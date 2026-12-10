const { ADMIN_ROLE_NAMES } = require('../utils/constants');
const renderError = require('../utils/renderError');

// currentCompany middleware'inin ardından çalışır.
// Aktif çalışma alanı + kullanıcının orada sadece company_admin olması şart.
// requireCompanyManager'dan daha sıkı: moderator geçemez.
function requireCompanyAdmin(req, res, next) {
  const company = res.locals.currentCompany;

  if (!company) {
    return renderError(res, {
      status: 400,
      message: 'Bu işlem için önce bir çalışma alanı (kurum) seçmelisin.',
      backUrl: '/dashboard',
      backLabel: 'Dashboard',
    });
  }

  if (!ADMIN_ROLE_NAMES.includes(company.role.name)) {
    return renderError(res, {
      status: 403,
      message: 'Bu işlem için kurum yöneticisi (admin) olman gerekiyor.',
    });
  }

  next();
}

module.exports = requireCompanyAdmin;
