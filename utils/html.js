// Sunucu tarafında HTML kaçışı.
// EJS'te <%= %> bunu kendisi yapar; bu helper EJS dışında elle HTML üreten
// yerler için (middleware'ler, rate limit handler'ları, hata yanıtları).

const ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

// Kullanıcı kontrolündeki bir değeri HTML gövdesine veya attribute'a basmadan önce çağır.
function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ENTITIES[c]);
}

module.exports = { escapeHtml };
