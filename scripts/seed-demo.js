// Sunum demosu için veritabanını sıfırlayıp senaryo verisini kurar.
// Kullanım: node scripts/seed-demo.js --yes
// DİKKAT: Mevcut tüm veriyi siler. Sadece demo/geliştirme ortamında çalıştır.

require('dotenv').config({ quiet: true });

// ============================================================================
// Yıkım guard'ı — bu script 22 tabloyu TRUNCATE ediyor (bkz. clearAll).
// Yanlış ortamda tek bir komutla tüm müşteri verisi gider, geri dönüşü yok.
// İki kapı: (1) production'da hiç çalışmaz, (2) her yerde açık onay ister.
// ============================================================================
if (process.env.NODE_ENV === 'production') {
  console.error('REDDEDILDI: NODE_ENV=production. Bu script tum veriyi siler,');
  console.error('canli ortamda calistirilamaz. Demo/gelistirme DB`sine gecin.');
  process.exit(1);
}

if (!process.argv.includes('--yes')) {
  console.error('ONAY GEREKLI: Bu script "' + (process.env.DB_NAME || '?') + '" veritabanindaki');
  console.error('TUM veriyi silip demo senaryosunu kurar. Eminsen:');
  console.error('');
  console.error('  node scripts/seed-demo.js --yes');
  process.exit(1);
}

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const db = require('../config/db');
const DocumentFileModel = require('../models/DocumentFileModel');
const DriverProfileService = require('../services/DriverProfileService');
const VehicleProfileService = require('../services/VehicleProfileService');
const { DOCUMENT_TYPES, OWNER_TYPES } = require('../utils/constants');

const PASSWORD = '123456';

// [belge türü, örnek dosya, kaç gün sonra dolacağı] — null = süresiz belge
const DRIVER_DOCS = [
  [DOCUMENT_TYPES.DRIVER_LICENSE,           'ehliyet.pdf',             1700],
  [DOCUMENT_TYPES.SRC,                      'src.pdf',                 1200],
  [DOCUMENT_TYPES.PSYCHOTECHNIC,            'psikoteknik.pdf',          800],
  [DOCUMENT_TYPES.LIFELONG_LEARNING,        'hayat-boyu-ogrenim.pdf',  null],
  [DOCUMENT_TYPES.VOCATIONAL_QUALIFICATION, 'mesleki-yeterlilik.pdf',   790],
  [DOCUMENT_TYPES.HEALTH_REPORT,            'saglik-raporu.pdf',        450],
  [DOCUMENT_TYPES.CRIMINAL_RECORD,          'sabika-kaydi.pdf',         240],
];

const VEHICLE_DOCS = [
  [DOCUMENT_TYPES.VEHICLE_REGISTRATION, 'ruhsat.pdf',            null],
  [DOCUMENT_TYPES.TRAFFIC_INSURANCE,    'trafik-sigortasi.pdf',   330],
  [DOCUMENT_TYPES.SEAT_INSURANCE,       'koltuk-sigortasi.pdf',   330],
  [DOCUMENT_TYPES.INSPECTION_REPORT,    'muayene.pdf',            670],
  [DOCUMENT_TYPES.UKOME_PERMIT,         'ukome-izin.pdf',         290],
];

// Demoda Mehmet'in canlı yükleyeceği belgeler — seed'e konmaz.
const DEMO_UPLOADS = [
  DOCUMENT_TYPES.DRIVER_LICENSE,
  DOCUMENT_TYPES.SRC,
  DOCUMENT_TYPES.VEHICLE_REGISTRATION,
  DOCUMENT_TYPES.INSPECTION_REPORT,
];
const DEMO_FILES_DIR = path.join(__dirname, '..', 'demo-dosyalar');

const ROLE_COMPANY_ADMIN = 1;

// Temizlenecek tablolar — roller, izinler ve migration kaydı korunur.
const TABLES_TO_CLEAR = [
  'contract_acceptances',
  'notifications',
  'audit_logs',
  // documents'tan ÖNCE gelmeli: belge baytları documents'a FK ile bağlı.
  'document_file_chunks',
  'documents',
  'fleet_connections',
  'connection_requests',
  'partnership_invitation_fleet_scopes',
  'partnership_fleet_scopes',
  'partnership_invitations',
  'company_partnerships',
  'company_document_requirements',
  'contract_templates',
  'driver_profile_update_requests',
  'vehicle_profile_update_requests',
  'driver_profiles',
  'vehicle_profiles',
  'hostess_profiles',
  'company_users',
  'companies',
  'user_tokens',
  'sessions',
  'users',
];

// Bugünden n gün sonrasını YYYY-MM-DD olarak döner.
function daysFromNow(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

// Tüm demo tablolarını yabancı anahtar kontrolünü kapatarak boşaltır.
async function clearAll() {
  await db.query('SET FOREIGN_KEY_CHECKS = 0');
  for (const t of TABLES_TO_CLEAR) {
    await db.query('TRUNCATE TABLE ' + t);
  }
  await db.query('SET FOREIGN_KEY_CHECKS = 1');
  console.log('- tablolar temizlendi (' + TABLES_TO_CLEAR.length + ' tablo)');
}

// Şifresi hash'lenmiş, e-postası doğrulanmış bir kullanıcı oluşturur.
async function createUser({ firstName, lastName, email, isSuperadmin = false }) {
  const hash = await bcrypt.hash(PASSWORD, 10);
  const [r] = await db.query(
    `INSERT INTO users (first_name, last_name, email, password_hash, email_verified_at, is_superadmin)
     VALUES (?, ?, ?, ?, NOW(), ?)`,
    [firstName, lastName, email, hash, isSuperadmin ? 1 : 0]
  );
  return r.insertId;
}

// Firmayı açar ve yöneticisini kurum yöneticisi rolüyle bağlar.
async function createCompany({ name, taxNumber, type, adminUserId }) {
  const [r] = await db.query(
    `INSERT INTO companies (name, tax_number, company_type, is_active) VALUES (?, ?, ?, 1)`,
    [name, taxNumber, type]
  );
  await db.query(
    `INSERT INTO company_users (user_id, company_id, role_id) VALUES (?, ?, ?)`,
    [adminUserId, r.insertId, ROLE_COMPANY_ADMIN]
  );
  return r.insertId;
}

// Verilen kullanıcı için şoför profili açar.
async function createDriverProfile({ userId, nationalId, phone, birthDate, licenseClass, status }) {
  const [r] = await db.query(
    `INSERT INTO driver_profiles (user_id, national_id, phone, birth_date, license_class, status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [userId, nationalId, phone, birthDate, licenseClass, status]
  );
  return r.insertId;
}

// Verilen kullanıcı için araç profili açar.
async function createVehicleProfile({ userId, plate, brand, model, year, type, capacity, status }) {
  const [r] = await db.query(
    `INSERT INTO vehicle_profiles (owner_user_id, plate_number, brand, model, year, vehicle_type, capacity, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [userId, plate, brand, model, year, type, capacity, status]
  );
  return r.insertId;
}

// Örnek dosyayı okuyup belge kaydını ve baytlarını veritabanına yazar.
// Dosya diske kopyalanmaz: belgeler migration 031'den beri veritabanında duruyor.
async function addDocument({ ownerType, ownerId, documentType, sourceFile, expiresAt, uploadedBy, verifiedBy }) {
  const buffer = fs.readFileSync(path.join(DEMO_FILES_DIR, sourceFile));

  const [r] = await db.query(
    `INSERT INTO documents
       (owner_type, owner_id, document_type, file_path, original_filename, mime_type, file_size,
        file_sha256, expires_at, verification_status, verified_by, verified_at, uploaded_by)
     VALUES (?, ?, ?, NULL, ?, 'application/pdf', ?, ?, ?, 'verified', ?, NOW(), ?)`,
    [ownerType, ownerId, documentType, sourceFile, buffer.length,
     DocumentFileModel.sha256(buffer), expiresAt, verifiedBy, uploadedBy]
  );

  await DocumentFileModel.writeChunks(db, r.insertId, buffer);
  return r.insertId;
}

// Alıcı firmanın zorunlu tuttuğu belge türlerini yazar.
async function setRequirements(companyId, requirements) {
  for (const [targetType, types] of Object.entries(requirements)) {
    for (const t of types) {
      await db.query(
        `INSERT INTO company_document_requirements (company_id, target_type, document_type) VALUES (?, ?, ?)`,
        [companyId, targetType, t]
      );
    }
  }
}

// Profili firmanın filosuna bağlar.
async function connectToFleet({ companyId, targetType, targetId }) {
  await db.query(
    `INSERT INTO fleet_connections (company_id, target_type, target_id, connected_at) VALUES (?, ?, ?, NOW())`,
    [companyId, targetType, targetId]
  );
}

// İki firma arasında aktif iş ortaklığı kurar, id'sini döner.
async function createPartnership(providerId, receiverId) {
  const [r] = await db.query(
    `INSERT INTO company_partnerships (provider_company_id, receiver_company_id, started_at) VALUES (?, ?, NOW())`,
    [providerId, receiverId]
  );
  return r.insertId;
}

// Filo üyesini iş ortaklığının kapsamına ekler — alıcı firma ancak böyle görebiliyor.
async function addToPartnershipScope({ partnershipId, targetType, targetId, userId }) {
  await db.query(
    `INSERT INTO partnership_fleet_scopes (partnership_id, target_type, target_id, added_by_user_id)
     VALUES (?, ?, ?, ?)`,
    [partnershipId, targetType, targetId, userId]
  );
}

// Sağlayıcı firma için özel şoför sözleşmesi şablonu kaydeder.
async function saveCustomContract(companyId) {
  await db.query(
    `INSERT INTO contract_templates (company_id, contract_type, title, content) VALUES (?, 'driver', ?, ?)`,
    [
      companyId,
      'Urfa Öz Servis Şoför Hizmet Sözleşmesi',
      'Bu sözleşme, Urfa Öz Servis Kooperatifi ile filoya katılan şoför arasında düzenlenmiştir.\n\n' +
      '1. Şoför, taşımacılık faaliyeti süresince ehliyet, SRC ve psikoteknik belgelerini güncel tutmakla yükümlüdür.\n' +
      '2. Belgelerinden herhangi birinin süresi dolduğunda şoför, yenileme tamamlanana kadar görevlendirilmez.\n' +
      '3. Şoför, belge bilgilerinin kooperatifin çalıştığı kurumlarla paylaşılmasını kabul eder.\n' +
      '4. Taraflar, sözleşmeyi tek taraflı olarak ve yazılı bildirimle sona erdirebilir.',
    ]
  );
}

async function main() {
  console.log('Demo verisi kuruluyor...\n');
  await clearAll();

  const admin = await createUser({ firstName: 'Sistem', lastName: 'Yöneticisi', email: 'admin@filoskope.com', isSuperadmin: true });
  const providerAdmin = await createUser({ firstName: 'Hasan', lastName: 'Çelik', email: 'info@urfaozservis.com' });
  const receiverAdmin = await createUser({ firstName: 'Zeynep', lastName: 'Arslan', email: 'bilgi@harrankoleji.com' });
  const mehmet = await createUser({ firstName: 'Mehmet', lastName: 'Demir', email: 'mehmet.demir@gmail.com' });
  const ali = await createUser({ firstName: 'Ali', lastName: 'Yılmaz', email: 'ali.yilmaz@gmail.com' });
  console.log('- 5 kullanıcı oluşturuldu (hepsi doğrulanmış)');

  const provider = await createCompany({ name: 'Urfa Öz Servis Kooperatifi', taxNumber: '6312345678', type: 'provider', adminUserId: providerAdmin });
  const receiver = await createCompany({ name: 'Özel Harran Koleji', taxNumber: '6398765432', type: 'receiver', adminUserId: receiverAdmin });
  console.log('- 2 firma oluşturuldu');

  const partnership = await createPartnership(provider, receiver);
  console.log('- iş ortaklığı kuruldu');

  await setRequirements(receiver, {
    [OWNER_TYPES.DRIVER_PROFILE]: [DOCUMENT_TYPES.DRIVER_LICENSE, DOCUMENT_TYPES.SRC],
    [OWNER_TYPES.VEHICLE_PROFILE]: [DOCUMENT_TYPES.VEHICLE_REGISTRATION, DOCUMENT_TYPES.INSPECTION_REPORT],
  });
  console.log('- belge gereksinimleri tanımlandı (4 tür)');

  await saveCustomContract(provider);
  console.log('- özel şoför sözleşmesi kaydedildi');

  // Ali Yılmaz: filoda, 7 şoför + 5 araç belgesinin hepsi onaylı, SRC'si 5 gün sonra doluyor.
  const aliDriver = await createDriverProfile({
    userId: ali, nationalId: '23456789012', phone: '05321112233',
    birthDate: '1985-04-12', licenseClass: 'D1', status: 'pending_docs',
  });
  const aliVehicle = await createVehicleProfile({
    userId: ali, plate: '63 XYZ 456', brand: 'Mercedes', model: 'Sprinter',
    year: 2020, type: 'minibus', capacity: 19, status: 'pending_docs',
  });
  for (const [type, file, days] of DRIVER_DOCS) {
    await addDocument({
      ownerType: OWNER_TYPES.DRIVER_PROFILE, ownerId: aliDriver, documentType: type,
      sourceFile: file, expiresAt: type === DOCUMENT_TYPES.SRC ? daysFromNow(5) : (days === null ? null : daysFromNow(days)),
      uploadedBy: ali, verifiedBy: admin,
    });
  }
  for (const [type, file, days] of VEHICLE_DOCS) {
    await addDocument({
      ownerType: OWNER_TYPES.VEHICLE_PROFILE, ownerId: aliVehicle, documentType: type,
      sourceFile: file, expiresAt: days === null ? null : daysFromNow(days),
      uploadedBy: ali, verifiedBy: admin,
    });
  }
  await connectToFleet({ companyId: provider, targetType: OWNER_TYPES.DRIVER_PROFILE, targetId: aliDriver });
  await connectToFleet({ companyId: provider, targetType: OWNER_TYPES.VEHICLE_PROFILE, targetId: aliVehicle });
  await DriverProfileService.recomputeStatus(aliDriver);
  await VehicleProfileService.recomputeStatus(aliVehicle);
  await addToPartnershipScope({ partnershipId: partnership, targetType: OWNER_TYPES.DRIVER_PROFILE, targetId: aliDriver, userId: providerAdmin });
  await addToPartnershipScope({ partnershipId: partnership, targetType: OWNER_TYPES.VEHICLE_PROFILE, targetId: aliVehicle, userId: providerAdmin });
  console.log('- Ali Yılmaz filoda, 12 belgesi onaylı (SRC ' + daysFromNow(5) + ' tarihinde doluyor)');
  console.log('- Ali iş ortaklığı kapsamına eklendi (Harran Koleji görebiliyor)');

  // Mehmet Demir: arka plan belgeleri onaylı, demoda yüklenecek 4 belge eksik, filoda değil.
  const mehmetDriver = await createDriverProfile({
    userId: mehmet, nationalId: '12345678901', phone: '05339998877',
    birthDate: '1990-08-15', licenseClass: 'D1', status: 'pending_docs',
  });
  const mehmetVehicle = await createVehicleProfile({
    userId: mehmet, plate: '63 ABC 123', brand: 'Ford', model: 'Transit',
    year: 2021, type: 'minibus', capacity: 16, status: 'pending_docs',
  });
  for (const [type, file, days] of DRIVER_DOCS) {
    if (DEMO_UPLOADS.includes(type)) continue;
    await addDocument({
      ownerType: OWNER_TYPES.DRIVER_PROFILE, ownerId: mehmetDriver, documentType: type,
      sourceFile: file, expiresAt: days === null ? null : daysFromNow(days),
      uploadedBy: mehmet, verifiedBy: admin,
    });
  }
  for (const [type, file, days] of VEHICLE_DOCS) {
    if (DEMO_UPLOADS.includes(type)) continue;
    await addDocument({
      ownerType: OWNER_TYPES.VEHICLE_PROFILE, ownerId: mehmetVehicle, documentType: type,
      sourceFile: file, expiresAt: days === null ? null : daysFromNow(days),
      uploadedBy: mehmet, verifiedBy: admin,
    });
  }
  await DriverProfileService.recomputeStatus(mehmetDriver);
  await VehicleProfileService.recomputeStatus(mehmetVehicle);
  console.log('- Mehmet Demir hazır: 8 belgesi onaylı, demoda yükleyeceği 4 belge eksik, filoda değil');

  console.log('\nHesaplar (şifre: ' + PASSWORD + ')');
  console.log('  admin@filoskope.com     Sistem yöneticisi');
  console.log('  info@urfaozservis.com   Urfa Öz Servis (sağlayıcı)');
  console.log('  bilgi@harrankoleji.com  Özel Harran Koleji (alıcı)');
  console.log('  mehmet.demir@gmail.com  Mehmet Demir (demoda baş rol)');
  console.log('  ali.yilmaz@gmail.com    Ali Yılmaz');

  process.exit(0);
}

main().catch((e) => {
  console.error('HATA:', e.message);
  process.exit(1);
});
