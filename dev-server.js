import express from 'express';
import { nanoid } from 'nanoid';
import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// In-memory store
const pages = new Map();

// API: Create page
app.post('/api/pages', async (req, res) => {
  const { encryptedData, salt, iv, password, keyEncryptedData, keyIv, slug } = req.body;

  if (!encryptedData || !iv || !salt || !password || !keyEncryptedData || !keyIv) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const rawSize = Math.ceil((encryptedData.length * 3) / 4);
  if (rawSize > 2 * 1024 * 1024) {
    return res.status(413).json({ error: 'File too large (max 2MB)' });
  }

  // Use custom slug or generate random id
  let id;
  if (slug && /^[a-z0-9-]+$/.test(slug) && slug.length >= 2 && slug.length <= 64) {
    if (pages.has(slug)) {
      return res.status(409).json({ error: 'That name is already taken. Try another one.' });
    }
    id = slug;
  } else {
    id = nanoid(12);
  }
  const deleteToken = nanoid(24);
  const passwordHash = await bcrypt.hash(password, 10);

  pages.set(id, {
    id,
    password_hash: passwordHash,
    // Password-encrypted version
    salt,
    iv,
    encrypted_data: encryptedData,
    // Key-encrypted version
    key_encrypted_data: keyEncryptedData,
    key_iv: keyIv,
    file_size: rawSize,
    delete_token: deleteToken,
    created_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  });

  res.json({ id, deleteToken });
});

// API: Get page metadata
app.get('/api/pages/:id/meta', (req, res) => {
  const page = pages.get(req.params.id);
  if (!page) return res.status(404).json({ error: 'Page not found or expired' });
  res.json({ id: page.id, created_at: page.created_at, expires_at: page.expires_at });
});

// API: Get key-encrypted blob (for direct link with fragment)
app.get('/api/pages/:id', (req, res) => {
  const page = pages.get(req.params.id);
  if (!page) return res.status(404).json({ error: 'Page not found or expired' });
  res.json({
    encrypted_data: page.key_encrypted_data,
    iv: page.key_iv,
  });
});

// API: Unlock with password
app.post('/api/pages/:id/unlock', async (req, res) => {
  const page = pages.get(req.params.id);
  if (!page) return res.status(404).json({ error: 'Page not found or expired' });

  const valid = await bcrypt.compare(req.body.password || '', page.password_hash);
  if (!valid) return res.status(401).json({ error: 'Incorrect password' });

  res.json({
    encrypted_data: page.encrypted_data,
    salt: page.salt,
    iv: page.iv,
  });
});

// API: Delete page
app.post('/api/pages/:id/delete', (req, res) => {
  const page = pages.get(req.params.id);
  if (!page || page.delete_token !== req.body.deleteToken) {
    return res.status(404).json({ error: 'Page not found or invalid token' });
  }
  pages.delete(req.params.id);
  res.json({ ok: true });
});

// SPA fallback: /view/:id → view.html
app.get('/view/:id', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'view.html'));
});

app.listen(PORT, () => {
  console.log(`Dev server running at http://localhost:${PORT}`);
});
