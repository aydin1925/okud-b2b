// Standart hata sayfası döndürür — views/errors/message.ejs.
//
// Neden var: controller'lar ve middleware'ler eskiden `res.status(400).send(
// \`Hata: ${err.message}. <a href="...">Geri</a>\`)` gibi ham HTML basıyordu.
// İki sorunu vardı:
//   1) Görsel tutarsızlık — kullanıcı çıplak beyaz ekranda tek satır metin görüyordu.
//   2) Güvenlik — err.message içinde kullanıcı girdisi olabiliyor (plaka, kurum adı,
//      dosya adı) ve ham HTML olarak basılıyordu. Artık EJS <%= %> escape ediyor.
//
// Kullanım:
//   renderError(res, { status: 400, message: err.message, backUrl: '/driver/profile' });

const DASHBOARD = '/dashboard';

/**
 * @param {object}  res                  Express response
 * @param {object}  opts
 * @param {number} [opts.status=400]     HTTP durum kodu (400/403/404/409/429/500)
 * @param {string}  opts.message         Kullanıcıya gösterilecek açıklama
 * @param {string} [opts.backUrl='/dashboard']  "Geri dön" butonunun hedefi
 * @param {string} [opts.backLabel]      Buton metni
 * @param {string} [opts.title]          Tarayıcı sekmesi başlığı
 */
function renderError(res, { status = 400, message, backUrl = DASHBOARD, backLabel, title } = {}) {
  // backUrl verilmediyse tek buton kalsın: "Geri dön" ile "Panele dön" aynı
  // yere giderse kullanıcıya iki özdeş seçenek göstermiş oluruz.
  const isDashboard = backUrl === DASHBOARD;

  return res.status(status).render('errors/message', {
    layout: 'layouts/main',
    hideChrome: true,                       // 404/500 ile aynı: menü/sidebar gizli
    title: title || 'Hata',
    status,
    message: message || 'Beklenmeyen bir durum oluştu.',
    backUrl,
    backLabel: backLabel || (isDashboard ? 'Panele dön' : 'Geri dön'),
    showDashboardLink: !isDashboard,
  });
}

module.exports = renderError;
