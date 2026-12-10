// Kural: bir profil, GEREKLİ TÜM belgeleri yüklü + onaylı + süresi geçmemiş
// olmadıkça 'active' olmaz. Bu kural filoya katılımın kapısı
// (FleetConnectionService.redeem, aktif olmayan profili reddediyor),
// yani sessizce gevşerse onaysız şoförler filoya girer.

const testdb = require('./helpers/testdb');          // ÖNCE: DB_NAME'i test'e çevirir
const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');

const f = require('./helpers/factories');
const DriverProfileService = require('../services/DriverProfileService');
const VehicleProfileService = require('../services/VehicleProfileService');
const DriverProfileModel = require('../models/DriverProfileModel');
const VehicleProfileModel = require('../models/VehicleProfileModel');
const {
  DRIVER_DOCUMENT_TYPES, VEHICLE_DOCUMENT_TYPES, OWNER_TYPES, PERPETUAL_DOCUMENT_TYPES,
} = require('../utils/constants');

before(async () => { await testdb.prepare(); });
beforeEach(async () => { await testdb.resetTables(); });
after(async () => { await testdb.closePool(); });

async function newDriver() {
  const userId = await f.createUser();
  return f.createDriverProfile({ userId });
}

async function driverStatus(profileId) {
  const p = await DriverProfileModel.findById(profileId);
  return p.status;
}

// ---------------------------------------------------------------------------

test('tüm belgeler onaylıysa şoför profili active olur', async () => {
  const id = await newDriver();
  await f.addDocuments(OWNER_TYPES.DRIVER_PROFILE, id, DRIVER_DOCUMENT_TYPES);

  await DriverProfileService.recomputeStatus(id);

  assert.equal(await driverStatus(id), 'active');
});

test('tek belge eksikse profil pending_docs kalır', async () => {
  const id = await newDriver();
  const eksikOlan = DRIVER_DOCUMENT_TYPES[DRIVER_DOCUMENT_TYPES.length - 1];
  const yuklenecek = DRIVER_DOCUMENT_TYPES.filter((t) => t !== eksikOlan);

  await f.addDocuments(OWNER_TYPES.DRIVER_PROFILE, id, yuklenecek);
  await DriverProfileService.recomputeStatus(id);

  assert.equal(
    await driverStatus(id), 'pending_docs',
    `${yuklenecek.length}/${DRIVER_DOCUMENT_TYPES.length} belgeyle aktif olmamalıydı`
  );
});

test('belge yüklü ama onay bekliyorsa profil aktif olmaz', async () => {
  const id = await newDriver();
  await f.addDocuments(OWNER_TYPES.DRIVER_PROFILE, id, DRIVER_DOCUMENT_TYPES);
  // Birini onay bekler duruma çek
  const db = require('../config/db');
  await db.query(
    `UPDATE documents SET verification_status = 'pending'
      WHERE owner_type = ? AND owner_id = ? AND document_type = ?`,
    [OWNER_TYPES.DRIVER_PROFILE, id, DRIVER_DOCUMENT_TYPES[0]]
  );

  await DriverProfileService.recomputeStatus(id);

  assert.equal(await driverStatus(id), 'pending_docs');
});

test('süresi dolmuş belge profili aktiflikten düşürür', async () => {
  const id = await newDriver();
  await f.addDocuments(OWNER_TYPES.DRIVER_PROFILE, id, DRIVER_DOCUMENT_TYPES);
  await DriverProfileService.recomputeStatus(id);
  assert.equal(await driverStatus(id), 'active', 'ön koşul: önce aktif olmalı');

  // Bir belgenin süresini düne çek
  const db = require('../config/db');
  await db.query(
    `UPDATE documents SET expires_at = ?
      WHERE owner_type = ? AND owner_id = ? AND document_type = ?`,
    [f.daysFromNow(-1), OWNER_TYPES.DRIVER_PROFILE, id, DRIVER_DOCUMENT_TYPES[1]]
  );

  await DriverProfileService.recomputeStatus(id);

  assert.equal(await driverStatus(id), 'pending_docs');
});

test('süresiz belgelerde expires_at boş olabilir, bu profili engellemez', async () => {
  const id = await newDriver();

  // Süresiz olanlara NULL, diğerlerine normal tarih ver
  for (const type of DRIVER_DOCUMENT_TYPES) {
    const suresiz = PERPETUAL_DOCUMENT_TYPES.includes(type);
    await f.addDocument({
      ownerType: OWNER_TYPES.DRIVER_PROFILE,
      ownerId: id,
      documentType: type,
      expiresAt: suresiz ? null : f.daysFromNow(200),
    });
  }

  await DriverProfileService.recomputeStatus(id);

  assert.equal(await driverStatus(id), 'active');
});

test('manuel olarak inactive yapılmış profil belgeler tamken bile aktifleşmez', async () => {
  const userId = await f.createUser();
  const id = await f.createDriverProfile({ userId, status: 'inactive' });
  await f.addDocuments(OWNER_TYPES.DRIVER_PROFILE, id, DRIVER_DOCUMENT_TYPES);

  await DriverProfileService.recomputeStatus(id);

  assert.equal(
    await driverStatus(id), 'inactive',
    'inactive manuel bir karar; otomatik hesap bunu geri almamalı'
  );
});

test('araç profili için de aynı kural geçerli', async () => {
  const userId = await f.createUser();
  const id = await f.createVehicleProfile({ userId });

  const eksik = VEHICLE_DOCUMENT_TYPES.slice(0, -1);
  await f.addDocuments(OWNER_TYPES.VEHICLE_PROFILE, id, eksik);
  await VehicleProfileService.recomputeStatus(id);
  assert.equal((await VehicleProfileModel.findById(id)).status, 'pending_docs');

  await f.addDocument({
    ownerType: OWNER_TYPES.VEHICLE_PROFILE,
    ownerId: id,
    documentType: VEHICLE_DOCUMENT_TYPES[VEHICLE_DOCUMENT_TYPES.length - 1],
  });
  await VehicleProfileService.recomputeStatus(id);
  assert.equal((await VehicleProfileModel.findById(id)).status, 'active');
});
