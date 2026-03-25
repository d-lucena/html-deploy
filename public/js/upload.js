const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const fileInfo = document.getElementById('file-info');
const fileName = document.getElementById('file-name');
const fileSize = document.getElementById('file-size');
const clearFileBtn = document.getElementById('clear-file');
const previewSection = document.getElementById('preview-section');
const previewFrame = document.getElementById('preview-frame');
const togglePreviewBtn = document.getElementById('toggle-preview');
const previewContainer = document.getElementById('preview-container');
const passwordSection = document.getElementById('password-section');
const passwordInput = document.getElementById('password-input');
const slugInput = document.getElementById('slug-input');
const slugHint = document.getElementById('slug-hint');
const generateBtn = document.getElementById('generate-btn');
const resultSection = document.getElementById('result-section');
const resultUrlShort = document.getElementById('result-url-short');
const resultUrlFull = document.getElementById('result-url-full');
const resultPassword = document.getElementById('result-password');
const copyFeedback = document.getElementById('copy-feedback');
const newUploadBtn = document.getElementById('new-upload-btn');
const loading = document.getElementById('loading');

let currentFileContent = null;

// Drag and drop
dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('drag-over');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('drag-over');
});

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file) handleFile(file);
});

fileInput.addEventListener('change', () => {
  if (fileInput.files[0]) handleFile(fileInput.files[0]);
});

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function handleFile(file) {
  if (!file.name.match(/\.html?$/i)) {
    alert('Please select an HTML file.');
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    alert('File is too large. Maximum size is 2MB.');
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    currentFileContent = e.target.result;
    fileName.textContent = file.name;
    fileSize.textContent = formatSize(file.size);
    fileInfo.classList.remove('hidden');
    dropZone.classList.add('hidden');

    previewFrame.srcdoc = currentFileContent;
    previewSection.classList.remove('hidden');
    previewContainer.classList.remove('hidden');
    togglePreviewBtn.textContent = 'Hide';

    passwordSection.classList.remove('hidden');
    resultSection.classList.add('hidden');
    updateGenerateBtn();
  };
  reader.readAsText(file);
}

clearFileBtn.addEventListener('click', () => {
  currentFileContent = null;
  fileInput.value = '';
  fileInfo.classList.add('hidden');
  dropZone.classList.remove('hidden');
  previewSection.classList.add('hidden');
  passwordSection.classList.add('hidden');
  resultSection.classList.add('hidden');
});

togglePreviewBtn.addEventListener('click', () => {
  const hidden = previewContainer.classList.toggle('hidden');
  togglePreviewBtn.textContent = hidden ? 'Show' : 'Hide';
});

passwordInput.addEventListener('input', updateGenerateBtn);

slugInput.addEventListener('input', () => {
  // Sanitize: lowercase, replace spaces/special chars with hyphens
  let val = slugInput.value
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (val) {
    slugHint.textContent = `${window.location.origin}/view/${val}`;
    slugHint.style.display = '';
  } else {
    slugHint.style.display = 'none';
  }
  updateGenerateBtn();
});

function updateGenerateBtn() {
  generateBtn.disabled = !currentFileContent || !passwordInput.value;
}

// Generate links
generateBtn.addEventListener('click', async () => {
  if (!currentFileContent || !passwordInput.value) return;

  const password = passwordInput.value;
  loading.classList.remove('hidden');
  generateBtn.disabled = true;

  try {
    // Encrypt with password (PBKDF2 + AES-GCM) for password mode
    const passwordEncrypted = await encrypt(currentFileContent, password);

    // Also encrypt with a random key for the direct link
    const rawKey = generateRandomKey();
    const keyEncrypted = await encryptWithKey(currentFileContent, rawKey);

    // Build custom slug if provided
    const rawSlug = slugInput.value
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');

    const res = await fetch('/api/pages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        encryptedData: passwordEncrypted.encryptedData,
        salt: passwordEncrypted.salt,
        iv: passwordEncrypted.iv,
        password: password,
        keyEncryptedData: keyEncrypted.encryptedData,
        keyIv: keyEncrypted.iv,
        slug: rawSlug || undefined,
      }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Upload failed');
    }

    const { id, deleteToken } = await res.json();

    const shortUrl = `${window.location.origin}/view/${id}`;
    const fullUrl = `${shortUrl}#${keyEncrypted.keyFragment}`;

    resultUrlShort.value = shortUrl;
    resultUrlFull.value = fullUrl;
    resultPassword.textContent = password;

    resultSection.classList.remove('hidden');
    passwordSection.classList.add('hidden');
    previewSection.classList.add('hidden');

    saveToMyPages({ id, deleteToken, createdAt: new Date().toISOString() });
    renderMyPages();
  } catch (err) {
    alert('Error: ' + err.message);
  } finally {
    loading.classList.add('hidden');
    generateBtn.disabled = false;
  }
});

// Copy buttons
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.copy-btn');
  if (!btn) return;
  const targetId = btn.dataset.target;

  let text;
  if (targetId === 'result-url-short') {
    // Copy link + password together
    text = resultUrlShort.value + '\nPassword: ' + resultPassword.textContent;
  } else {
    const target = document.getElementById(targetId);
    text = target.value || target.textContent;
  }

  navigator.clipboard.writeText(text).then(() => {
    copyFeedback.classList.remove('hidden');
    setTimeout(() => copyFeedback.classList.add('hidden'), 2000);
  });
});

// New upload
newUploadBtn.addEventListener('click', () => {
  currentFileContent = null;
  fileInput.value = '';
  fileInfo.classList.add('hidden');
  dropZone.classList.remove('hidden');
  previewSection.classList.add('hidden');
  passwordSection.classList.add('hidden');
  resultSection.classList.add('hidden');
  passwordInput.value = '';
  slugInput.value = '';
  slugHint.style.display = 'none';
});

// My Pages (localStorage)
function getMyPages() {
  try {
    return JSON.parse(localStorage.getItem('htmldeploy_pages') || '[]');
  } catch {
    return [];
  }
}

function saveToMyPages(page) {
  const pages = getMyPages();
  pages.unshift(page);
  localStorage.setItem('htmldeploy_pages', JSON.stringify(pages));
}

function removeFromMyPages(id) {
  const pages = getMyPages().filter((p) => p.id !== id);
  localStorage.setItem('htmldeploy_pages', JSON.stringify(pages));
}

async function deletePageFromServer(id, deleteToken) {
  try {
    await fetch(`/api/pages/${id}/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deleteToken }),
    });
  } catch {}
}

function renderMyPages() {
  const list = document.getElementById('my-pages-list');
  const clearAllBtn = document.getElementById('clear-all-pages');
  const pages = getMyPages();

  if (pages.length === 0) {
    list.innerHTML = '<p class="empty-state">No pages yet. Upload an HTML file to get started.</p>';
    clearAllBtn.classList.add('hidden');
    return;
  }

  clearAllBtn.classList.remove('hidden');
  list.innerHTML = pages
    .map((p) => {
      const date = new Date(p.createdAt).toLocaleDateString();
      return `
        <div class="my-page-item" data-id="${p.id}">
          <div class="my-page-info">
            <a href="/view/${p.id}" target="_blank">${p.id}</a>
            <span class="my-page-meta">${date}</span>
          </div>
          <button class="btn-icon delete-page-btn" data-id="${p.id}" data-token="${p.deleteToken}" title="Delete">&times;</button>
        </div>
      `;
    })
    .join('');

  list.querySelectorAll('.delete-page-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('Delete this page?')) return;
      await deletePageFromServer(btn.dataset.id, btn.dataset.token);
      removeFromMyPages(btn.dataset.id);
      renderMyPages();
    });
  });
}

document.getElementById('clear-all-pages').addEventListener('click', () => {
  if (!confirm('Clear all pages from your list? (Pages will still be accessible until they expire.)')) return;
  localStorage.removeItem('htmldeploy_pages');
  renderMyPages();
});

renderMyPages();
