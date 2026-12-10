# Hostinger'da yayına alma

Hostinger'ın **yönetilen Node.js** ortamı için (hPanel → Web Apps).
Kendi sunucuna (VPS) kuracaksan bunu değil [DEPLOY.md](DEPLOY.md)'yi kullan.

## Bu ortamın iki kuralı

Hostinger'ın Node.js ortamı **durumsuz** uygulamalar için tasarlanmış. Bu
projeyi oraya koyarken iki şeyin farkında olman gerekiyor; ikisi de koda
yansıtıldı ama yapılandırmayı sen yapacaksın.

**1. Uygulama trafik yokken uyur.** Hostinger, bir süre istek gelmeyen süreci
durduruyor; ilk istekte yeniden başlatıyor. Gece 03:00'te siteye kimse
girmediği için uygulama içi zamanlayıcı (`node-cron`) hiç tetiklenmez — belge
süresi dolan şoförler uyarı almaz ve bu **hata vermeden** olur. Bu yüzden
tarama dışarıdan, hPanel cron'unun HTTP isteğiyle başlatılıyor (adım 6).

**2. Proje klasörü her deploy'da yeniden kurulur.** Çalışma anında yazılan
dosyalar kaybolur (Hostinger desteğinin yazılı cevabı). Bu yüzden belgeler
artık diske değil veritabanına yazılıyor (migration 031). `uploads/`
klasörüne hiçbir şey yazılmıyor.

---

## 1. Uygulamayı oluştur

hPanel → **Websites** → alan adın → **Web Apps** → yeni Node.js uygulaması.

- **Kaynak:** GitHub → `aydin1925/okud-b2b`. Depo private olduğu için
  Hostinger'a erişim izni vermen gerekecek. Her push otomatik deploy olur.
- **Node sürümü:** 22 (LTS)
- **Giriş dosyası:** `server.js`
- **Build komutu:** gerek yok (derlenen bir frontend yok)

## 2. Veritabanı

hPanel → **Databases** → **MySQL Databases** → yeni veritabanı ve kullanıcı.

Kullanıcı adı, veritabanı adı ve parolayı not al. Host genelde `localhost`.

## 3. Ortam değişkenleri

`.env` dosyası yüklemiyorsun — hPanel'in kendi ortam değişkeni ekranını
kullanıyorsun. [.env.example](.env.example)'daki her satırın karşılığını gir.

Bunlara özellikle dikkat:

| Değişken | Değer |
|---|---|
| `NODE_ENV` | `production` |
| `DB_HOST` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | 2. adımdaki bilgiler |
| `SESSION_SECRET` | yeni üret, geliştirmedekini kullanma |
| `JWT_SECRET` | yeni üret |
| `CRON_SECRET` | yeni üret — 6. adımda lazım |
| `APP_URL` | `https://alanadin.com` (sonunda `/` yok) |
| `MAIL_DRY_RUN` | **kaldır veya `false`** — yoksa hiç mail gitmez |
| `KVKK_CONTACT_EMAIL` | gerçek adres |
| `TZ` | `Europe/Istanbul` |

Sır üretmek için:

```
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## 4. Migration'ları çalıştır

Yönetilen ortamda komut satırın olmayabilir. En temiz yol, migration'ları
**kendi bilgisayarından** sunucudaki veritabanına karşı çalıştırmak:

1. hPanel → **Databases** → **Remote MySQL** → kendi IP'ni allowlist'e ekle.
2. Kendi makinendeki `.env`'i geçici olarak sunucunun bilgilerine çevir
   (`DB_HOST` artık `localhost` değil, Hostinger'ın verdiği host).
3. `npm run migrate`
4. `.env`'ini geri al ve **Remote MySQL erişimini kapat.**

Son adımı atlama: açık bırakılan uzak erişim, veritabanını internete
açık bırakmak demektir.

## 5. İlk süperadmin

Süperadmin olmadan kimse belge onaylayamaz. 4. adımdaki uzak bağlantı hâlâ
açıkken:

```
node scripts/make-superadmin.js senin@mailin.com
```

Hesabın önce uygulamada kayıtlı olmalı. Betik ne yaptığını yazar.

## 6. Gece taramasını kur

hPanel → alan adın → **Advanced** → **Cron Jobs** → **Create Cron Job**.

**Komut:**

```
curl -s -X POST -H "X-Cron-Secret: BURAYA_CRON_SECRET" https://alanadin.com/internal/cron/nightly
```

**Zamanlama:** `0 0 * * *`

> **Tuzak:** hPanel cron'u **UTC** çalışır. Türkiye saati UTC+3 olduğu için
> 03:00 İstanbul = **00:00 UTC**. `0 3 * * *` yazarsan tarama sabah 06:00'da
> çalışır.

**Çalıştığını doğrula.** Kurduktan sonraki gün:

```
curl -H "X-Cron-Secret: ..." https://alanadin.com/internal/cron/status
```

`lastRunAt` dolu olmalı. `null` ise cron tetiklenmiyor demektir — sessizce
çalışmayan bir zamanlayıcının en kötü yanı, çalışmadığının fark edilmemesi.
Bunu ilk hafta birkaç kez kontrol et.

## 7. Mail (Brevo)

[DEPLOY.md](DEPLOY.md)'nin 8. adımı aynen geçerli: Brevo SMTP bilgileri,
alan adı doğrulaması, DNS'e **SPF + DKIM + DMARC**.

**Yeni bir SMTP anahtarı üret.** Eskisi bir geliştirme sohbetinde paylaşıldı,
canlıda kullanılmamalı.

## 8. Çıkış öncesi kontrol

- [ ] `https://alanadin.com` açılıyor, HTTPS yeşil
- [ ] Kayıt → giriş → belge yükleme → yönetici onayı akışı uçtan uca çalışıyor
- [ ] Yüklenen belge görüntülenebiliyor (veritabanından geliyor)
- [ ] Doğrulama maili geliyor, spam'e düşmüyor
- [ ] `MAIL_DRY_RUN` kaldırıldı
- [ ] `/gizlilik` açılıyor, `KVKK_CONTACT_EMAIL` gerçek adres
- [ ] Remote MySQL erişimi kapatıldı
- [ ] `/internal/cron/status` anahtarsız **403** veriyor
- [ ] Ertesi gün `lastRunAt` dolu

---

## Bilmen gereken sınırlar

**Veritabanı boyutu.** Belgeler veritabanında durduğu için veritabanı,
yüklenen dosyalar kadar büyür. Hostinger web paketlerinde veritabanı başına
**3–6 GB** tavan var (paket sürümüne göre; kendi limitini hPanel → Details
altında görürsün) ve **tavan aşılırsa yazma izni askıya alınır** — yani
sistem durur.

Kabaca: belge başına ~1 MB, şoför başına 7 belge, araç başına 5 belge.
Birkaç yüz şoföre ulaştığında tavana yaklaşırsın.

İzlemek için:

```sql
SELECT ROUND(SUM(LENGTH(bytes))/1048576) AS mb FROM document_file_chunks;
```

Bu değer tavanın %70'ine geldiğinde taşınma vakti gelmiş demektir: ya daha
büyük bir pakete ya da VPS'e. VPS'te boyut sınırı yok ve `uploads/` klasörü
tekrar kullanılabilir hale gelir.

**Yedekleme.** [scripts/backup.sh](scripts/backup.sh) kabuk erişimi gerektirir;
yönetilen pakette çalışmayabilir. Belgeler artık veritabanında olduğu için
hPanel'in kendi veritabanı yedeği onları da kapsar — ama yedeğin gerçekten
alındığını ve **geri yüklenebildiğini** bir kez test et. Belgelerin başka
kopyası yok.
