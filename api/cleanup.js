import { cleanupExpired } from './lib/db.js';

export default async function handler(req, res) {
  try {
    const count = await cleanupExpired();
    res.json({ ok: true, deleted: count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
