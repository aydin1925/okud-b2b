// Test veritabanı altyapısı.
//
// DİKKAT: Bu dosya HER test dosyasının EN BAŞINDA, uygulama modüllerinden
// ÖNCE require edilmeli. Sebebi: config/db.js havuzu require anında kuruyor,
// yani DB_NAME'i ondan sonra değiştirmek bir işe yaramaz.
//
// Güvenlik: veritabanı adı daima "<gelistirme_db>_test" olur ve "_test" ile
// bitmiyorsa testler çalışmayı reddeder. Yanlışlıkla geliştirme (ya da canlı)
// verisini TRUNCATE etmek bir kere bile olmamalı.

require('dotenv').config({ quiet: true });

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const MIGRATIONS_DIR = path.join(__dirname, '..', '..', 'migrations');

// --- DB adını test'e çevir ---------------------------------------------------
const baseName = String(process.env.DB_NAME || '').replace(/_test$/, '');
if (!baseName) {
  throw new Error('.env icinde DB_NAME tanimli degil — test veritabani adi uretilemiyor.');
}

const TEST_DB = `${baseName}_test`;
if (!TEST_DB.endsWith('_test')) {
  throw new Error(`Guvenlik: test veritabani adi "_test" ile bitmeli, "${TEST_DB}" degil.`);
}

process.env.DB_NAME = TEST_DB;

const CONNECTION = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
};

let prepared = false;

// Test veritabanını (yoksa) oluşturur ve tüm migration'ları uygular.
// Birden çok kez çağrılabilir; ilkinden sonrası bedava.
async function prepare() {
  if (prepared) return;

  const root = await mysql.createConnection({ ...CONNECTION, multipleStatements: true });
  await root.query(
    `CREATE DATABASE IF NOT EXISTS \`${TEST_DB}\`
       CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`
  );
  await root.changeUser({ database: TEST_DB });

  await root.query(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id         INT AUTO_INCREMENT PRIMARY KEY,
      filename   VARCHAR(255) NOT NULL UNIQUE,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
  `);

  const [rows] = await root.query('SELECT filename FROM _migrations');
  const applied = new Set(rows.map((r) => r.filename));

  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    await root.query(sql);
    await root.query('INSERT INTO _migrations (filename) VALUES (?)', [file]);
  }

  await root.end();
  prepared = true;
}

// Migration'ların doldurduğu referans tabloları — testler arasında KORUNUR.
// roles boşalırsa kurum oluşturma yabancı anahtar hatası verir (migration 030).
const KEEP_TABLES = ['_migrations', 'roles'];

// Her testten önce çağrılır: referans tabloları dışındaki her tabloyu boşaltır.
// Tablo listesi information_schema'dan okunur, yani yeni migration gelince
// bu dosyayı güncellemek gerekmez.
async function resetTables() {
  const db = require('../../config/db');

  const [tables] = await db.query(
    `SELECT table_name AS t
       FROM information_schema.tables
      WHERE table_schema = ? AND table_type = 'BASE TABLE'
        AND table_name NOT IN (?)`,
    [TEST_DB, KEEP_TABLES]
  );

  await db.query('SET FOREIGN_KEY_CHECKS = 0');
  for (const { t } of tables) {
    await db.query(`TRUNCATE TABLE \`${t}\``);
  }
  await db.query('SET FOREIGN_KEY_CHECKS = 1');
}

// Test dosyası bitince havuzu kapat — yoksa node --test sürecini bırakmaz.
async function closePool() {
  const db = require('../../config/db');
  await db.end();
}

module.exports = { prepare, resetTables, closePool, TEST_DB };
