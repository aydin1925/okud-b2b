const db = require('../config/db');
const DocumentFileModel = require('./DocumentFileModel');

async function findByOwner(owner_type, owner_id) {
  const [rows] = await db.query(
    `SELECT * FROM documents
      WHERE owner_type = ? AND owner_id = ? AND deleted_at IS NULL
      ORDER BY created_at DESC`,
    [owner_type, owner_id]
  );
  return rows;
}

async function findLatestByType(owner_type, owner_id, document_type) {
  const [rows] = await db.query(
    `SELECT * FROM documents
      WHERE owner_type = ? AND owner_id = ? AND document_type = ? AND deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT 1`,
    [owner_type, owner_id, document_type]
  );
  return rows[0] || null;
}

async function findById(id) {
  const [rows] = await db.query(
    'SELECT * FROM documents WHERE id = ? AND deleted_at IS NULL LIMIT 1',
    [id]
  );
  return rows[0] || null;
}

/**
 * Belge kaydını ve dosya baytlarını birlikte yazar.
 *
 * Transaction şart: satır yazılıp baytlar yazılamazsa, kullanıcıya "yüklendi"
 * denmiş ama açılmayan bir belge kalır — üstelik moderatör onayına da düşer.
 * İkisi birlikte olur ya da hiçbiri olmaz.
 */
async function createWithFile({
  owner_type,
  owner_id,
  document_type,
  original_filename,
  mime_type,
  expires_at,
  uploaded_by,
  buffer,
}) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [result] = await conn.query(
      `INSERT INTO documents
         (owner_type, owner_id, document_type, file_path, original_filename,
          mime_type, file_size, file_sha256, expires_at, uploaded_by)
       VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)`,
      [
        owner_type,
        owner_id,
        document_type,
        original_filename,
        mime_type,
        buffer.length,
        DocumentFileModel.sha256(buffer),
        expires_at || null,
        uploaded_by,
      ]
    );

    await DocumentFileModel.writeChunks(conn, result.insertId, buffer);

    await conn.commit();
    return result.insertId;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function findAllPending() {
  const [rows] = await db.query(
    `SELECT d.*, u.first_name, u.last_name, u.email
       FROM documents d
       INNER JOIN users u ON u.id = d.uploaded_by
      WHERE d.verification_status = 'pending' AND d.deleted_at IS NULL
      ORDER BY d.created_at ASC`
  );
  return rows;
}

async function verify(id, verifierId) {
  const [result] = await db.query(
    `UPDATE documents
        SET verification_status = 'verified',
            verified_by = ?,
            verified_at = NOW(),
            rejection_reason = NULL
      WHERE id = ? AND verification_status = 'pending' AND deleted_at IS NULL`,
    [verifierId, id]
  );
  return result.affectedRows;
}

async function reject(id, verifierId, reason) {
  const [result] = await db.query(
    `UPDATE documents
        SET verification_status = 'rejected',
            verified_by = ?,
            verified_at = NOW(),
            rejection_reason = ?
      WHERE id = ? AND verification_status = 'pending' AND deleted_at IS NULL`,
    [verifierId, reason, id]
  );
  return result.affectedRows;
}

// Cron taraması için — süre bilgisi olan tüm onaylı belgeler
async function findAllVerifiedWithExpiry() {
  const [rows] = await db.query(
    `SELECT * FROM documents
      WHERE verification_status = 'verified'
        AND expires_at IS NOT NULL
        AND deleted_at IS NULL`
  );
  return rows;
}

module.exports = { findByOwner, findLatestByType, findById, createWithFile, findAllPending, verify, reject, findAllVerifiedWithExpiry };
