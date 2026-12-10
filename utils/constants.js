// Sistem çapında belge tipi kataloğu. Kurumlar bu katalogdan seçim yaparak
// kendi belge gereksinim şablonlarını oluşturur. Yeni tip eklemek için:
//   1) Aşağıdaki DOCUMENT_TYPES'a slug ekle
//   2) DOCUMENT_TYPE_LABELS'a Türkçe etiket ekle
//   3) İlgili DRIVER_/VEHICLE_/HOSTESS_ listesine dahil et
// Not: TC Kimlik belge tipi olarak yok — kimlik bilgisi profil oluşturulurken
// (driver_profiles.national_id, hostess_profiles.national_id) doğrudan alınır.
const DOCUMENT_TYPES = {
  // Şoför belgeleri
  DRIVER_LICENSE:           'driver_license',
  SRC:                      'src',
  PSYCHOTECHNIC:            'psychotechnic',
  LIFELONG_LEARNING:        'lifelong_learning',
  VOCATIONAL_QUALIFICATION: 'vocational_qualification',
  HEALTH_REPORT:            'health_report',
  CRIMINAL_RECORD:          'criminal_record',

  // Araç belgeleri
  VEHICLE_REGISTRATION:     'vehicle_registration',
  TRAFFIC_INSURANCE:        'traffic_insurance',
  SEAT_INSURANCE:           'seat_insurance',
  INSPECTION_REPORT:        'inspection_report',
  UKOME_PERMIT:             'ukome_permit',

  // Hostes belgeleri (Alt-1b'de hostess_profile owner_type eklendikten sonra kullanılacak)
  DIPLOMA:                  'diploma',
};

const DOCUMENT_TYPE_LABELS = {
  // Şoför
  driver_license:           'Ehliyet',
  src:                      'SRC Belgesi',
  psychotechnic:            'Psikoteknik',
  lifelong_learning:        'Hayat Boyu Öğrenim Belgesi',
  vocational_qualification: 'Mesleki Yeterlilik',
  health_report:            'Sağlık Raporu',
  criminal_record:          'Sabıka Kaydı',

  // Araç
  vehicle_registration:     'Ruhsat',
  traffic_insurance:        'Karayolları (Trafik) Sigortası',
  seat_insurance:           'Koltuk Sigortası',
  inspection_report:        'Araç Muayene Raporu',
  ukome_permit:             'İzin Belgesi (UKOME)',

  // Hostes
  diploma:                  'Diploma',
};

// Şoför profili için seçilebilir belge tipleri (kurum bunlardan gereksinim listesi kurar)
const DRIVER_DOCUMENT_TYPES = [
  DOCUMENT_TYPES.DRIVER_LICENSE,
  DOCUMENT_TYPES.SRC,
  DOCUMENT_TYPES.PSYCHOTECHNIC,
  DOCUMENT_TYPES.LIFELONG_LEARNING,
  DOCUMENT_TYPES.VOCATIONAL_QUALIFICATION,
  DOCUMENT_TYPES.HEALTH_REPORT,
  DOCUMENT_TYPES.CRIMINAL_RECORD,
];

// Araç profili için seçilebilir belge tipleri
const VEHICLE_DOCUMENT_TYPES = [
  DOCUMENT_TYPES.VEHICLE_REGISTRATION,
  DOCUMENT_TYPES.TRAFFIC_INSURANCE,
  DOCUMENT_TYPES.SEAT_INSURANCE,
  DOCUMENT_TYPES.INSPECTION_REPORT,
  DOCUMENT_TYPES.UKOME_PERMIT,
];

// Hostes profili için seçilebilir belge tipleri (Alt-1b'den sonra devreye girer)
const HOSTESS_DOCUMENT_TYPES = [
  DOCUMENT_TYPES.DIPLOMA,
  DOCUMENT_TYPES.HEALTH_REPORT,
  DOCUMENT_TYPES.CRIMINAL_RECORD,
];

// Süresi olmayan belgeler — cron kontrol etmez, form tarih inputu gizler.
// Ruhsat/Diploma doğası gereği süresiz;
// Hayat Boyu Öğrenim Belgesi de şimdilik süresiz kabul ediliyor.
const PERPETUAL_DOCUMENT_TYPES = [
  DOCUMENT_TYPES.VEHICLE_REGISTRATION,
  DOCUMENT_TYPES.DIPLOMA,
  DOCUMENT_TYPES.LIFELONG_LEARNING,
];

function isPerpetual(documentType) {
  return PERPETUAL_DOCUMENT_TYPES.includes(documentType);
}

const OWNER_TYPES = {
  DRIVER_PROFILE:  'driver_profile',
  VEHICLE_PROFILE: 'vehicle_profile',
  HOSTESS_PROFILE: 'hostess_profile',
};

// target_type, owner_type ile aynı değer setini kullanır (DRY)
const TARGET_TYPES = OWNER_TYPES;

// Kombine davet türü — YALNIZCA connection_requests.target_type için geçerli.
// fleet_connections satırları hâlâ driver_profile / vehicle_profile'dır;
// bu tür redeem'de ikisine birden açılır (esnaf şoför = kendi aracının sahibi).
const DRIVER_AND_VEHICLE = 'driver_and_vehicle';

const TARGET_TYPE_LABELS = {
  driver_profile:     'Şoför',
  vehicle_profile:    'Araç',
  hostess_profile:    'Hostes',
  driver_and_vehicle: 'Şoför + Araç',
};

// OTP kod üretimi
const OTP_CODE_LENGTH = 8;
// Karışan karakterler çıkarıldı: 0/O, 1/I yok
const OTP_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const OTP_EXPIRY_MINUTES = 10;

const CONNECTION_REQUEST_STATUSES = {
  PENDING: 'pending',
  CONSUMED: 'consumed',
  EXPIRED: 'expired',
  CANCELLED: 'cancelled',
};

// company_users içinde OTP üretebilecek yönetim rolleri
const MANAGER_ROLE_NAMES = ['company_admin', 'company_moderator'];

// Sadece admin — kurum-kurum iş birliği kararları için
const ADMIN_ROLE_NAMES = ['company_admin'];

// Kurum-kurum davet süresi (24 saat = 1440 dakika)
const PARTNERSHIP_INVITATION_EXPIRY_MINUTES = 1440;

// Belge süresi hatırlatma eşikleri (gün) — küçükten büyüğe
// scanDocumentExpiries, kalan gün sayısına bakıp bunlardan en küçük uyanı seçer
const DOC_EXPIRY_THRESHOLDS_DAYS = [7, 10, 20, 30];

const NOTIFICATION_TYPES = {
  DOC_EXPIRING:                  'doc_expiring',
  DOC_EXPIRED:                   'doc_expired',
  PARTNERSHIP_REJECTED:          'partnership_rejected',
  PARTNERSHIP_READINESS_ALERT:   'partnership_readiness_alert',
  PARTNERSHIP_TERMINATED:        'partnership_terminated',
};

const CONTRACT_TYPES = {
  DRIVER:              'driver',
  VEHICLE_OWNER:       'vehicle_owner',
  DRIVER_KVKK:         'driver_kvkk',
  VEHICLE_OWNER_KVKK:  'vehicle_owner_kvkk',
  PARTNERSHIP:         'partnership',
};

const CONTRACT_TYPE_LABELS = {
  driver:             'Şoför Sözleşmesi',
  vehicle_owner:      'Araç Sahibi Sözleşmesi',
  driver_kvkk:        'Şoför KVKK Aydınlatma Metni',
  vehicle_owner_kvkk: 'Araç Sahibi KVKK Aydınlatma Metni',
  partnership:        'İş Ortaklığı Sözleşmesi',
};

// Redeem akışında hangi tür için hangi çift kullanılır
const CONTRACT_PAIR_BY_TARGET = {
  driver_profile:  { contract: 'driver',        kvkk: 'driver_kvkk' },
  vehicle_profile: { contract: 'vehicle_owner', kvkk: 'vehicle_owner_kvkk' },
};

// Kurum kendi metnini kaydetmediyse gösterilecek fallback metinler
const DEFAULT_CONTRACT_TEMPLATES = {
  driver: {
    title: 'Şoför Hizmet Sözleşmesi',
    content:
`Bu belge, ilgili kurum ile filoya katılan şoför arasındaki hizmet ilişkisinin genel esaslarını düzenler.

1. TARAFLAR
Bu sözleşme, aşağıda "Kurum" olarak anılan hizmet kuruluşu ile "Şoför" olarak anılan gerçek kişi arasında elektronik ortamda kurulur.

2. HİZMETİN KAPSAMI
Şoför, sahip olduğu ehliyet ve SRC belgelerinin geçerlilik süreleri boyunca kurumun operasyonel filosunda görev almayı kabul eder.

3. BELGE YÜKÜMLÜLÜĞÜ
Şoför, ehliyet ve SRC belgelerinin geçerliliğini kesintisiz sürdürmeyi, süresi dolan belgeleri yenilendikten sonra en kısa sürede sisteme yüklemeyi taahhüt eder. Belgeleri geçersiz duruma düşen şoför, aktif operasyona alınmaz.

4. KİŞİSEL VERİLERİN İŞLENMESİ
Kurum, filo yönetimi ve operasyonel güvenlik amacıyla şoförün ad-soyad, T.C. kimlik numarası, telefon, doğum tarihi, ehliyet sınıfı ve yüklediği belgelere erişir. Bu veriler yalnızca ilgili mevzuat ve hizmet ilişkisi çerçevesinde işlenir, üçüncü taraflarla paylaşılmaz.

5. FESİH
Taraflar, bu sözleşmeyi diledikleri zaman tek taraflı olarak sona erdirebilir. Fesih halinde tarafların birbirlerine karşı hak ve yükümlülükleri saklıdır.

6. YÜRÜRLÜK
Bu sözleşme, şoförün elektronik ortamda kabul beyanı vermesiyle yürürlüğe girer ve fesih tarihine kadar geçerli kalır.`,
  },
  vehicle_owner: {
    title: 'Araç Sahibi Hizmet Sözleşmesi',
    content:
`Bu belge, ilgili kurum ile aracını filoya kaydettiren araç sahibi arasındaki hizmet ilişkisinin genel esaslarını düzenler.

1. TARAFLAR
Bu sözleşme, aşağıda "Kurum" olarak anılan hizmet kuruluşu ile "Araç Sahibi" olarak anılan gerçek/tüzel kişi arasında elektronik ortamda kurulur.

2. HİZMETİN KAPSAMI
Araç Sahibi, mülkiyetindeki aracın ruhsat ve sigorta belgelerinin geçerlilik süreleri boyunca kurumun operasyonel filosunda görev almasını kabul eder.

3. BELGE YÜKÜMLÜLÜĞÜ
Araç Sahibi, ruhsat ve sigorta belgelerinin geçerliliğini kesintisiz sürdürmeyi, süresi dolan belgeleri yenilendikten sonra en kısa sürede sisteme yüklemeyi taahhüt eder. Belgeleri geçersiz duruma düşen araç, aktif operasyona alınmaz.

4. FESİH
Taraflar, bu sözleşmeyi diledikleri zaman tek taraflı olarak sona erdirebilir. Fesih halinde tarafların birbirlerine karşı hak ve yükümlülükleri saklıdır.

5. YÜRÜRLÜK
Bu sözleşme, Araç Sahibi'nin elektronik ortamda kabul beyanı vermesiyle yürürlüğe girer ve fesih tarihine kadar geçerli kalır.`,
  },
  driver_kvkk: {
    title: 'Şoför KVKK Aydınlatma Metni',
    content:
`6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında, kurumumuza filo şoförü olarak katılmanız halinde işlenecek kişisel verileriniz hakkında sizi bilgilendiririz.

1. VERİ SORUMLUSU
Filoya katıldığınız kurum, kişisel verileriniz için veri sorumlusu sıfatını taşır.

2. İŞLENEN VERİLER
Ad-soyad, T.C. kimlik numarası, telefon numarası, doğum tarihi, ehliyet sınıfı ve yüklediğiniz belgeler (ehliyet, SRC) ile bu belgelerin geçerlilik tarihleri.

3. İŞLEME AMACI
Filo yönetimi, operasyonel güvenlik, yasal yükümlülüklerin yerine getirilmesi ve belge geçerlilik sürelerinin takibi.

4. HUKUKİ SEBEP
Sözleşmenin kurulması ve ifası, yasal yükümlülük, meşru menfaat.

5. AKTARIM
Verileriniz, yasal zorunluluk halleri dışında üçüncü taraflarla paylaşılmaz. Kurum çalışanları arasında yalnızca ilgili görev sahiplerine erişim verilir.

6. HAKLARINIZ
KVKK madde 11 kapsamında verilerinize erişme, düzeltilmesini isteme, silinmesini isteme ve işlenmesine itiraz etme haklarına sahipsiniz. Bu haklarınızı kullanmak için kurumla iletişime geçebilirsiniz.

7. SAKLAMA SÜRESİ
Verileriniz, filo üyeliğiniz süresince ve ilgili mevzuatın öngördüğü asgari süreler boyunca saklanır.`,
  },
  partnership: {
    title: 'Kurumlar Arası İş Ortaklığı Sözleşmesi',
    content:
`Bu belge, hizmet sağlayıcı (kooperatif/taşeron) ile hizmet alan (okul/firma) kurum arasındaki ticari iş ortaklığının genel esaslarını düzenler.

1. TARAFLAR
Bu sözleşme, aşağıda "Hizmet Sağlayıcı" olarak anılan tüzel kişilik ile "Hizmet Alan" olarak anılan tüzel kişilik arasında elektronik ortamda kurulur.

2. İŞ ORTAKLIĞININ KAPSAMI
Taraflar, Hizmet Sağlayıcı'nın filosunda kayıtlı şoför ve araçlar aracılığıyla Hizmet Alan'ın belirlediği rota ve hizmetlerin yürütülmesi konusunda mutabık kalır.

3. FİLO SORUMLULUĞU
Hizmet Sağlayıcı, ortaklık süresi boyunca hizmete tahsis edilen şoför ve araçların belgelerinin güncel ve geçerli olmasından sorumludur. Herhangi bir belgenin süresinin dolması durumunda ilgili şoför/araç geçici olarak devre dışı bırakılır ve Hizmet Alan bilgilendirilir.

4. KİŞİSEL VERİ VE BİLGİ PAYLAŞIMI
Taraflar, ortaklık süresince erişim sağladıkları personel ve araç bilgilerini yalnızca operasyonel amaçlarla kullanır, ilgili mevzuat çerçevesinde işler ve saklar.

5. FİYATLANDIRMA VE ÖDEME
Hizmet bedelleri, rota atamaları ve dönemsel operasyonel şartlar taraflar arasında ayrıca belirlenir ve sisteme kayıt edilebilir.

6. FESİH
Taraflardan biri, karşı tarafa yazılı bildirimde bulunarak iş ortaklığını sona erdirebilir. Fesih halinde tarafların birbirlerine karşı doğmuş hak ve yükümlülükleri saklıdır.

7. UYUŞMAZLIK ÇÖZÜMÜ
Sözleşmeden doğabilecek uyuşmazlıklarda taraflar öncelikle sulh yolu ile anlaşmaya çalışır; anlaşma sağlanamaması halinde yetkili yargı mercileri esas alınır.

8. YÜRÜRLÜK
Bu sözleşme, davet edilen tarafın elektronik ortamda kabul beyanı vermesiyle yürürlüğe girer ve fesih tarihine kadar geçerli kalır.`,
  },
  vehicle_owner_kvkk: {
    title: 'Araç Sahibi KVKK Aydınlatma Metni',
    content:
`6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında, aracınızı kurumumuz filosuna kaydettirmeniz halinde işlenecek verileriniz hakkında sizi bilgilendiririz.

1. VERİ SORUMLUSU
Aracınızı kaydettirdiğiniz kurum, verileriniz için veri sorumlusu sıfatını taşır.

2. İŞLENEN VERİLER
Aracınıza ilişkin plaka, marka, model, yıl, teknik özellikler, ruhsat ve sigorta bilgileri ile bu belgelerin geçerlilik tarihleri. Ayrıca sizinle iletişim için ad-soyad ve iletişim bilgileriniz.

3. İŞLEME AMACI
Filo yönetimi, operasyonel güvenlik, yasal yükümlülüklerin yerine getirilmesi ve belge geçerlilik sürelerinin takibi.

4. HUKUKİ SEBEP
Sözleşmenin kurulması ve ifası, yasal yükümlülük, meşru menfaat.

5. AKTARIM
Verileriniz, yasal zorunluluk halleri dışında üçüncü taraflarla paylaşılmaz.

6. HAKLARINIZ
KVKK madde 11 kapsamında verilerinize erişme, düzeltilmesini isteme, silinmesini isteme ve işlenmesine itiraz etme haklarına sahipsiniz.

7. SAKLAMA SÜRESİ
Verileriniz, araç filo üyeliğiniz süresince ve ilgili mevzuatın öngördüğü asgari süreler boyunca saklanır.`,
  },
};

const CONTRACT_TITLE_MAX = 200;
const CONTRACT_CONTENT_MAX = 20000;

// user_tokens.type — tek tablonun ne için kullanıldığını ayırır.
// Yeni tür (2FA, magic link, davet) ekleneceği zaman: buraya + ENUM'a satır.
const TOKEN_TYPES = {
  PASSWORD_RESET:     'password_reset',
  EMAIL_VERIFICATION: 'email_verification',
};

// Token TTL — türe göre.
// Şifre reset kısa: kullanıcı mail'i açar açmaz kullanır, 1 saat yeterli.
// E-posta doğrulama uzun: kullanıcı belki sonra bir kahve içerken tıklar; 48 saat.
const TOKEN_TTL_MINUTES = {
  password_reset:     60,
  email_verification: 60 * 48,
};

// ─────────── Denetim izi (audit_logs.action) ───────────
// Loglanan eylemler. Noktalı gruplama (document.*, fleet.*) filtre için.
// Yeni loglanacak eylem: buraya + AUDIT_ACTION_LABELS'a satır ekle, sonra
// ilgili Service'te AuditService.log(...) çağır.
const AUDIT_ACTIONS = {
  // Belge onay akışı (admin/moderatör)
  DOCUMENT_VERIFY:      'document.verify',
  DOCUMENT_REJECT:      'document.reject',
  // Kurum başvuru onayı (süperadmin)
  COMPANY_APPROVE:      'company.approve',
  COMPANY_REJECT:       'company.reject',
  // Filo bağlantıları
  FLEET_JOIN:           'fleet.join',
  FLEET_REMOVE:         'fleet.remove',
  FLEET_PAUSE:          'fleet.pause',
  FLEET_RESUME:         'fleet.resume',
  // Kurum-kurum iş ortaklığı
  PARTNERSHIP_INVITE:   'partnership.invite',
  PARTNERSHIP_REDEEM:   'partnership.redeem',
  PARTNERSHIP_REJECT:   'partnership.reject',
  PARTNERSHIP_TERMINATE:'partnership.terminate',
  // Kimlik / hesap
  AUTH_REGISTER:        'auth.register',
  AUTH_LOGIN:           'auth.login',
  AUTH_PASSWORD_CHANGE: 'auth.password_change',
  AUTH_EMAIL_VERIFY:    'auth.email_verify',
  AUTH_LOCKOUT:         'auth.lockout',
};

// Hesap bazlı giriş kilidi politikası (bkz. migrations/029, AuthService.login).
// Kaç ardışık hatadan sonra ve ne kadar süre kilitlenir.
// Süre kısa tutuldu: uzun kilit, saldırganın bir kullanıcıyı kasten
// hizmet dışı bırakmasına (DoS) dönüşür.
const LOGIN_MAX_FAILED_ATTEMPTS = 5;
const LOGIN_LOCK_MINUTES = 15;

const AUDIT_ACTION_LABELS = {
  'document.verify':       'Belge onaylandı',
  'document.reject':       'Belge reddedildi',
  'company.approve':       'Kurum başvurusu onaylandı',
  'company.reject':        'Kurum başvurusu reddedildi',
  'fleet.join':            'Filoya katılım',
  'fleet.remove':          'Filodan çıkarma',
  'fleet.pause':           'Filo bağlantısı duraklatıldı',
  'fleet.resume':          'Filo bağlantısı sürdürüldü',
  'partnership.invite':    'İş ortaklığı daveti gönderildi',
  'partnership.redeem':    'İş ortaklığı daveti kabul edildi',
  'partnership.reject':    'İş ortaklığı daveti reddedildi',
  'partnership.terminate': 'İş ortaklığı sonlandırıldı',
  'auth.register':         'Yeni hesap oluşturuldu',
  'auth.login':            'Giriş yapıldı',
  'auth.password_change':  'Şifre değiştirildi',
  'auth.email_verify':     'E-posta doğrulandı',
  'auth.lockout':          'Hesap geçici olarak kilitlendi',
};

module.exports = {
  DOCUMENT_TYPES,
  DOCUMENT_TYPE_LABELS,
  DRIVER_DOCUMENT_TYPES,
  VEHICLE_DOCUMENT_TYPES,
  HOSTESS_DOCUMENT_TYPES,
  PERPETUAL_DOCUMENT_TYPES,
  isPerpetual,
  OWNER_TYPES,
  TARGET_TYPES,
  DRIVER_AND_VEHICLE,
  TARGET_TYPE_LABELS,
  OTP_CODE_LENGTH,
  OTP_ALPHABET,
  OTP_EXPIRY_MINUTES,
  CONNECTION_REQUEST_STATUSES,
  MANAGER_ROLE_NAMES,
  ADMIN_ROLE_NAMES,
  PARTNERSHIP_INVITATION_EXPIRY_MINUTES,
  DOC_EXPIRY_THRESHOLDS_DAYS,
  NOTIFICATION_TYPES,
  CONTRACT_TYPES,
  CONTRACT_TYPE_LABELS,
  CONTRACT_PAIR_BY_TARGET,
  DEFAULT_CONTRACT_TEMPLATES,
  CONTRACT_TITLE_MAX,
  CONTRACT_CONTENT_MAX,
  TOKEN_TYPES,
  TOKEN_TTL_MINUTES,
  AUDIT_ACTIONS,
  AUDIT_ACTION_LABELS,
  LOGIN_MAX_FAILED_ATTEMPTS,
  LOGIN_LOCK_MINUTES,
};
