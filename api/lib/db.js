import { neon } from '@neondatabase/serverless';

function getSQL() {
  return neon(process.env.DATABASE_URL);
}

export async function ensureTable() {
  const sql = getSQL();
  await sql`
    CREATE TABLE IF NOT EXISTS pages (
      id                 TEXT PRIMARY KEY,
      password_hash      TEXT NOT NULL,
      salt               TEXT NOT NULL,
      iv                 TEXT NOT NULL,
      encrypted_data     TEXT NOT NULL,
      key_encrypted_data TEXT NOT NULL,
      key_iv             TEXT NOT NULL,
      file_size          INTEGER NOT NULL,
      delete_token       TEXT NOT NULL,
      created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at         TIMESTAMPTZ NOT NULL
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_pages_expires_at ON pages(expires_at)`;
}

export async function createPage({ id, passwordHash, salt, iv, encryptedData, keyEncryptedData, keyIv, fileSize, deleteToken }) {
  const sql = getSQL();
  await sql`
    INSERT INTO pages (id, password_hash, salt, iv, encrypted_data, key_encrypted_data, key_iv, file_size, delete_token, expires_at)
    VALUES (${id}, ${passwordHash}, ${salt}, ${iv}, ${encryptedData}, ${keyEncryptedData}, ${keyIv}, ${fileSize}, ${deleteToken},
            NOW() + INTERVAL '30 days')
  `;
}

export async function getPageMeta(id) {
  const sql = getSQL();
  const rows = await sql`
    SELECT id, created_at, expires_at FROM pages WHERE id = ${id} AND expires_at > NOW()
  `;
  return rows[0] || null;
}

export async function getPageKeyBlob(id) {
  const sql = getSQL();
  const rows = await sql`
    SELECT key_encrypted_data, key_iv FROM pages WHERE id = ${id} AND expires_at > NOW()
  `;
  return rows[0] || null;
}

export async function getPageForUnlock(id) {
  const sql = getSQL();
  const rows = await sql`
    SELECT password_hash, encrypted_data, salt, iv FROM pages WHERE id = ${id} AND expires_at > NOW()
  `;
  return rows[0] || null;
}

export async function deletePage(id, deleteToken) {
  const sql = getSQL();
  const result = await sql`
    DELETE FROM pages WHERE id = ${id} AND delete_token = ${deleteToken} RETURNING id
  `;
  return result.length > 0;
}

export async function cleanupExpired() {
  const sql = getSQL();
  const result = await sql`DELETE FROM pages WHERE expires_at <= NOW()`;
  return result.count || 0;
}
