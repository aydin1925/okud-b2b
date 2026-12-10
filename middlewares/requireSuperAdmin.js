const renderError = require('../utils/renderError');

function requireSuperAdmin(req, res, next) {
  if (!req.session.userId) {
    return res.redirect('/login');
  }
  if (!req.session.isSuperadmin) {
    return renderError(res, { status: 403, message: 'Bu sayfaya erişim yetkin yok.' });
  }
  next();
}

module.exports = requireSuperAdmin;
