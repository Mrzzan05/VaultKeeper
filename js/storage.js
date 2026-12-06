// Persists only the *encrypted* vault envelope in the browser's localStorage.
// The master password and decrypted data are never written anywhere.

const KEY = 'vaultkeeper.vault.v1';
const LANG_KEY = 'vaultkeeper.lang';

export function loadEnvelope() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveEnvelope(envelope) {
  localStorage.setItem(KEY, JSON.stringify(envelope));
}

export function wipeEnvelope() {
  localStorage.removeItem(KEY);
}

export function loadLang() {
  try {
    return localStorage.getItem(LANG_KEY);
  } catch {
    return null;
  }
}

// Non-sensitive preferences (generator options, auto-lock time). Never passwords.
const PREFS_KEY = 'vaultkeeper.prefs';

export function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

export function saveLang(lang) {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    /* ignore */
  }
}
