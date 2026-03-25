import bcrypt from 'bcryptjs';
import { getPageForUnlock } from '../../lib/db.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { id } = req.query;
  const { password } = req.body;

  if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    return res.status(400).json({ error: 'Invalid page ID' });
  }
  if (!password) {
    return res.status(400).json({ error: 'Password required' });
  }

  try {
    const page = await getPageForUnlock(id);
    if (!page) {
      return res.status(404).json({ error: 'Page not found or expired' });
    }

    const valid = await bcrypt.compare(password, page.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Incorrect password' });
    }

    res.json({
      encrypted_data: page.encrypted_data,
      salt: page.salt,
      iv: page.iv,
    });
  } catch (err) {
    console.error('Unlock error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
