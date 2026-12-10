#!/usr/bin/env node
/**
 * uploads/ klasöründeki belge dosyalarını veritabanına taşır.
 *
 * Migration 031 öncesinde yüklenmiş kayıtlar için bir kerelik çalıştırılır.
 * Dosyaları SİLMEZ — taşıma doğrulandıktan sonra uploads/ klasörünü elle
 * kaldırırsın. Tekrar çalıştırılabilir: baytları zaten taşınmış belgeleri
 * atlar.
 *
 * Kullanım:
 *   node scripts/migrate-uploads-to-db.js            # ne yapacağını gösterir
 *   node scripts/migrate-uploads-to-db.js --apply    # taşır
 */
require('dotenv').config({ quiet: true });

const fs = require('fs');
const path = require('path');
const db = require('../config/db');
const DocumentFileModel = require('../models/DocumentFileModel');

const DOCUMENTS_DIR = path.join(__dirname, '..', 'uploads', 'documents');
const APPLY = process.argv.includes('--apply');

async function main() {
  const [docs] = await db.query(
    `SELECT d.id, d.file_path, d.original_filename, d.file_size
       FROM documents d
       LEFT JOIN document_file_chunks c ON c.document_id = d.id AND c.chunk_index = 0
      WHERE c.document_id IS NULL
      ORDER BY d.id ASC`
  );

  if (docs.length === 0) {
    console.log('Taşınacak belge yok — hepsi zaten veritabanında.');
    return;
  }

  console.log(`${docs.length} belge taşınacak.`);
  if (!APPLY) console.log('(önizleme — taşımak için --apply ekle)\n');

  let moved = 0;
  const missing = [];

  for (const doc of docs) {
    // file_path başka bir makinede kaydedilmiş olabilir; sadece dosya adını al.
    const filename = doc.file_path ? path.basename(doc.file_path) : null;
    const abs = filename ? path.join(DOCUMENTS_DIR, filename) : null;

    if (!abs || !fs.existsSync(abs)) {
      missing.push({ id: doc.id, name: doc.original_filename, path: doc.file_path });
      continue;
    }

    const buffer = fs.readFileSync(abs);

    if (!APPLY) {
      console.log(`  #${doc.id}  ${(buffer.length / 1024).toFixed(0)} KB  ${doc.original_filename}`);
      moved++;
      continue;
    }

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      await DocumentFileModel.writeChunks(conn, doc.id, buffer);
      await conn.query(
        'UPDATE documents SET file_size = ?, file_sha256 = ? WHERE id = ?',
        [buffer.length, DocumentFileModel.sha256(buffer), doc.id]
      );
      await conn.commit();
      moved++;
      console.log(`  taşındı  #${doc.id}  ${(buffer.length / 1024).toFixed(0)} KB  ${doc.original_filename}`);
    } catch (err) {
      await conn.rollback();
      console.error(`  HATA     #${doc.id}: ${err.message}`);
    } finally {
      conn.release();
    }
  }

  console.log(`\n${moved} belge ${APPLY ? 'taşındı' : 'taşınabilir'}.`);

  if (missing.length) {
    console.log(`\n${missing.length} belgenin dosyası diskte bulunamadı:`);
    missing.forEach((m) => console.log(`  #${m.id}  ${m.name}  (${m.path})`));
    console.log('\nBu kayıtların baytları yok. Sahiplerinden yeniden yüklemelerini istemen gerekir.');
  }

  if (APPLY && moved > 0) {
    console.log('\nDoğrulamak için belgeleri uygulamada aç. Sorun yoksa uploads/ klasörünü silebilirsin.');
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Taşıma başarısız:', err.message);
    process.exit(1);
  });
