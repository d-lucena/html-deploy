import { nanoid } from 'nanoid';
import bcrypt from 'bcryptjs';
import { createPage, ensureTable } from '../lib/db.js';

const MAX_SIZE = 2 * 1024 * 1024; // 2MB

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { encryptedData, salt, iv, password, keyEncryptedData, keyIv, slug } = req.body;

    if (!encryptedData || !salt || !iv || !password || !keyEncryptedData || !keyIv) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const rawSize = Math.ceil((encryptedData.length * 3) / 4);
    if (rawSize > MAX_SIZE) {
      return res.status(413).json({ error: 'File too large (max 2MB)' });
    }

    await ensureTable();

    let id;
    if (slug && /^[a-z0-9-]+$/.test(slug) && slug.length >= 2 && slug.length <= 64) {
      const { getPageMeta } = await import('../lib/db.js');
      const existing = await getPageMeta(slug);
      if (existing) {
        return res.status(409).json({ error: 'That name is already taken. Try another one.' });
      }
      id = slug;
    } else {
      id = nanoid(12);
    }
    const deleteToken = nanoid(24);
    const passwordHash = await bcrypt.hash(password, 10);

    await createPage({
      id,
      passwordHash,
      salt,
      iv,
      encryptedData,
      keyEncryptedData,
      keyIv,
      fileSize: rawSize,
      deleteToken,
    });

    res.json({ id, deleteToken });
  } catch (err) {
    console.error('Create page error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
