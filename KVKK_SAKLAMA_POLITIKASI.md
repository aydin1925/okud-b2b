# Kişisel Veri Saklama ve İmha Politikası

**Taslak — hukuki inceleme gerekiyor.** Bu belge, sistemin bugün fiilen ne yaptığını
ve ne yapması gerektiğini gösteren bir çalışma metnidir. Tablolardaki süreler
*önerilen* değerlerdir; kesin yasal süreler (özellikle karayolu taşımacılığı
mevzuatından doğanlar) bir hukuk danışmanıyla teyit edilmelidir.

> VERBİS'e kayıt yükümlülüğü doğduğunda bu politikanın yazılı ve yürürlükte olması gerekir.

İlgili metinler:
- Herkese açık aydınlatma metni: [views/legal/privacy.ejs](views/legal/privacy.ejs) → `/gizlilik`
- Filoya katılımda gösterilen kurum metinleri: [utils/constants.js](utils/constants.js) `DEFAULT_CONTRACT_TEMPLATES`

---

## 1. Kapsam

Bu politika, Filoskope platformunda işlenen tüm kişisel verileri kapsar.

**Rol dağılımı:** Belge verileri bakımından veri sorumlusu, belgeleri talep eden ve
filoyu yöneten **kurumdur**. Filoskope, bu verileri kurum adına saklayan **veri
işleyen** sıfatındadır. Platform hesap verileri (ad-soyad, e-posta, oturum kaydı)
bakımından veri sorumlusu Filoskope'tur.

---

## 2. İşlenen veri kategorileri

| Kategori | Nerede | Özel nitelikli mi |
|---|---|---|
| Hesap bilgileri (ad, soyad, e-posta, şifre özeti) | `users` | Hayır |
| Şoför kimlik bilgileri (T.C. no, doğum tarihi, telefon) | `driver_profiles` | Hayır |
| Araç bilgileri (plaka, şasi, teknik) | `vehicle_profiles` | Hayır |
| Ehliyet, SRC, mesleki yeterlilik, hayat boyu öğrenim | `documents` + `document_file_chunks` | Hayır |
| **Sağlık raporu, psikoteknik rapor** | `documents` + `document_file_chunks` | **Evet** (sağlık verisi) |
| **Adli sicil kaydı** | `documents` + `document_file_chunks` | **Evet** (ceza mahkûmiyeti) |
| Sözleşme ve rıza kabulleri (metin kopyasıyla) | `contract_acceptances` | Hayır |
| Denetim kayıtları (kim neyi onayladı/reddetti, IP) | `audit_logs` | Hayır |
| Oturum kayıtları | `sessions` | Hayır |
| Bildirimler | `notifications` | Hayır |

---

## 3. Saklama süreleri (önerilen)

| Veri | Süre | Gerekçe |
|---|---|---|
| **Sağlık raporu, psikoteknik, adli sicil** | Filo üyeliğinin bitiminden itibaren **en geç 6 ay** | Özel nitelikli veri; veri minimizasyonu gereği en kısa süre. Üyelik bitince işleme amacı ortadan kalkar |
| Diğer belgeler (ehliyet, SRC, ruhsat, sigorta...) | Üyelik bitiminden itibaren **2 yıl** | Hizmet dönemine ilişkin uyuşmazlıkta ispat |
| Şoför / araç profil bilgileri | Üyelik bitiminden itibaren **2 yıl** | Aynı |
| Sözleşme ve rıza kabulleri | **10 yıl** | Genel zamanaşımı (TBK m.146); rızanın varlığının ispatı |
| Denetim kayıtları (`audit_logs`) | **2 yıl** | Güvenlik incelemesi ve hesap verebilirlik |
| Hesap bilgileri | Hesap silinene kadar + **1 yıl** | Hesabın yeniden açılması ve kötüye kullanım incelemesi |
| Oturum kayıtları | **8 saat** (otomatik) | Teknik zorunluluk — `express-mysql-session` süresi dolanı kendiliğinden siler |
| Bildirimler | **1 yıl** | Operasyonel; kişisel veri içeriği sınırlı |

**Dikkat:** Özel nitelikli belgeler, diğer belgelerle aynı tabloda (`documents`)
duruyor. İmha mekanizması yazılırken bunların **ayrı ve daha kısa** bir süreyle
silinmesi gerekir — `document_type` alanına göre ayrıştırılabilir
(`health_report`, `psychotechnic`, `criminal_record`).

---

## 4. İmha yöntemleri

| Ortam | Yöntem |
|---|---|
| Veritabanı kaydı | Satırın `DELETE` ile silinmesi; ispat için gerekli ise kişiyi tanımlayan alanların anonimleştirilmesi |
| Yüklenen belge dosyası | Belge satırı silindiğinde baytlar da silinir (`document_file_chunks`, ON DELETE CASCADE) |
| Yedekler | Yedek saklama süresi dolduğunda silinir. Belgeler veritabanında olduğu için veritabanı yedeği onları da kapsar |
| Loglar | Rotasyon süresi dolduğunda silinir — `pm2-logrotate` |

**Soft delete imha değildir.** Sistemdeki `deleted_at` işaretlemesi kaydı kullanıcıdan
gizler, veriyi yok etmez. KVKK anlamında imha için kaydın ve dosyanın gerçekten
silinmesi gerekir.

---

## 5. Bugünkü durum — eksikler

Bu bölüm dürüst olmak için var: **politikanın gerektirdiği imha mekanizması henüz
yazılmadı.**

| Gereken | Durum |
|---|---|
| Süresi dolan belgelerin periyodik imhası | ❌ Yok. Hiçbir iş (job) saklama süresine göre silme yapmıyor |
| Belge satırı silindiğinde baytların da silinmesi | ✅ Var — ON DELETE CASCADE (migration 031). Ancak soft delete hâlâ imha değil: `deleted_at` işaretlenen kayıt silinmiyor |
| Özel nitelikli belgeler için ayrı/kısa süre | ❌ Yok. Tüm belgeler aynı muameleyi görüyor |
| İlgili kişinin silme talebini karşılayacak akış | ❌ Yok. Talep elle, veritabanından karşılanır |
| Açık rızanın geri alınması akışı | ❌ Yok. Kabul kaydı var, geri alma kaydı yok |
| Oturum kayıtlarının otomatik temizliği | ✅ Var — `express-mysql-session`, 15 dakikada bir |
| Yedeklerin süreli silinmesi | ✅ Var — `scripts/backup.sh`, 14 gün |
| Reddedilen yüklemenin temizliği | ✅ Var — `DocumentService.safeUnlink` |

**Canlıya çıkmadan önce asgari olarak:** silme taleplerini kimin, hangi sürede ve
nasıl karşılayacağı yazılı bir süreç olarak belirlenmeli (KVKK başvuruya 30 gün
içinde cevap zorunluluğu getiriyor). Otomatik imha işi (`jobs/dataRetentionJob.js`
gibi) canlı sonrasına bırakılabilir, ancak elle süreç o zamana kadar işlemelidir.

---

## 6. Periyodik imha

Mevzuat, imha süresi gelen verilerin **en geç 6 ayda bir** gözden geçirilmesini
öngörür. Otomatik iş yazılana kadar bu, takvime bağlanmış elle bir kontrol olarak
yürütülmelidir:

1. Üyeliği sona ermiş şoför ve araçları listele.
2. Özel nitelikli belgeleri (sağlık, psikoteknik, adli sicil) 6 ayı geçenlerden sil —
   satırı silmek yeterli: baytlar FK zinciriyle birlikte gider.
3. 2 yılı geçen diğer belgeleri aynı şekilde sil.
4. Yapılan imhayı tarih, kapsam ve sorumluyla birlikte kayda geç.

---

## 7. İlgili kişi başvuruları

Başvurular `/gizlilik` sayfasında belirtilen adrese iletilir
(`KVKK_CONTACT_EMAIL`). Belge verilerine ilişkin başvurularda ilgili kişi, veri
sorumlusu olan **kuruma** yönlendirilir.

Cevap süresi: en geç **30 gün**.
