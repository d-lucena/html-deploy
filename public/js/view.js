(async function () {
  const path = window.location.pathname;
  const match = path.match(/^\/view\/([a-zA-Z0-9_-]+)$/);
  if (!match) {
    showError('Invalid page URL.');
    return;
  }
  const pageId = match[1];
  const fragment = window.location.hash.slice(1);

  const passwordPrompt = document.getElementById('password-prompt');
  const viewLoading = document.getElementById('view-loading');
  const viewError = document.getElementById('view-error');
  const viewContent = document.getElementById('view-content');
  const contentFrame = document.getElementById('content-frame');
  const passwordForm = document.getElementById('password-form');
  const viewPassword = document.getElementById('view-password');
  const passwordError = document.getElementById('password-error');
  const unlockBtn = document.getElementById('unlock-btn');

  // Check if page exists
  try {
    const metaRes = await fetch(`/api/pages/${pageId}/meta`);
    if (!metaRes.ok) {
      showError('Page not found or expired.');
      return;
    }
  } catch {
    showError('Failed to load page. Please try again.');
    return;
  }

  if (fragment) {
    // Direct link: decrypt with key from fragment
    viewLoading.classList.remove('hidden');
    try {
      const res = await fetch(`/api/pages/${pageId}`);
      if (!res.ok) {
        showError('Page not found or expired.');
        return;
      }
      const data = await res.json();
      const html = await decryptWithKey(data.encrypted_data, fragment, data.iv);
      renderContent(html);
    } catch {
      showError('Decryption failed. The link may be corrupted.');
    }
  } else {
    // Password mode: show prompt
    passwordPrompt.classList.remove('hidden');
  }

  // Password form
  passwordForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = viewPassword.value;
    if (!password) return;

    passwordError.classList.add('hidden');
    unlockBtn.disabled = true;
    unlockBtn.textContent = 'Unlocking...';

    try {
      const res = await fetch(`/api/pages/${pageId}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      if (res.status === 401) {
        passwordError.classList.remove('hidden');
        unlockBtn.disabled = false;
        unlockBtn.textContent = 'Unlock';
        return;
      }

      if (!res.ok) {
        showError('Page not found or expired.');
        return;
      }

      const data = await res.json();
      const html = await decrypt(data.encrypted_data, password, data.salt, data.iv);
      renderContent(html);
    } catch {
      showError('Decryption failed. Please check your password and try again.');
    }

    unlockBtn.disabled = false;
    unlockBtn.textContent = 'Unlock';
  });

  function renderContent(html) {
    viewLoading.classList.add('hidden');
    passwordPrompt.classList.add('hidden');
    viewError.classList.add('hidden');
    viewContent.classList.remove('hidden');
    contentFrame.srcdoc = html;
    document.querySelector('header').style.display = 'none';
    document.querySelector('.view-container').classList.add('fullscreen');
  }

  function showError(message) {
    viewLoading.classList.add('hidden');
    passwordPrompt.classList.add('hidden');
    document.getElementById('error-message').textContent = message;
    viewError.classList.remove('hidden');
  }
})();
