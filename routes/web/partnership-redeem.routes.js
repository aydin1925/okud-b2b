const express = require('express');
const { redeemLimiter } = require('../../config/rateLimit');
const PartnershipRedeemController = require('../../controllers/web/PartnershipRedeemController');

// Mount: '/partnerships/redeem' + requireAuth + requireCompanyAdmin (server.js'te)
const router = express.Router();

// Her POST bir davet kodu alıyor → hepsi kod deneme yüzeyi.
// Şoför tarafındaki /connections/redeem ile aynı limiter: 8 karakterlik
// OTP'yi kaba kuvvetle denemeyi 15 dk'da 20 istekle sınırlar.
router.get('/',                    PartnershipRedeemController.showForm);
router.post('/',                   redeemLimiter, PartnershipRedeemController.preview);
router.post('/confirm',            redeemLimiter, PartnershipRedeemController.confirm);
router.post('/reject',             redeemLimiter, PartnershipRedeemController.reject);
router.post('/reject-with-notice', redeemLimiter, PartnershipRedeemController.rejectWithNotice);

module.exports = router;
