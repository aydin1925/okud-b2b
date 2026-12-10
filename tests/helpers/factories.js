// Test verisi üreticileri.
// Her biri en az alanla çalışır, geri kalanını makul varsayılanlarla doldurur —
// testler sadece ilgilendikleri alanı yazsın, gürültü olmasın.
//
// NOT: testdb.js bu dosyadan ÖNCE require edilmiş olmalı (DB_NAME ayarı için).

const db = require('../../config/db');

const ROLE_COMPANY_ADMIN = 1;

let seq = 0;
const uniq = () => ++seq + '_' + Date.now().toString(36);

// Bugünden N gün sonrası — 'YYYY-MM-DD'. Negatif değer geçmişi verir.
function daysFromNow(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

async function createUser({ email, firstName = 'Test', lastName = 'Kullanici' } = {}) {
  const [r] = await db.query(
    `INSERT INTO users (first_name, last_name, email, password_hash, email_verified_at)
     VALUES (?, ?, ?, '$2b$10$testtesttesttesttesttesttesttesttesttesttesttesttestte', NOW())`,
    [firstName, lastName, email || `test_${uniq()}@ornek.com`]
  );
  return r.insertId;
}

async function createCompany({ name = 'Test Firma', type = 'provider', adminUserId } = {}) {
  const [r] = await db.query(
    `INSERT INTO companies (name, tax_number, company_type, is_active) VALUES (?, ?, ?, 1)`,
    [name, uniq().slice(0, 10), type]
  );
  if (adminUserId) {
    await db.query(
      `INSERT INTO company_users (user_id, company_id, role_id) VALUES (?, ?, ?)`,
      [adminUserId, r.insertId, ROLE_COMPANY_ADMIN]
    );
  }
  return r.insertId;
}

async function createDriverProfile({ userId, status = 'pending_docs' } = {}) {
  const [r] = await db.query(
    `INSERT INTO driver_profiles (user_id, national_id, phone, birth_date, license_class, status)
     VALUES (?, ?, '05550000000', '1990-01-01', 'D1', ?)`,
    [userId, String(10000000000 + (seq % 80000000000)).slice(0, 11), status]
  );
  return r.insertId;
}

async function createVehicleProfile({ userId, status = 'pending_docs', plate } = {}) {
  const [r] = await db.query(
    `INSERT INTO vehicle_profiles
       (owner_user_id, plate_number, brand, model, year, vehicle_type, capacity, status)
     VALUES (?, ?, 'Ford', 'Transit', 2021, 'minibus', 16, ?)`,
    [userId, plate || ('63 T ' + uniq().slice(0, 5)), status]
  );
  return r.insertId;
}

// verificationStatus: 'verified' | 'pending' | 'rejected'
// expiresAt: 'YYYY-MM-DD' | null (süresiz belge)
async function addDocument({
  ownerType, ownerId, documentType,
  verificationStatus = 'verified',
  expiresAt = daysFromNow(365),
  uploadedBy = null,
} = {}) {
  // documents.uploaded_by NOT NULL — testin umursamadığı bir alan,
  // verilmediyse kendimiz bir yükleyici uydururuz.
  if (!uploadedBy) uploadedBy = await createUser();

  const [r] = await db.query(
    `INSERT INTO documents
       (owner_type, owner_id, document_type, file_path, original_filename, mime_type,
        file_size, expires_at, verification_status, verified_at, uploaded_by)
     VALUES (?, ?, ?, ?, 'test.pdf', 'application/pdf', 1024, ?, ?, NOW(), ?)`,
    [ownerType, ownerId, documentType, `/tmp/test_${uniq()}.pdf`,
     expiresAt, verificationStatus, uploadedBy]
  );
  return r.insertId;
}

// Bir profile, verilen belge türlerinin hepsini tek seferde ekler.
async function addDocuments(ownerType, ownerId, types, opts = {}) {
  const uploadedBy = opts.uploadedBy || await createUser();   // tek yükleyici, N belge
  for (const t of types) {
    await addDocument({ ownerType, ownerId, documentType: t, ...opts, uploadedBy });
  }
}

async function createConnectionRequest({
  companyId, targetType = 'driver_profile', code,
  expiresAt = null, status = 'pending', createdBy,
} = {}) {
  const [r] = await db.query(
    `INSERT INTO connection_requests
       (company_id, target_type, code, expires_at, status, created_by)
     VALUES (?, ?, ?, ${expiresAt ? '?' : 'DATE_ADD(NOW(), INTERVAL 10 MINUTE)'}, ?, ?)`,
    expiresAt
      ? [companyId, targetType, code || uniq().slice(0, 8).toUpperCase(), expiresAt, status, createdBy]
      : [companyId, targetType, code || uniq().slice(0, 8).toUpperCase(), status, createdBy]
  );
  return r.insertId;
}

async function connectToFleet({ companyId, targetType, targetId } = {}) {
  const [r] = await db.query(
    `INSERT INTO fleet_connections (company_id, target_type, target_id, connected_at)
     VALUES (?, ?, ?, NOW())`,
    [companyId, targetType, targetId]
  );
  return r.insertId;
}

async function createPartnership({ providerCompanyId, receiverCompanyId } = {}) {
  const [r] = await db.query(
    `INSERT INTO company_partnerships (provider_company_id, receiver_company_id, started_at)
     VALUES (?, ?, NOW())`,
    [providerCompanyId, receiverCompanyId]
  );
  return r.insertId;
}

async function addToScope({ partnershipId, targetType, targetId, userId = null } = {}) {
  await db.query(
    `INSERT INTO partnership_fleet_scopes (partnership_id, target_type, target_id, added_by_user_id)
     VALUES (?, ?, ?, ?)`,
    [partnershipId, targetType, targetId, userId]
  );
}

// requirements: { driver: [...types], vehicle: [...types] }
async function setRequirements(companyId, requirements) {
  for (const [targetType, types] of Object.entries(requirements)) {
    for (const t of types) {
      await db.query(
        `INSERT INTO company_document_requirements (company_id, target_type, document_type)
         VALUES (?, ?, ?)`,
        [companyId, targetType, t]
      );
    }
  }
}

module.exports = {
  daysFromNow,
  createUser, createCompany,
  createDriverProfile, createVehicleProfile,
  addDocument, addDocuments,
  createConnectionRequest, connectToFleet,
  createPartnership, addToScope, setRequirements,
};
