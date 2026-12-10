const PartnershipRedeemService = require('../../services/PartnershipRedeemService');
const renderError = require('../../utils/renderError');

function showForm(req, res) {
  res.render('partnerships/redeem', {
    title: 'İş Ortaklığı Davetine Katıl',
    error: null,
    code: '',
  });
}

async function preview(req, res) {
  try {
    const preview = await PartnershipRedeemService.getRedeemPreview(
      req.body.code,
      res.locals.currentCompany.id
    );
    res.render('partnerships/redeem_preview', {
      title: 'İş Ortaklığını Onayla',
      preview,
    });
  } catch (err) {
    res.status(400).render('partnerships/redeem', {
      title: 'İş Ortaklığı Davetine Katıl',
      error: err.message,
      code: req.body.code || '',
    });
  }
}

async function confirm(req, res) {
  try {
    const result = await PartnershipRedeemService.redeem({
      code: req.body.code,
      currentCompanyId: res.locals.currentCompany.id,
      acceptingUserId: req.session.userId,
      contractConsent: req.body.contract_consent === 'on',
      ipAddress: req.ip,
    });
    res.render('partnerships/redeem_success', {
      title: 'İş Ortaklığı Kuruldu',
      result,
    });
  } catch (err) {
    renderError(res, {
      status: 400,
      message: `Katılım hatası: ${err.message}`,
      backUrl: '/partnerships/redeem',
      backLabel: 'Tekrar dene',
    });
  }
}

async function reject(req, res) {
  try {
    await PartnershipRedeemService.rejectByAdmin({
      code: req.body.code,
      userId: req.session.userId,
      ipAddress: req.ip,
    });
    res.render('partnerships/redeem_rejected', { title: 'Davet Reddedildi' });
  } catch (err) {
    renderError(res, {
      status: 400,
      message: `Reddetme hatası: ${err.message}`,
      backUrl: '/partnerships/redeem',
      backLabel: 'Tekrar dene',
    });
  }
}

/**
 * "Reddet + karşı tarafa eksikleri bildir" — sadece receiver kullanır.
 * Bildirim provider'ın manager'larına gider, içerik sistem tarafı hazırlar.
 */
async function rejectWithNotice(req, res) {
  try {
    await PartnershipRedeemService.rejectWithReadinessNotice({
      code: req.body.code,
      currentCompanyId: res.locals.currentCompany.id,
      userId: req.session.userId,
    });
    res.render('partnerships/redeem_rejected', {
      title: 'Davet Reddedildi ve Karşı Taraf Bilgilendirildi',
    });
  } catch (err) {
    renderError(res, {
      status: 400,
      message: `Reddetme hatası: ${err.message}`,
      backUrl: '/partnerships/redeem',
      backLabel: 'Tekrar dene',
    });
  }
}

module.exports = { showForm, preview, confirm, reject, rejectWithNotice };
