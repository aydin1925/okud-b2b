const AdminDriverUpdateService = require('../../services/AdminDriverUpdateService');
const renderError = require('../../utils/renderError');

function backTo(req, fallback) {
  const ret = req.body && req.body._return;
  if (typeof ret === 'string' && ret.startsWith('/admin')) return ret;
  return fallback;
}

async function approve(req, res) {
  try {
    await AdminDriverUpdateService.approve(
      parseInt(req.params.id, 10),
      req.session.userId,
      req.body.note
    );
    res.redirect(backTo(req, '/admin/approvals'));
  } catch (err) {
    renderError(res, {
      status: 400,
      message: `Onay hatası: ${err.message}`,
      backUrl: '/admin/approvals',
      backLabel: 'Geri',
    });
  }
}

async function reject(req, res) {
  try {
    await AdminDriverUpdateService.reject(
      parseInt(req.params.id, 10),
      req.session.userId,
      req.body.reason
    );
    res.redirect(backTo(req, '/admin/approvals'));
  } catch (err) {
    renderError(res, {
      status: 400,
      message: `Reddetme hatası: ${err.message}`,
      backUrl: '/admin/approvals',
      backLabel: 'Geri',
    });
  }
}

module.exports = { approve, reject };
