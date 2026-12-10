# Filoskope

Kurumsal ulaşım ve belge denetim sistemi.

Servis taşımacılığında şoförlerin ve araçların zorunlu belgeleri (ehliyet, SRC,
psikoteknik, sağlık raporu, adli sicil, ruhsat, sigortalar, muayene, UKOME izni)
bugün WhatsApp gruplarında ve klasörlerde takip ediliyor. Süresi dolan bir belge
kimsenin haberi olmadan geçip gidiyor; sorumluluk hizmeti alan kurumda kalıyor.

Filoskope bu takibi merkezileştirir: belgeler bir kez yüklenir, doğrulanır, süresi
dolmadan önce otomatik uyarı gider, ve hizmet alan kurum karşı filonun uyumlu olup
olmadığını tek ekrandan görür.

> Canlıya alma adımları için → **[DEPLOY.md](DEPLOY.md)**

---

## Kimler kullanıyor

| Rol | Ne yapar |
|---|---|
| **Belge sahibi** (şoför / araç sahibi / hostes) | Belgelerini yükler, süresi dolmadan uyarı alır, davet koduyla bir filoya katılır |
| **Hizmet sağlayıcı kurum** (kooperatif, servis firması) | Kendi filosunu yönetir, davet kodu üretir, üyeleri duraklatır |
| **Hizmet alan kurum** (okul, fabrika) | Hangi belgeleri şart koştuğunu tanımlar, iş ortağı filonun uyumluluğunu izler |
| **Süperadmin** | Yüklenen belgeleri onaylar/reddeder, kurum başvurularını değerlendirir |

İki kurum arasındaki **iş ortaklığı**, hizmet alan tarafa yalnızca kapsama alınmış
üyeleri gösterir (`partnership_fleet_scopes`) — veri minimizasyonu.

---

## Teknoloji

- **Node.js 18+** / Express 5
- **EJS** + express-ejs-layouts (sunucu tarafı render)
- **MySQL / MariaDB** — `mysql2` havuzu, hazır ifadeler (prepared statements), 29 sürümlü migration
- **node-cron** — her gece 03:00 (Europe/Istanbul) belge süresi taraması
- Güvenlik: bcrypt, `csrf-csrf`, `express-rate-limit`, helmet, `express-mysql-session`, multer + sihirli bayt doğrulaması

---

## Kurulum (geliştirme)

```bash
git clone <repo-url> okud
cd okud
npm install

cp .env.example .env
```

`.env` içinde en az şunları doldur:

```bash
# Zorunlu — ikisi de boşsa uygulama başlamaz (boot guard)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # SESSION_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # CSRF_SECRET
```

Veritabanını kur ve çalıştır:

```bash
npm run migrate
npm run dev
```

`http://localhost:3000` açılır. Mail göndermek için `MAIL_*` değerleri gerekir;
boş bırakırsan kayıt/şifre sıfırlama akışları mail adımında hata verir.

---

## Komutlar

| Komut | Ne yapar |
|---|---|
| `npm run dev` | nodemon ile geliştirme sunucusu |
| `npm start` | üretim sunucusu (canlıda PM2 bunu çalıştırır) |
| `npm run migrate` | bekleyen migration'ları uygular, `_migrations` tablosuna yazar |
| `npm run scan` | gece taramasını elle tetikler (süresi dolan belgeler → bildirim) |
| `node scripts/make-superadmin.js <email>` | hesabı süperadmin yapar (`--revoke`, `--list`) |
| `./scripts/backup.sh` | Veritabanı dökümü (Linux, cron'a verilir — belgeler de DB'de) |
| `node scripts/migrate-uploads-to-db.js` | eski `uploads/` dosyalarını veritabanına taşır (tek seferlik) |
| `node scripts/make-demo-files.js` | demo için örnek belge PDF'lerini üretir (`demo-dosyalar/`, git'te değil) |
| `node scripts/seed-demo.js --yes` | **tüm veriyi siler**, demo senaryosunu kurar — önce üstteki komut çalışmalı |
| `npm test` | testleri koşar (çalışan bir MySQL gerekir) |
| `node scripts/test-mail.js` | SMTP ayarlarını gerçek mail göndererek sınar |

### Testler

`node:test` (Node'un yerleşik runner'ı) — ek bağımlılık yok.

```bash
npm test
```

Testler **ayrı bir veritabanında** çalışır: `<DB_NAME>_test`. Veritabanını kendisi
oluşturur, migration'ları uygular, her testten önce tabloları boşaltır. Ad `_test`
ile bitmiyorsa çalışmayı reddeder — geliştirme verisi hiçbir koşulda silinmez.

Kapsanan üç kural (üçü de sessizce bozulursa pahalıya mal olur):

| Dosya | Kural |
|---|---|
| `tests/document-completeness.test.js` | Profil, gerekli tüm belgeler onaylı ve geçerli olmadıkça aktifleşmez |
| `tests/otp-race.test.js` | Davet kodu en fazla bir kez tüketilir; başarısız tüketim iz bırakmaz |
| `tests/partnership-scope.test.js` | İş ortaklığı kapsamı bir dahil etme listesidir (veri minimizasyonu) |

---

## Mimari

İstek akışı tek yönlü: **route → controller → service → model**

```
server.js          Tek bağlama noktası: mount prefix'leri, middleware zincirleri, cron kaydı
routes/     (19)   URL → controller eşlemesi. Yetki kontrolü burada değil, server.js'te
controllers/(25)   HTTP'yi bilir: req'ten veri alır, service'i çağırır, render/redirect eder
services/   (26)   İş kuralları. req/res GÖRMEZ — bu yüzden web, API ve cron aynı servisi çağırabilir
models/     (21)   Sadece SQL. İş kuralı içermez
middlewares/(12)   Kimlik, rol, kurum tipi kontrolleri + şablon değişkenleri
views/      (55)   EJS şablonları
jobs/        (1)   Zamanlanmış görevler (belge süresi taraması)
utils/       (6)   Sabitler, OTP üretimi, parola politikası, HTML escape, hata sayfası
migrations/ (29)   Sürümlü şema değişiklikleri
```

İki kural: **controller'da SQL yok, model'de iş kuralı yok.**

### Bilmen gereken davranışlar

- **Profil ancak tüm belgeleri tamamsa aktif olur.** `recomputeStatus`, 7 şoför ve
  5 araç belge türünün hepsinin yüklü, onaylı ve süresi geçmemiş olmasını arar.
  Biri eksikse profil `pending_docs` kalır ve filoya katılamaz.
- **Süresiz belgeler var** — ruhsat, diploma, hayat boyu öğrenim son kullanma tarihi istemez.
- **Sözleşmeler anlık olarak kopyalanır** (`title_snapshot`, `content_snapshot`), böylece
  şablon sonradan değişse de geçmiş kabuller olduğu gibi kalır.
- **Davet kodları** 8 karakter, 10 dakika geçerli, `crypto.randomInt` ile üretilir.
  Tüketimi yarış koşullarına karşı korumalı (`UPDATE ... WHERE status='pending'` + `affectedRows`).
- **Giriş kilidi:** 5 ardışık hatalı denemede hesap 15 dakika kilitlenir, süre
  kendiliğinden dolar.
- **PM2'de cluster moduna geçme** — cron her süreçte ayrı kurulur, bildirimler çoğalır.
  Ayrıntı: [ecosystem.config.js](ecosystem.config.js)

---

## Bilinen eksikler

- CSP kapalı (satır içi script'ler ve CDN bağımlılıkları yüzünden) — `server.js`
- Test kapsamı dar: yalnızca üç kritik iş kuralı (yukarı bak), HTTP katmanı test edilmiyor
- `cdn.tailwindcss.com` kullanılıyor; Tailwind bu CDN'i üretim için önermiyor
- KVKK metinleri taslak halinde ([KVKK_SAKLAMA_POLITIKASI.md](KVKK_SAKLAMA_POLITIKASI.md), `/gizlilik`) — hukuki inceleme bekliyor
- Saklama süresi dolan verileri silen otomatik bir mekanizma yok; soft delete KVKK anlamında imha sayılmıyor

---

## Lisans

ISC — Aydın Şahin
