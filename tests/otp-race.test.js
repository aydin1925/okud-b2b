// Kural: bir davet kodu (OTP) EN FAZLA BİR KEZ tüketilebilir.
//
// Koruma, kodu tüketen UPDATE'in WHERE'inde:
//   UPDATE connection_requests SET status='consumed' ... WHERE status='pending' ...
//   if (affectedRows === 0) throw
// Önce okuyup sonra yazsaydık iki eşzamanlı istek aynı "pending" satırı görüp
// ikisi de geçerdi — tek kod, iki filo bağlantısı.
//
// Ayrıca işlem bir transaction: kod tüketildikten sonraki adımlardan biri
// patlarsa kodun tüketilmiş kalmaması, yarım bağlantı kalmaması gerekir.

const testdb = require('./helpers/testdb');          // ÖNCE
const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');

const f = require('./helpers/factories');
const db = require('../config/db');
const FleetConnectionModel = require('../models/FleetConnectionModel');
const ConnectionRequestModel = require('../models/ConnectionRequestModel');
const { TARGET_TYPES, CONTRACT_TYPES } = require('../utils/constants');

before(async () => { await testdb.prepare(); });
beforeEach(async () => { await testdb.resetTables(); });
after(async () => { await testdb.closePool(); });

const ACCEPTANCES = [
  {
    contract_type: CONTRACT_TYPES.DRIVER_KVKK,
    template_id: null,
    title_snapshot: 'KVKK Aydınlatma Metni',
    content_snapshot: 'Test içeriği.',
  },
  {
    contract_type: CONTRACT_TYPES.DRIVER,
    template_id: null,
    title_snapshot: 'Şoför Sözleşmesi',
    content_snapshot: 'Test içeriği.',
  },
];

// Senaryo kurulumu: bir kurum, bir davet kodu, kodu kullanacak bir şoför.
async function setupScenario({ expiresAt = null } = {}) {
  const adminId = await f.createUser({ email: `admin_${Date.now()}_${Math.random()}@test.com` });
  const companyId = await f.createCompany({ adminUserId: adminId });

  const driverUserId = await f.createUser();
  const driverProfileId = await f.createDriverProfile({ userId: driverUserId, status: 'active' });

  const code = 'TEST' + String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  await f.createConnectionRequest({
    companyId, code, createdBy: adminId,
    targetType: TARGET_TYPES.DRIVER_PROFILE,
    expiresAt,
  });

  const request = await ConnectionRequestModel.findActiveByCode(code);
  return { companyId, driverUserId, driverProfileId, code, request };
}

function consume(request, driverProfileId, userId) {
  return FleetConnectionModel.createFromRequestWithAcceptances({
    request,
    target_id: driverProfileId,
    userId,
    acceptances: ACCEPTANCES,
    ipAddress: '127.0.0.1',
  });
}

async function countRows(table) {
  const [[row]] = await db.query(`SELECT COUNT(*) AS c FROM \`${table}\``);
  return row.c;
}

// ---------------------------------------------------------------------------

test('kod bir kez tüketilince ikinci deneme reddedilir', async () => {
  const s = await setupScenario();

  await consume(s.request, s.driverProfileId, s.driverUserId);

  await assert.rejects(
    () => consume(s.request, s.driverProfileId, s.driverUserId),
    /artık geçerli değil/,
    'aynı kod ikinci kez tüketilebildi'
  );

  assert.equal(await countRows('fleet_connections'), 1, 'tek bağlantı kalmalıydı');
});

test('eşzamanlı iki tüketimden tam olarak biri başarılı olur', async () => {
  const s = await setupScenario();

  const ikinciUser = await f.createUser();
  const ikinciProfil = await f.createDriverProfile({ userId: ikinciUser, status: 'active' });

  // İkisi de AYNI "pending" satırı okumuş request nesnesiyle yarışıyor.
  const sonuclar = await Promise.allSettled([
    consume(s.request, s.driverProfileId, s.driverUserId),
    consume(s.request, ikinciProfil, ikinciUser),
  ]);

  const basarili = sonuclar.filter((r) => r.status === 'fulfilled').length;
  const basarisiz = sonuclar.filter((r) => r.status === 'rejected').length;

  assert.equal(basarili, 1, `tam olarak 1 başarılı bekleniyordu, ${basarili} oldu`);
  assert.equal(basarisiz, 1);
  assert.equal(await countRows('fleet_connections'), 1, 'tek kod, tek bağlantı');
  assert.equal(await countRows('contract_acceptances'), 2, 'sadece kazananın kabul kayıtları');
});

test('süresi dolmuş kod tüketilemez', async () => {
  // findActiveByCode süresi geçmiş kodu zaten döndürmez; burada
  // "elinde eski bir request nesnesi olsa bile" senaryosunu sınıyoruz.
  const s = await setupScenario();
  await db.query(
    `UPDATE connection_requests SET expires_at = DATE_SUB(NOW(), INTERVAL 1 MINUTE) WHERE code = ?`,
    [s.code]
  );

  await assert.rejects(
    () => consume(s.request, s.driverProfileId, s.driverUserId),
    /artık geçerli değil/
  );

  assert.equal(await countRows('fleet_connections'), 0);
});

test('iptal edilmiş kod tüketilemez', async () => {
  const s = await setupScenario();
  await db.query(`UPDATE connection_requests SET status = 'cancelled' WHERE code = ?`, [s.code]);

  await assert.rejects(() => consume(s.request, s.driverProfileId, s.driverUserId));
  assert.equal(await countRows('fleet_connections'), 0);
});

test('başarısız tüketim geriye hiçbir iz bırakmaz (rollback)', async () => {
  const s = await setupScenario();

  // Kabul kaydı adımını patlat: title_snapshot NOT NULL.
  // Kod tüketme (1. adım) başarılı olur, kabul kaydı (3. adım) patlar —
  // transaction düzgünse kodun tüketilmemiş olması gerekir.
  //
  // Neden NOT NULL ihlali, geçersiz ENUM değil: MariaDB strict mode kapalıyken
  // (XAMPP varsayılanı) geçersiz ENUM sessizce '' olur ve hata ATMAZ — test
  // ortamın ayarına göre yanıltıcı sonuç verirdi. NOT NULL her modda hata atar.
  await assert.rejects(() => FleetConnectionModel.createFromRequestWithAcceptances({
    request: s.request,
    target_id: s.driverProfileId,
    userId: s.driverUserId,
    acceptances: [{ ...ACCEPTANCES[0], title_snapshot: null }],
    ipAddress: '127.0.0.1',
  }));

  assert.equal(await countRows('fleet_connections'), 0, 'yarım bağlantı kalmış');
  assert.equal(await countRows('contract_acceptances'), 0);

  const [[req]] = await db.query('SELECT status FROM connection_requests WHERE code = ?', [s.code]);
  assert.equal(req.status, 'pending', 'kod tüketilmiş kalmış — rollback çalışmamış');

  // Ve kod hâlâ kullanılabilir olmalı
  const tazeRequest = await ConnectionRequestModel.findActiveByCode(s.code);
  assert.ok(tazeRequest, 'kod geçersiz hale gelmiş');
  await consume(tazeRequest, s.driverProfileId, s.driverUserId);
  assert.equal(await countRows('fleet_connections'), 1);
});
