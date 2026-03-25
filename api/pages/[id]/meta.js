import { getPageMeta } from '../../lib/db.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { id } = req.query;

  if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    return res.status(400).json({ error: 'Invalid page ID' });
  }

  try {
    const page = await getPageMeta(id);
    if (!page) {
      return res.status(404).json({ error: 'Page not found or expired' });
    }

    res.json({
      id: page.id,
      created_at: page.created_at,
      expires_at: page.expires_at,
    });
  } catch (err) {
    console.error('Get meta error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
