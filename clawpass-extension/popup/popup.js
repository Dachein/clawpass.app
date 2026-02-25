const API_BASE = 'https://api.clawpass.app';
const STORAGE_KEY = 'clawpass_jwt';

function getApiBase() {
  return chrome.storage.local.get('clawpass_api_base').then((r) => r.clawpass_api_base || API_BASE);
}

function getStoredToken() {
  return chrome.storage.local.get(STORAGE_KEY).then((r) => r[STORAGE_KEY] || null);
}

function setStoredToken(token) {
  return chrome.storage.local.set({ [STORAGE_KEY]: token });
}

function clearStoredToken() {
  return chrome.storage.local.remove(STORAGE_KEY);
}

function showSection(id) {
  document.querySelectorAll('.section').forEach((el) => el.classList.add('hidden'));
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
}

function showAuth() {
  showSection('auth-section');
  document.getElementById('main-section').classList.add('hidden');
  document.getElementById('auth-section').classList.remove('hidden');
  document.getElementById('login-form').classList.remove('hidden');
  document.getElementById('signup-form').classList.add('hidden');
  document.getElementById('auth-error').textContent = '';
}

function showMain() {
  document.getElementById('auth-section').classList.add('hidden');
  document.getElementById('main-section').classList.remove('hidden');
  showSection('main-section');
  loadDomainList();
}

async function apiFetch(path, options = {}) {
  const base = await getApiBase();
  const token = await getStoredToken();
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${base.replace(/\/$/, '')}${path}`, { ...options, headers });
  return res;
}

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const btn = document.getElementById('login-btn');
  const errEl = document.getElementById('auth-error');
  errEl.textContent = '';
  btn.disabled = true;
  try {
    const base = await getApiBase();
    const res = await fetch(`${base.replace(/\/$/, '')}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      errEl.textContent = data.msg || data.error_description || data.error || 'Login failed';
      return;
    }
    const token = data.access_token;
    if (!token) {
      errEl.textContent = 'No token in response';
      return;
    }
    await setStoredToken(token);
    showMain();
  } finally {
    btn.disabled = false;
  }
});

document.getElementById('show-signup').addEventListener('click', (e) => {
  e.preventDefault();
  document.getElementById('login-form').classList.add('hidden');
  document.getElementById('signup-form').classList.remove('hidden');
  document.getElementById('auth-error').textContent = '';
});

document.getElementById('signup-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('signup-email').value.trim();
  const password = document.getElementById('signup-password').value;
  const btn = document.getElementById('signup-btn');
  const errEl = document.getElementById('auth-error');
  errEl.textContent = '';
  btn.disabled = true;
  try {
    const base = await getApiBase();
    const res = await fetch(`${base.replace(/\/$/, '')}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      errEl.textContent = data.msg || data.message || data.error_description || 'Signup failed';
      return;
    }
    const token = data.access_token;
    if (token) {
      await setStoredToken(token);
      showMain();
    } else {
      errEl.textContent = 'Account created. Please sign in.';
      document.getElementById('signup-form').classList.add('hidden');
      document.getElementById('login-form').classList.remove('hidden');
      document.getElementById('email').value = email;
    }
  } finally {
    btn.disabled = false;
  }
});

document.getElementById('logout-btn').addEventListener('click', async () => {
  await clearStoredToken();
  showAuth();
});

async function loadDomainList() {
  const listEl = document.getElementById('domain-list');
  listEl.innerHTML = '';
  const res = await apiFetch('/cookies');
  if (!res.ok) {
    listEl.innerHTML = '<li class="meta">Failed to load. Sign in again?</li>';
    return;
  }
  const data = await res.json();
  const cookies = data.cookies || [];
  if (cookies.length === 0) {
    listEl.innerHTML = '<li class="meta">No saved domains. Use "Save cookies for this site" on a page.</li>';
    return;
  }
  for (const row of cookies) {
    const li = document.createElement('li');
    const exp = row.expires_at ? new Date(row.expires_at).toLocaleDateString() : '—';
    li.innerHTML = `<span class="domain">${escapeHtml(row.domain)}</span><span class="meta">${row.cookie_count} cookies · ${exp}</span>`;
    listEl.appendChild(li);
  }
}

function escapeHtml(s) {
  const div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}

document.getElementById('capture-btn').addEventListener('click', async () => {
  const statusEl = document.getElementById('capture-status');
  statusEl.textContent = 'Getting current tab...';
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url) {
      statusEl.textContent = 'No active tab or URL.';
      return;
    }
    let domain;
    try {
      const u = new URL(tab.url);
      domain = u.hostname;
    } catch {
      statusEl.textContent = 'Invalid URL.';
      return;
    }
    if (!domain) {
      statusEl.textContent = 'Could not get domain.';
      return;
    }
    statusEl.textContent = `Reading cookies for ${domain}...`;
    // Use url to get all cookies sent to this page (includes parent-domain cookies like .okjike.com)
    const cookies = await chrome.cookies.getAll({ url: tab.url });
    const payload = cookies.map((c) => ({
      name: c.name,
      value: c.value,
      domain: c.domain,
      path: c.path || '/',
      expires: c.expirationDate || 0,
      httpOnly: c.httpOnly,
      secure: c.secure,
      sameSite: c.sameSite === 'no_restriction' ? 'None' : c.sameSite === 'lax' ? 'Lax' : 'Strict',
    }));
    if (payload.length === 0) {
      statusEl.textContent = `No cookies found for ${domain}.`;
      return;
    }
    statusEl.textContent = `Uploading ${payload.length} cookies...`;
    const res = await apiFetch('/cookies', {
      method: 'POST',
      body: JSON.stringify({ domain, cookies: payload }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      statusEl.textContent = data.error || 'Upload failed.';
      return;
    }
    statusEl.textContent = `Saved ${payload.length} cookies for ${domain}.`;
    loadDomainList();
  } catch (e) {
    statusEl.textContent = e.message || 'Error.';
  }
});

document.getElementById('generate-md-btn').addEventListener('click', async () => {
  const statusEl = document.getElementById('md-status');
  statusEl.textContent = 'Generating...';
  try {
    const res = await apiFetch('/clawpass.md');
    if (!res.ok) {
      statusEl.textContent = 'Failed to generate. Sign in again?';
      return;
    }
    const text = await res.text();
    try {
      await navigator.clipboard.writeText(text);
      statusEl.textContent = 'Clawpass.md copied to clipboard.';
    } catch {
      const blob = new Blob([text], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Clawpass.md';
      a.click();
      URL.revokeObjectURL(url);
      statusEl.textContent = 'Clawpass.md downloaded.';
    }
  } catch (e) {
    statusEl.textContent = e.message || 'Error.';
  }
});

getStoredToken().then((token) => {
  if (token) showMain();
  else showAuth();
});
