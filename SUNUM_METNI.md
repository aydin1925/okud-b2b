# Filoskope — Staj Sunumu Konuşma Metni

Toplam süre: 15 dakika

| Dakika | Bölüm |
|---|---|
| 0:00–1:30 | Giriş + Problem |
| 1:30–4:30 | Çözüm + Teknoloji/Mimari |
| 4:30–11:30 | Demo (5 adım) |
| 11:30–12:30 | Yol haritası + Kazanımlar |
| 12:30–15:00 | Soru-cevap + istenen kodun gösterilmesi |

---

## 1. Giriş ve Problem

*(~1 dk 25 sn)*

Ben Aydın Şahin. Stajımı Harran Üniversitesi TÜBİTAK Milli Teknoloji Atölyesi'nde, 40 iş günü boyunca tamamladım. Bu süre içinde geliştirdiğim proje, servis taşımacılığında şoför, araç ve belge denetimini dijitalleştiren bir web uygulaması. Adı Filoskope.

Teknik tarafa geçmeden önce, kısaca böyle bir şeye neden ihtiyaç duyulduğundan başlamak istiyorum.

Türkiye'de okul ve personel servis taşımacılığı, yetkili firmaların yanında büyük ölçüde denetim dışı araçlarla da yürüyor. Sektörde buna korsan taşımacılık deniyor: servis izni olmayan bir araç, ya da güncel SRC belgesi, psikoteknik raporu bulunmayan bir sürücü, bir okulun veya fabrikanın personelini taşıyabiliyor.

Bunun önündeki tek engel belge denetimi. Ama bugün bu denetim hâlâ kâğıtla yürüyor. Taşımacı firma, şoförlerinin ehliyetini ve SRC'sini, araçların ruhsatını ve muayenesini fotokopi olarak teslim ediyor; hizmeti alan kurum bunları bir klasöre ya da Excel tablosuna işliyor. Belgelerin ne zaman süresinin dolacağını ise kimse takip etmiyor.

Sonuç şu: süresi dolmuş bir belgeyle yola çıkan araçta kaza olduğunda, hukuki sorumluluk hizmeti alan kurumun üzerinde kalıyor. Çoğu zaman da kurum, belgenin dolduğunu hiç bilmeden.

---

## 2. Çözüm

*(~1 dk 50 sn)*

Filoskope bu denetimi tek bir sistem üzerine taşıyor. Sistemde dört taraf var.

Birincisi **belge sahibi**: şoför, ya da kendi aracının sahibi olan esnaf. Ehliyetini, SRC'sini, aracının ruhsatını ve muayenesini sisteme kendisi yüklüyor. Burada önemli bir nokta var: bu kişinin sistemi kullanmak için herhangi bir firmaya bağlı olması gerekmiyor. Hiçbir filoya katılmadan, yalnızca kendi belgelerini takip etmek için de kullanabiliyor; süresi dolmaya yaklaşan her belge için bildirim alıyor. Yani sistem, bireysel kullanıcıya tek başına da fayda sağlıyor.

İkincisi **sağlayıcı firma**: taşımacılığı fiilen yapan kooperatif ya da taşeron. Şoförlerini, araçlarını ve hosteslerini kendi filosuna kaydediyor.

Üçüncüsü **alıcı firma**: hizmeti satın alan okul ya da fabrika. Çalışacağı taşımacı firmadan hangi belgeleri istediğini kendisi tanımlıyor.

Dördüncüsü **sistem yöneticisi**: yüklenen belgeleri inceleyip onaylayan ya da reddeden taraf. Sisteme giren hiçbir belge, doğrulanmadan geçerli sayılmıyor.

Taraflar şöyle birleşiyor: şoför ya da araç sahibi, firmanın ürettiği tek kullanımlık bir davet kodu ile bir filoya katılıyor; bunu yaparken KVKK aydınlatma metnini ve sözleşmeyi onaylıyor. Belgeleri zaten sistemde olduğu için firma bunları anında görüyor. Sonrası otomatik: sistem her belgenin bitiş tarihini takip ediyor, süresi dolmaya yaklaşanlar için hem belge sahibine hem firmaya bildirim üretiyor. Bir belge geçerliliğini yitirdiğinde, ilgili şoför ya da araç otomatik olarak uygun olmayan duruma düşüyor.

Böylece alıcı firma, çalıştığı filonun o anki durumunu ekrandan görebiliyor.

---

## 3. Teknoloji ve Mimari

*(~1 dk 20 sn — ekranda klasör yapısı açık)*

Teknik tarafa gelirsek, projeyi Node.js ve Express.js ile yazdım. Arayüz için ayrı bir frontend çerçevesi kullanmadım, sayfaları EJS ile sunucu tarafında ürettim; 40 iş günüm vardı, tek kod tabanıyla ilerlemek istedim. Veritabanı olarak da MySQL kullandım.

Mimari olarak katmanlı bir yapı kurdum. Bir istek sırayla dört katmandan geçiyor: routes adresi karşılıyor, controller sadece istek ve yanıtla ilgileniyor, iş kuralları service katmanında duruyor, SQL ise yalnızca modelde. Kendime koyduğum kural şu: controller'da SQL yok, modelde iş kuralı yok. Faydasını şurada görüyorum — web arayüzünün yanında bir de JSON API katmanı var, ikisi de aynı servisleri kullanıyor. Yani iş kuralı tek bir yerde duruyor.

Veritabanı şemasını elle değil, 28 migration dosyasıyla yönetiyorum. Güvenlik tarafında bcrypt ile şifre saklama, CSRF koruması, istek sınırlama, güvenlik başlıkları ve yüklenen dosyaların imzasından doğrulanması var. Belge süre takibi de node-cron ile her gün kendi kendine çalışıyor.

Şunu da belirtmek isterim: geliştirme sürecinde yapay zekâ araçlarından, özellikle Claude'dan yardım aldım. Daha çok tekrar eden kod parçalarında, hata ayıklamada ve yazdığım kodu gözden geçirmede kullandım. Ama veri modeli, katmanların nasıl ayrılacağı ve iş akışlarının nasıl çalışacağına dair kararlar benim kararlarımdı.

Toplamda 21 model, 26 servis, 24 controller ve 12 ara katman var. İsterseniz sunum sonunda bunlardan istediğiniz birini açıp gösterebilirim.

---

## 4. Demo Senaryosu

*(~9 dk — süre sıkışırsa 2. adımdaki "kasten reddetme" kısmı atlanabilir, 30 sn kazandırır)*

**Amaç:** Bir şoförün belgesi hiç kâğıda dönüşmeden sisteme giriyor, doğrulanıyor, bir firmaya açılıyor ve süresi dolmadan önce kendiliğinden haber veriyor.

### Taraflar

| Rol | Ad | Hesap |
|---|---|---|
| Sistem yöneticisi | Sistem Yöneticisi | `admin@filoskope.com` |
| Sağlayıcı firma | Urfa Öz Servis Kooperatifi | `info@urfaozservis.com` |
| Alıcı firma | Özel Harran Koleji | `bilgi@harrankoleji.com` |
| Esnaf şoför (baş rol) | Mehmet Demir — 63 ABC 123 | `mehmet.demir@gmail.com` |
| Filoda zaten olan şoför | Ali Yılmaz | `ali.yilmaz@gmail.com` |

Tüm hesaplar seed sırasında **doğrulanmış** olarak oluşturulacak (doğrulama uyarı şeridi ekranda çıkmasın diye). Demoda "doğrulama linki gönder" ve "şifremi unuttum" butonlarına dokunulmayacak.

### Demo başlamadan hazır duracaklar

- Veritabanı temizlenmiş, yalnızca bu veriler var
- İki firma kayıtlı ve aktif
- İkisi arasında aktif iş ortaklığı kurulmuş
- Ali Yılmaz ve aracı bu ortaklığın **filo kapsamına** eklenmiş (alıcı firma ancak kapsamdakileri görebiliyor)
- Harran Koleji'nin belge gereksinimleri tanımlı: ehliyet, SRC, ruhsat, muayene
- Ali Yılmaz filoda, 12 belgesinin hepsi onaylı — **SRC'si bugün + 5 gün** sonra doluyor
- Mehmet Demir'in hesabı, şoför profili ve araç profili var; **8 belgesi onaylı**, demoda yükleyeceği 4 belge (ehliyet, SRC, ruhsat, muayene) eksik; hiçbir filoya bağlı değil

> Not: sistem profili "uygun" saymak için 7 şoför ve 5 araç belgesinin **tamamını** istiyor (`DriverProfileService.recomputeStatus`). Bu yüzden Mehmet'in arka plan belgeleri hazır geliyor, demoda yalnızca eksik dördü yükleniyor.
- Urfa Öz Servis için özel bir şoför sözleşmesi kaydedilmiş

Sunumda tek cümleyle geçilecek: *"İki firma ve aralarındaki iş ortaklığı önceden kurulmuş durumda, ben oradan devam ediyorum."*

### Adımlar

**1 — Mehmet belgelerini yüklüyor** · ~2 dk
Bireysel kullanıcı olarak giriş yapıyor; hiçbir firmaya bağlı değil. Şoför profiline **ehliyet** ve **SRC**, araç profiline **ruhsat** ve **muayene** yüklüyor.
→ Ruhsatı seçince tarih alanı kayboluyor, "bu belge süresizdir" yazısı çıkıyor. Söylenecek: *"ruhsatın süresi dolmadığı için sistem tarih istemiyor, muayenede istiyor."*
→ OCR cümlesi burada: *"tarihi şu an elle giriyorum."*
Profil durumu: **belge bekleniyor**.

**2 — Sistem yöneticisi onaylıyor** · ~1.5 dk
Admin paneline geçiş. Bekleyen belgeler listesinde Mehmet'in belgeleri duruyor. Biri açılıp inceleniyor. Bir tanesi **kasten reddedilip** sonucu gösteriliyor, sonra onaylanıyor. Hepsi onaylanınca profil otomatik **uygun** duruma geçiyor.

**3 — Urfa Öz Servis davet kodu üretiyor** · ~1 dk
Sağlayıcı firma hesabına geçiş. **"Şoför + araç"** tipinde davet — tek kod hem şoförü hem aracı bağlıyor. 8 karakterlik kod, 10 dakika geçerli.
→ Menü bir kez gösterilip geçilecek: *"Bu menüdeki her başlık ayrı bir modül."*

**4 — Mehmet kodu kullanıyor** · ~2 dk
Kod giriliyor. Önizleme hangi firmaya katılacağını gösteriyor. KVKK aydınlatma metni ve sözleşme onaylanıyor — firmanın özel sözleşmesi çıkıyor. Tek işlemde hem şoför hem araç filoya giriyor.
Sonra sağlayıcı firma, Mehmet'i **Harran Koleji ortaklığının filo kapsamına** ekliyor (`/company/partnerships/1/fleet-scope`). Ali zaten kapsamda.
→ Mesaj: filoya katılmak ile bir müşteriye gösterilmek ayrı şeyler. Veri minimizasyonu.

Ardından alıcı firma hesabına geçiliyor. **Okul isim listesi görmüyor**, uyum özeti görüyor: "2/2 uygun". Sonra yönetici hesabından Mehmet'in SRC'si reddedilip okulun ekranı tazeleniyor — Mehmet adıyla ve sebebiyle beliriyor ("SRC Belgesi reddedildi"). Sonra tekrar onaylanıyor.
→ Mesaj: okul, sorunu kimse haber vermeden kendi ekranından öğreniyor. *(Süre sıkışırsa bu red-göster-onayla üçlüsü atlanabilir, 40 sn kazandırır.)*

**5 — Süre takibi çalışıyor** · ~1.5 dk
Terminalde `npm run scan`. Ali Yılmaz'ın SRC'si 5 gün sonra dolduğu için 7 günlük eşik tetikleniyor, bildirim üretiliyor. Hem Ali'nin hem firmanın bildirim ekranında görünüyor. Komut **ikinci kez** çalıştırılıp mükerrer bildirim üretilmediği gösteriliyor.

**6 — Denetim kaydı** · ~40 sn
Admin panelinde denetim kaydı açılıyor. Demoda yapılan her işlem satır satır orada: belge onayı, red, davet üretimi, filoya katılma, sözleşme onayı. Hem göstermediğim bir modülü gösteriyor, hem demoyu özetliyor.

### Demo konuşma metni

Köşeli parantezler yapılacak işlem, alıntılar söylenecek sözler.

#### 1 · Mehmet belgelerini yüklüyor

**[Mehmet Demir olarak giriş]**
> Sisteme Mehmet Demir olarak giriyorum. Mehmet kendi minibüsünün sahibi olan bir esnaf şoför. Dikkat ederseniz panelinde "henüz bir kurumda yoksun" yazıyor — yani hiçbir taşımacı firmaya bağlı değil. Buna rağmen sistemi kullanabiliyor, çünkü belge takibi bireysel olarak da işe yarıyor.

**[Şoför profiline git]**
> Şoför profilinde sistemin istediği yedi belge listeleniyor. Mehmet bunların beşini daha önce yüklemiş, onaylanmış da. Ama profilin durumu hâlâ "belge bekleniyor" — çünkü sistem belgelerin tamamı tamamlanmadan profili uygun saymıyor. Eksik olan ehliyet ve SRC'sini şimdi yüklüyorum.

**[Ehliyeti yükle]**
> Ehliyetini yüklüyorum. Belge türünü seçiyorum, son geçerlilik tarihini giriyorum. Buraya bir not düşmek istiyorum: tarihi şu an kullanıcı elle giriyor. Sistemin en zayıf halkası burası, sunumun sonunda buna döneceğim.

**[SRC'yi yükle · araç profiline geç · ruhsatı seç]**
> SRC belgesini de aynı şekilde yüklüyorum. Şimdi aracına geçiyorum; burada da sigortaları yüklü, ruhsatı ve muayenesi eksik. Ruhsatı seçtiğimde tarih alanının kaybolduğunu göreceksiniz — çünkü ruhsatın süresi dolmaz. Sistem belge türüne göre davranıyor.

**[Muayeneyi yükle]**
> Muayene raporunda tarih tekrar çıkıyor, onu giriyorum. Şu an dört belge de sistemde, ama hiçbiri geçerli sayılmıyor. Hepsi onay bekliyor.

#### 2 · Sistem yöneticisi onaylıyor

**[Admin hesabına geç]**
> Sistem yöneticisi hesabına geçiyorum. Belge onayları bölümünde dört bekleyen belge var.

**[Bir belgeyi aç]**
> Belgeyi açıyorum. Yüklenen dosyayı doğrudan burada görebiliyorum; beyan edilen tarihle belgenin üstündeki tarih uyuşuyor mu diye bakıyorum.

**[Birini reddet]**
> Bir tanesini bilerek reddedeyim ki ne olduğunu görelim. Red sebebini yazıyorum. Belge "reddedildi" durumuna düştü, şoförün profili hâlâ eksik.

**[Hepsini onayla]**
> Şimdi hepsini onaylıyorum. Dördü de onaylandığı anda — buraya dikkat — şoför profilinin durumu kendiliğinden "uygun"a döndü. Bunu ben elle yapmadım; bir belge onaylandığında profilin durumu yeniden hesaplanıyor.

#### 3 · Firma davet kodu üretiyor

**[Urfa Öz Servis hesabına geç]**
> Taşımacı firmaya geçiyorum: Urfa Öz Servis Kooperatifi. Bu firmanın Harran Koleji ile aktif bir iş ortaklığı önceden kurulmuş durumda, ben oradan devam ediyorum.

**[Menüyü işaret et]**
> Soldaki menüye bir saniye dikkatinizi çekeyim: filo, iş ortaklıkları, sözleşmeler, belge gereksinimleri, hostesler. Her biri ayrı bir modül. Ben bugün sadece filo ve belge akışını göstereceğim.

**[Davet oluştur]**
> Mehmet'i filoya almak için davet kodu üretiyorum. Üç seçenek var: sadece şoför, sadece araç, ya da şoför ve araç birlikte. Mehmet kendi aracının sahibi olduğu için üçüncüsünü seçiyorum — tek kod, hem şoförünü hem aracını bağlayacak.

**[Kod çıkar]**
> Sekiz karakterlik kod çıktı, on dakika geçerli. Karakter kümesinden birbirine benzeyen harfleri çıkardım — sıfır ile O, bir ile I gibi — çünkü bu kod çoğu zaman telefonda sözlü okunuyor.

#### 4 · Mehmet kodu kullanıyor

**[Mehmet'e dön · kodu gir]**
> Mehmet'e dönüyorum ve kodu giriyorum.

**[Önizleme ekranı]**
> Önce bir önizleme çıkıyor: hangi firmaya katılacağını, neyin bağlanacağını gösteriyor. Kod doğru olsa bile kullanıcı ne yaptığını görmeden onay vermiyor.

**[KVKK + sözleşme onayı]**
> Altında KVKK aydınlatma metni ve hizmet sözleşmesi var. Bu sözleşme firmanın kendi yazdığı metin — sistemde varsayılan bir şablon var ama her firma kendi metnini tanımlayabiliyor, burada tanımlanmış olanı görüyorsunuz. Onaylıyorum.

**[Katılım gerçekleşir]**
> Tek işlemde hem şoför hem araç filoya girdi. Arka tarafı önemli: dört ayrı tabloya yazılıyor — iki bağlantı kaydı ve iki sözleşme onayı. Hepsi tek bir veritabanı işlemi içinde, biri başarısız olursa hiçbiri yazılmıyor.

**[Firma paneline dön]**
> Firmaya dönüyorum. Mehmet ve aracı filoda, belgeleri onaylı.

**[İş ortaklıkları → Harran Koleji → filo kapsamı]**
> Ama burada önemli bir ayrım var. Mehmet kooperatifin filosuna katıldı, bu onun otomatik olarak okula gösterileceği anlamına gelmiyor. Kooperatif her müşterisi için ayrı ayrı seçiyor: "bu okula hangi şoförümü ve hangi aracımı göstereceğim." Kırk şoförü olan bir kooperatifte okul, sadece kendi servisine çıkanları görüyor — diğerlerinin kişisel verisine hiç erişmiyor.
>
> Harran Koleji ortaklığının filo kapsamına giriyorum. Ali Yılmaz zaten dahilmiş, Mehmet'i de ekliyorum ve kaydediyorum.

**[Alıcı firma hesabına geç → iş ortaklığı detayı]**
> Harran Koleji'nin ekranına bakıyorum. Burada dikkatinizi çekmek istediğim bir tasarım kararı var: okul karşısında bir personel listesi görmüyor. Gördüğü şey şu — "şoförler iki kişi, ikisi de uygun; araçlar iki tane, ikisi de uygun." İsim, kimlik, telefon yok. Okulun ihtiyacı olan bilgi zaten bu: bir sorun var mı, yok mu.

**[Yönetici hesabına geç → Mehmet'in bir belgesini reddet]**
> Peki bir sorun çıkarsa? Yönetici hesabına dönüp Mehmet'in SRC belgesini reddediyorum — diyelim ki belge okunmuyordu.

**[Okulun ekranını tazele]**
> Okulun ekranına geri dönüyorum. Şimdi Mehmet Demir burada görünüyor, yanında da sebebi: "SRC belgesi reddedildi." Yani okul, kendisine hizmet veren bir şoförün belgesinde sorun çıktığını, kimse haber vermeden, kendi ekranından öğreniyor. Sorun olmadığında isim görmüyor, sorun olduğunda tam olarak kimi ve neyi görmesi gerekiyorsa onu görüyor.

**[Belgeyi tekrar onayla]**
> Belgeyi tekrar onaylıyorum, okulun ekranı yeniden temize dönüyor.

#### 5 · Süre takibi

**[Terminale geç]**
> Şimdi sistemin kendi kendine çalışan kısmına geliyorum. Bu iş normalde her gece saat üçte otomatik çalışıyor, ben elle tetikleyeceğim.

**[`npm run scan`]**
> Taramayı başlatıyorum. Filodaki belgeleri tek tek kontrol ediyor. Ali Yılmaz diye bir şoför var, firmada zaten kayıtlıydı; SRC belgesinin bitmesine beş gün kalmış.

**[Sonuç · bildirim ekranları]**
> Bir uyarı üretti. Sistem yedi, on, yirmi ve otuz gün kala uyarıyor; beş gün kaldığı için en acil eşik devreye girdi. Bildirim iki yere birden gitti: hem Ali'nin kendi ekranına, hem firmanın yöneticisine.

**[Komutu ikinci kez çalıştır]**
> Komutu bir kez daha çalıştırıyorum. Dikkat edin, yeni bildirim üretmedi. Çünkü sistem her belge, her eşik ve her kullanıcı için daha önce bildirim gönderilip gönderilmediğine bakıyor. Yoksa kullanıcı her gün aynı uyarıyı alırdı.

#### 6 · Denetim kaydı

**[Admin · denetim izleri]**
> Son olarak denetim kaydına bakalım. Az önce yaptığımız her şey burada duruyor: girişler, belge onayı, reddetme, davet oluşturma, filoya katılma, sözleşme onayı. Kim, ne zaman, neyi yapmış — hepsi kayıtlı. Belge denetimi yapan bir sistemde, sistemin kendisinin de denetlenebilir olması gerekiyor.

### Demo sonu — kapsam cümlesi (~25 sn)

> "Demoda göstermediğim ama sistemde çalışan modüller de var: filo üyesini geçici olarak duraklatma, iş ortaklığını feshetme, şoförün kimlik bilgisi gibi hassas alanları değiştirmek istediğinde yönetici onayına düşen talep akışı, firma onay merkezi, denetim kaydı ve mobil tarafa açılmak için yazdığım JSON API katmanı. İstediğiniz birini sonunda açabilirim."

### Demo öncesi çalıştırılacaklar

Sunumdan hemen önce, veriyi senaryo başlangıcına döndürmek için:

```
node scripts/seed-demo.js --yes
```

Bu komut her şeyi sıfırlayıp yeniden kurar: 5 hesap, 2 firma, iş ortaklığı, belge gereksinimleri, özel sözleşme, Ali Yılmaz'ın onaylı belgeleri (SRC = bugün + 5 gün), Mehmet'in boş profilleri. Bildirim tablosu da boş gelir, yani 5. adımdaki tarama temiz çalışır.

Sunucuyu başlatmak için: `npm run dev`

### Hesaplar — şifre hepsinde `123456`

| E-posta | Kim |
|---|---|
| `admin@filoskope.com` | Sistem yöneticisi |
| `info@urfaozservis.com` | Hasan Çelik · Urfa Öz Servis (sağlayıcı) |
| `bilgi@harrankoleji.com` | Zeynep Arslan · Özel Harran Koleji (alıcı) |
| `mehmet.demir@gmail.com` | Mehmet Demir · demoda baş rol |
| `ali.yilmaz@gmail.com` | Ali Yılmaz · filoda, SRC'si doluyor |

### Yüklenecek dosyalar

`demo-dosyalar/` klasöründe: `ehliyet.pdf`, `src.pdf`, `ruhsat.pdf`, `muayene.pdf`

### Kalanlar

- Form metinleri bir not dosyasında — demoda yazmak yerine yapıştır
- Sekmeler önceden açık: duraklatma/devam, denetim kaydı, hassas alan talebi, yönetici istatistik paneli
- `npm run dev` çalışır durumda, sahnede başlatma

---

## 5. Yol Haritası ve Kazanımlar

*(~1 dk 30 sn)*

Son olarak bundan sonrası için planıma değinmek istiyorum.

En başta yapay zekâ ile belge okuma var. Şu an belgenin son geçerlilik tarihini kullanıcı elle giriyor; sistemin tek zayıf halkası burası, yanlış da yazılabilir. Planım, yükleme anında belgeyi OCR'dan geçirip tarihi, belge türünü ve plakayı otomatik okumak, sonra da profildeki bilgiyle karşılaştırmak. Uyuşmayan bir belge yöneticiye şüpheli olarak düşer.

Bunun ikinci bir faydası var: sistem büyüdüğünde onay tamamen insana bağlı kalırsa orada bir darboğaz oluşur. OCR o yükü bütün belgelerden sadece şüpheli olanlara indiriyor.

Bunu MVP'ye bilerek koymadım. Önce uçtan uca çalışan bir akış istedim, ve OCR hiçbir zaman yüzde yüz doğru olmadığı için zaten bir insan onayı adımı gerekiyor — o adım sistemde hazır duruyor. Yani eklendiğinde mimari değişmiyor.

Sonrasında mobil uygulama var, Flutter ile prototipini daha önce yazmıştım. Daha uzun vadede belgeyi resmî kaynaktan, e-Devlet ya da UKOME üzerinden doğrudan sorgulamak; ve aynı yapıyı kargo, taksi, ambulans gibi başka filolara açmak.

Staj tarafında benim için en önemli kazanım şu oldu: bir projeyi bitirmek her özelliği eklemek değil, neyi dışarıda bırakacağına karar vermekmiş. Kapsamı daraltmayı öğrendiğim anda proje ilerlemeye başladı.

Dinlediğiniz için teşekkür ederim, sorularınızı alabilirim.

---

## Soru-cevap için hazır cevaplar

**"Onayı kim yapacak, sistem büyüyünce yetişemez?"**
Haklısınız, şu anda tek bir sistem yöneticisi rolü var ve onay tamamen insana bağlı. Üç aşamada çözülmesi gerekiyor. Birincisi onaylayan tarafın çoğaltılması — belge denetimi için ayrı bir rol tanımlamak; yetkilendirme middleware katmanında toplandığı için bu mimariyi değiştirmeyen bir ekleme. İkincisi OCR ile otomatik ön kontrol; uyuşanlar doğrudan geçer, insan yalnızca uyuşmayanlara bakar. Üçüncüsü uzun vadede e-Devlet veya UKOME'den doğrudan sorgulama — o noktada manuel onay ihtiyacı tamamen kalkıyor.

**"Bu projenin ne kadarı senin?"**
Problemi tanımlamak, veri modelini kurmak, katmanları ayırmak ve parçaları birbirine bağlamak benim işimdi. Yapay zekâ bana hız kazandırdı ama neyi neden yaptığımı sorabileceğiniz her yerde cevabım var.

**"Mimariyi anlat"**
Her katman sadece bir alttakini çağırıyor, ters yön yok. Controller HTTP'yi biliyor ama kuralı bilmiyor; servis kuralı biliyor ama HTTP'yi bilmiyor; model sadece SQL yazıyor. Bu ayrım sayesinde aynı servisi web arayüzü de, JSON API de, gece çalışan cron da çağırabiliyor. Hepsini birleştiren tek dosya `server.js`.

### Kod istenirse nereye gidilecek

| Soru | Dosya |
|---|---|
| Şifreler nasıl saklanıyor? | `services/AuthService.js` |
| Veritabanı bağlantısı? | `config/db.js` |
| SQL injection'a karşı? | herhangi bir model — prepared statement |
| Davet kodu nasıl üretiliyor? | `utils/otp.js`, `utils/constants.js` |
| Transaction kullandın mı? | `models/FleetConnectionModel.js:99` |
| Dosya yükleme güvenliği? | `config/upload.js` |
| CSRF / rate limit? | `config/csrf.js`, `config/rateLimit.js` |
| Yetkilendirme? | `middlewares/requireAuth.js`, `requireSuperAdmin.js` |
| Zamanlanmış iş? | `jobs/documentExpiryJob.js` |
| Veritabanı şeması? | `migrations/` |
