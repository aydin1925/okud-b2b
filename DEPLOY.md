# Filoskope — Canlıya Çıkış Rehberi

Sunucu adımlarının birebir komutları. Sırayla git; her adımın sonunda bir doğrulama var.

Varsayım: Ubuntu/Debian tabanlı bir VPS, Node 18+, MySQL/MariaDB, nginx.
Uygulama dizini örneklerde `/var/www/filoskope`.

---

## 1. Kod ve bağımlılıklar

```bash
cd /var/www
git clone <repo-url> filoskope
cd filoskope
npm ci --omit=dev          # package-lock.json'a sadık kurulum
```

`npm ci` yoksa `npm install --omit=dev`. `--omit=dev` nodemon'u kurmaz — canlıda gereksiz.

---

## 2. `.env` dosyası

`.env.example`'ı kopyala, sonra **her sırrı yeniden üret**. Geliştirmede kullandığın
değerleri canlıya taşıma.

```bash
cp .env.example .env
chmod 600 .env             # sadece sahibi okusun
```

Üç sırrı üret ve `.env`'e yapıştır:

```bash
node -e "console.log('SESSION_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"
node -e "console.log('CSRF_SECRET='    + require('crypto').randomBytes(32).toString('hex'))"
node -e "console.log('JWT_SECRET='     + require('crypto').randomBytes(32).toString('hex'))"
```

Doldurulması zorunlu olanlar:

| Değişken | Değer | Neden kritik |
|---|---|---|
| `NODE_ENV` | `production` | Secure cookie, sıkı rate limit, CORS kapanması, hata detayının gizlenmesi buna bağlı |
| `APP_URL` | `https://alanadi.com` | Doğrulama ve şifre sıfırlama maillerindeki linkler buradan üretilir. Boşsa `localhost:3000` yazar, kimse hesabını açamaz |
| `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | sunucudaki MySQL | MySQL 3306 dışındaysa `DB_PORT`'u yazmayı unutma |
| `SESSION_SECRET` / `CSRF_SECRET` | yukarıda ürettiklerin | İkisi de boşsa uygulama **başlamaz** (boot guard) |
| `MAIL_*` | Brevo prod bilgileri | 8. adım |
| `CORS_ORIGINS` | genelde boş bırak | Boş + production = `/api` dışarıya kapalı |

**Veritabanı kullanıcısı root olmasın.** Sadece kendi şemasına yetkili bir kullanıcı aç:

```sql
CREATE DATABASE filoskope_db CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
CREATE USER 'filoskope'@'localhost' IDENTIFIED BY '<guclu-parola>';
GRANT ALL PRIVILEGES ON filoskope_db.* TO 'filoskope'@'localhost';
FLUSH PRIVILEGES;
```

**`sql_mode`'u doğrula — `STRICT_TRANS_TABLES` açık olmalı:**

```sql
SELECT @@sql_mode;
```

Strict mode kapalıyken MySQL hatalı veriyi reddetmek yerine sessizce düzeltir:
geçersiz bir ENUM değeri `''` olur, uzun metin kırpılır, uygulama hiçbir hata
görmez. Yani bozuk veri fark edilmeden tabloya yazılır. Stok MariaDB kurulumunda
açık gelir; XAMPP'ta kapalıdır. Çıktıda yoksa `my.cnf`'e ekle:

```ini
[mysqld]
sql_mode = STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,NO_ENGINE_SUBSTITUTION
```

---

## 3. Veritabanı şeması

```bash
npm run migrate
```

Her migration'ın adını ve sonucunu basar. `_migrations` tablosu neyin uygulandığını
takip eder, tekrar çalıştırmak zararsızdır.

Doğrulama: `29 yeni migration uygulandı` (ilk kurulumda) ya da `Yeni migration yok`.

> `scripts/seed-demo.js` **canlıda çalıştırılamaz** — `NODE_ENV=production` görünce
> kendini durdurur. Zaten tüm tabloları siler, sunum demosu içindir.

---

## 4. İlk süperadmin

Süperadmin olmadan hiç kimse belge onaylayamaz, yani sistem çalışmaz.

1. Uygulamayı ayağa kaldır (6. adım), tarayıcıdan normal şekilde **kayıt ol**.
2. Sunucuda o hesabı yükselt:

```bash
node scripts/make-superadmin.js senin@adresin.com
node scripts/make-superadmin.js --list      # doğrula
```

E-posta doğrulanmamışsa panelde uyarı bandı çıkar; script bunu söyler ve
işaretlemek için gereken SQL'i verir.

---

## 5. Saat dilimi

`server.js` süreç başında `TZ`'yi `Europe/Istanbul`'a sabitler, sunucu UTC olsa bile
belge süreleri ve gece taraması doğru çalışır. `.env`'de `TZ` varsa ona dokunulmaz.

Sunucunun kendi saatini de hizalamak iyi olur (loglar için):

```bash
sudo timedatectl set-timezone Europe/Istanbul
```

---

## 6. PM2 ile çalıştırma

`server.js` yakalanmamış bir hatada süreci bilerek düşürür; onu geri kaldıracak bir
yönetici şart.

```bash
npm install -g pm2
pm2 install pm2-logrotate              # yoksa loglar diski doldurur
mkdir -p logs

pm2 start ecosystem.config.js --env production
pm2 save
pm2 startup                            # çıktısındaki komutu sudo ile çalıştır
```

Doğrulama:

```bash
pm2 status                             # status: online
pm2 logs filoskope --lines 30          # "Sunucu http://localhost:3000 ..." + cron satırı
curl -s localhost:3000/health          # {"status":"ok","uptime":N}
```

> `ecosystem.config.js` bilerek **tek instance**. Cluster moduna geçersen
> `jobs/documentExpiryJob.js` her süreçte ayrı zamanlayıcı kurar ve gece taraması
> kaç instance varsa o kadar kez çalışır — herkese kopya bildirim gider.

---

## 7. nginx + HTTPS

HTTPS olmadan oturum çerezi hiç gönderilmez (`secure: true`), yani kimse giriş
yapamaz. `app.set('trust proxy', 1)` kodda hazır.

`/etc/nginx/sites-available/filoskope`:

```nginx
server {
    listen 80;
    server_name alanadi.com www.alanadi.com;

    client_max_body_size 6M;          # belge yükleme sınırı 5MB + pay

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;   # secure cookie bunu okuyor
        proxy_set_header Upgrade           $http_upgrade;
        proxy_set_header Connection        'upgrade';
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/filoskope /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d alanadi.com -d www.alanadi.com
```

Doğrulama: `https://alanadi.com` açılmalı, giriş yapıp sayfa yenilendiğinde oturum
düşmemeli (düşüyorsa `X-Forwarded-Proto` eksiktir).

---

## 8. Mail (Brevo)

Doğrulama ve şifre sıfırlama mailleri buna bağlı.

1. **Yeni SMTP anahtarı üret.** Geliştirmede kullanılan anahtar yakılmış sayılır,
   canlıda kullanma.
2. `.env` içindeki `MAIL_HOST / MAIL_PORT / MAIL_USER / MAIL_PASS / MAIL_FROM`
   değerlerini gir. `MAIL_FROM` kendi alan adın olmalı.
3. Brevo panelinde alan adını doğrula ve DNS'e **SPF + DKIM + DMARC** kayıtlarını ekle.
   Bunlar olmadan mailler spam'e düşer.
4. Brevo'da **IP kısıtlaması** varsa sunucunun IP'sini allowlist'e ekle.

```bash
node scripts/test-mail.js        # gerçek mail gönderir
```

Doğrulama: mail gelen kutusuna düşmeli (spam'e değil). Düşmüyorsa 3. adıma dön.

---

## 9. Yedekleme

`uploads/` git'te değil — ehliyet, sağlık raporu, adli sicil belgelerinin tek kopyası
sunucunun diskinde.

```bash
chmod +x scripts/backup.sh
sudo mkdir -p /var/backups/filoskope
crontab -e
```

```
30 2 * * * /var/www/filoskope/scripts/backup.sh >> /var/log/filoskope-backup.log 2>&1
```

Elle bir kez çalıştırıp doğrula:

```bash
./scripts/backup.sh
ls -lh /var/backups/filoskope
```

**Yedekleri sunucu dışına da kopyala** (rsync / S3 / başka makine). Aynı diskteki
yedek, disk arızasına karşı yedek değildir.

---

## 10. Çıkış öncesi son kontrol

- [ ] `curl -s https://alanadi.com/health` → `{"status":"ok",...}`
- [ ] Kayıt ol → doğrulama maili geldi → link çalıştı
- [ ] Şifremi unuttum → mail geldi → şifre değişti
- [ ] 5 kez yanlış şifre → hesap 15 dk kilitlendi, doğru şifre de kabul edilmiyor
- [ ] Giriş yap → sayfa yenile → oturum duruyor (HTTPS + trust proxy doğru)
- [ ] Belge yükle → süperadmin panelinden onayla → profil durumu değişti
- [ ] `pm2 status` → online; sunucuyu yeniden başlat → kendiliğinden kalkıyor
- [ ] `.env` dosyası `git status`'ta görünmüyor
- [ ] Yedek cron'u çalıştı, dosyalar yerinde
- [ ] `https://alanadi.com/gizlilik` açılıyor, `KVKK_CONTACT_EMAIL` gerçek adres
- [ ] **KVKK metinleri bir hukuk danışmanı tarafından incelendi** — taslaklar hazır
      ([KVKK_SAKLAMA_POLITIKASI.md](KVKK_SAKLAMA_POLITIKASI.md), `/gizlilik`,
      `DEFAULT_CONTRACT_TEMPLATES`), ama onaysız yayına alınmamalı: sağlık raporu ve
      adli sicil özel nitelikli kişisel veri, açık rıza gerektiriyor
- [ ] **Silme taleplerini kimin, nasıl, kaç günde karşılayacağı yazılı** — otomatik
      imha mekanizması henüz yok, KVKK başvuruya 30 gün cevap süresi getiriyor

---

## 11. Sonraki güncellemeler

```bash
cd /var/www/filoskope
git pull
npm ci --omit=dev
npm run migrate
pm2 reload filoskope
```

`pm2 reload`, `restart`'tan farklı olarak açık istekleri bitirmeye çalışır.

---

## Bilinen eksikler

- **CSP kapalı** (`server.js`, helmet yapılandırması). Sayfalarda inline script/style
  ve CDN bağımlılıkları var; doğru CSP için nonce altyapısı gerekiyor.
- **Test kapsamı dar.** Üç kritik iş kuralı test ediliyor (`npm test`); HTTP
  katmanı, yetki middleware'leri ve mail akışları test edilmiyor.
