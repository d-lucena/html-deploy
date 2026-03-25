import { deletePage } from '../../lib/db.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { id } = req.query;
  const { deleteToken } = req.body;

  if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    return res.status(400).json({ error: 'Invalid page ID' });
  }
  if (!deleteToken) {
    return res.status(400).json({ error: 'Delete token required' });
  }

  try {
    const deleted = await deletePage(id, deleteToken);
    if (!deleted) {
      return res.status(404).json({ error: 'Page not found or invalid token' });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
