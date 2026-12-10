// Kural: iş ortaklığı kapsamı bir DAHİL ETME listesidir.
//
// Hizmet alan kurum, sağlayıcının TÜM filosunu değil, yalnızca o ortaklık için
// açıkça kapsama alınmış üyeleri görür. Bu bir KVKK/veri minimizasyonu kararı:
// okul, kooperatifin kendisine servis vermeyen şoförlerinin ehliyetini,
// sağlık raporunu görmemeli.
//
// Mantık ters çevrilirse (dışlama listesi gibi davranırsa) kapsama hiç
// dokunulmamış bir ortaklıkta tüm filo karşı tarafa açılır — sessiz,
// ekranda "çalışıyor" gibi görünen bir veri sızıntısı.

const testdb = require('./helpers/testdb');          // ÖNCE
const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');

const f = require('./helpers/factories');
const db = require('../config/db');
const FleetReadinessService = require('../services/FleetReadinessService');
const { OWNER_TYPES, DRIVER_DOCUMENT_TYPES, TARGET_TYPES } = require('../utils/constants');

before(async () => { await testdb.prepare(); });
beforeEach(async () => { await testdb.resetTables(); });
after(async () => { await testdb.closePool(); });

// Sağlayıcıda iki şoför: biri belgeleri tam, biri eksik.
// Alıcı kurum ehliyet + SRC şart koşuyor.
async function setupPartnership() {
  const providerAdmin = await f.createUser();
  const receiverAdmin = await f.createUser();
  const providerId = await f.createCompany({ name: 'Kooperatif', type: 'provider', adminUserId: providerAdmin });
  const receiverId = await f.createCompany({ name: 'Okul', type: 'receiver', adminUserId: receiverAdmin });

  const zorunlu = DRIVER_DOCUMENT_TYPES.slice(0, 2);
  await f.setRequirements(receiverId, { [OWNER_TYPES.DRIVER_PROFILE]: zorunlu });

  // Belgeleri tam şoför
  const tamUser = await f.createUser({ firstName: 'Tam', lastName: 'Sofor' });
  const tamId = await f.createDriverProfile({ userId: tamUser, status: 'active' });
  await f.addDocuments(OWNER_TYPES.DRIVER_PROFILE, tamId, zorunlu);
  await f.connectToFleet({ companyId: providerId, targetType: TARGET_TYPES.DRIVER_PROFILE, targetId: tamId });

  // Belgesi eksik şoför (ikinci zorunlu belge yok)
  const eksikUser = await f.createUser({ firstName: 'Eksik', lastName: 'Sofor' });
  const eksikId = await f.createDriverProfile({ userId: eksikUser, status: 'active' });
  await f.addDocuments(OWNER_TYPES.DRIVER_PROFILE, eksikId, [zorunlu[0]]);
  await f.connectToFleet({ companyId: providerId, targetType: TARGET_TYPES.DRIVER_PROFILE, targetId: eksikId });

  const partnershipId = await f.createPartnership({
    providerCompanyId: providerId, receiverCompanyId: receiverId,
  });

  return { providerId, receiverId, partnershipId, tamId, eksikId, zorunlu };
}

const evaluate = (s, options) =>
  FleetReadinessService.evaluateProviderAgainstReceiver(s.providerId, s.receiverId, options);

// ---------------------------------------------------------------------------

test('kapsam boşken ortaklık üzerinden hiçbir üye görünmez', async () => {
  const s = await setupPartnership();

  const sonuc = await evaluate(s, { partnershipId: s.partnershipId });

  assert.equal(
    sonuc.drivers.total, 0,
    'kapsama kimse eklenmemişken filo görünüyor — dahil etme listesi dışlama gibi davranıyor'
  );
  assert.deepEqual(sonuc.drivers.missing, []);
});

test('yalnızca kapsama alınan üye sayılır', async () => {
  const s = await setupPartnership();
  await f.addToScope({
    partnershipId: s.partnershipId,
    targetType: OWNER_TYPES.DRIVER_PROFILE,
    targetId: s.tamId,
  });

  const sonuc = await evaluate(s, { partnershipId: s.partnershipId });

  assert.equal(sonuc.drivers.total, 1, 'kapsamdaki tek şoför sayılmalıydı');
  assert.equal(sonuc.drivers.ready, 1);
  assert.equal(sonuc.allReady, true);
});

test('kapsam dışındaki eksik belgeli üye uyumluluğu bozmaz', async () => {
  const s = await setupPartnership();
  // Sadece belgeleri TAM olanı kapsama al; eksik olan dışarıda kalsın.
  await f.addToScope({
    partnershipId: s.partnershipId,
    targetType: OWNER_TYPES.DRIVER_PROFILE,
    targetId: s.tamId,
  });

  const sonuc = await evaluate(s, { partnershipId: s.partnershipId });

  assert.equal(sonuc.allReady, true, 'kapsam dışı şoförün eksiği rapora sızmış');
  assert.equal(sonuc.drivers.missing.length, 0);
});

test('kapsamdaki eksik belgeli üye gerekçesiyle raporlanır', async () => {
  const s = await setupPartnership();
  await f.addToScope({
    partnershipId: s.partnershipId,
    targetType: OWNER_TYPES.DRIVER_PROFILE,
    targetId: s.eksikId,
  });

  const sonuc = await evaluate(s, { partnershipId: s.partnershipId });

  assert.equal(sonuc.drivers.total, 1);
  assert.equal(sonuc.drivers.ready, 0);
  assert.equal(sonuc.allReady, false);
  assert.equal(sonuc.drivers.missing.length, 1);
  assert.match(sonuc.drivers.missing[0].name, /Eksik/);
  assert.ok(
    sonuc.drivers.missing[0].issues.length > 0,
    'eksik üye gerekçesiz raporlanmış'
  );
});

test('kapsam verilmezse (ortaklık dışı çağrı) tüm filo değerlendirilir', async () => {
  const s = await setupPartnership();

  // partnershipId/invitationId YOK — sağlayıcının kendi uyum görünümü
  const sonuc = await evaluate(s, {});

  assert.equal(sonuc.drivers.total, 2, 'filtresiz çağrıda tüm filo gelmeliydi');
  assert.equal(sonuc.allReady, false);
});

test('pasife alınmış üye kapsamda olsa bile sayılmaz', async () => {
  const s = await setupPartnership();
  await f.addToScope({
    partnershipId: s.partnershipId,
    targetType: OWNER_TYPES.DRIVER_PROFILE,
    targetId: s.tamId,
  });
  await db.query(
    `UPDATE fleet_connections SET paused_at = NOW()
      WHERE company_id = ? AND target_type = ? AND target_id = ?`,
    [s.providerId, TARGET_TYPES.DRIVER_PROFILE, s.tamId]
  );

  const sonuc = await evaluate(s, { partnershipId: s.partnershipId });

  assert.equal(sonuc.drivers.total, 0, 'duraklatılmış üye hesaba katılmış');
});
