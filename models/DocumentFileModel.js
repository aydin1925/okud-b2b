const crypto = require('crypto');
const db = require('../config/db');

// Parça boyutu. max_allowed_packet'in altında kalmalı: tek bir INSERT'in
// tamamı (bayt + sorgu metni + protokol başlıkları) bu sınırı aşamaz.
// Geliştirme makinesinde max_allowed_packet 1 MB olduğu için 256 KB seçildi;
// bu değer, ayarın düşük olduğu her sunucuda güvenli kalır.
const CHUNK_SIZE = 256 * 1024;

// Tek belgenin alabileceği azami parça sayısı. chunk_index SMALLINT UNSIGNED
// (0-65535) ve yükleme sınırı 5 MB olduğu için pratikte 20 parça yeter;
// buradaki kontrol, sınırın ileride yükseltilmesi halinde sessizce taşmayı
// engellemek için var.
const MAX_CHUNKS = 1024;

function splitIntoChunks(buffer) {
  const chunks = [];
  for (let offset = 0; offset < buffer.length; offset += CHUNK_SIZE) {
    chunks.push(buffer.subarray(offset, offset + CHUNK_SIZE));
  }
  return chunks;
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

/**
 * Dosya baytlarını parçalayıp yazar.
 * Çağıran bir transaction bağlantısı (conn) vermek zorunda: belge satırı ile
 * baytları ya birlikte yazılmalı ya da hiç yazılmamalı. Yarım kalmış bir
 * belge, kullanıcıya "yüklendi" görünüp açılmayan bir kayıt demek olurdu.
 */
async function writeChunks(conn, documentId, buffer) {
  const chunks = splitIntoChunks(buffer);
  if (chunks.length > MAX_CHUNKS) {
    throw new Error('Dosya çok büyük');
  }
  for (let i = 0; i < chunks.length; i++) {
    await conn.query(
      'INSERT INTO document_file_chunks (document_id, chunk_index, bytes) VALUES (?, ?, ?)',
      [documentId, i, chunks[i]]
    );
  }
  return chunks.length;
}

/**
 * Parçaları sırayla okuyup tek bir buffer'a birleştirir.
 * Parça yoksa null döner — çağıran "dosya bulunamadı" kararını verir.
 */
async function readFile(documentId) {
  const [rows] = await db.query(
    'SELECT bytes FROM document_file_chunks WHERE document_id = ? ORDER BY chunk_index ASC',
    [documentId]
  );
  if (rows.length === 0) return null;
  return Buffer.concat(rows.map((r) => r.bytes));
}

async function deleteFile(conn, documentId) {
  const runner = conn || db;
  await runner.query('DELETE FROM document_file_chunks WHERE document_id = ?', [documentId]);
}

module.exports = {
  writeChunks,
  readFile,
  deleteFile,
  sha256,
  CHUNK_SIZE,
};
