import { ensureTable } from './lib/db.js';

export default async function handler(req, res) {
  try {
    await ensureTable();
    res.json({ ok: true, message: 'Table created' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
