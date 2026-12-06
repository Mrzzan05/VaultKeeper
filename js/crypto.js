// Vault encryption: PBKDF2-SHA256 (key derivation) + AES-256-GCM (encryption).
// Everything uses the browser's built-in Web Crypto API; no third-party code.

const enc = new TextEncoder();
const dec = new TextDecoder();

export const KDF_ITERATIONS = 600_000; // OWASP guidance for PBKDF2-HMAC-SHA256
const MIN_ITERATIONS = 100_000;
const MAX_ITERATIONS = 10_000_000; // stops a malicious backup from freezing the tab
const AAD = enc.encode('vaultkeeper:v1');

export function toB64(bytes) {
  let s = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    s += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(s);
}

export function fromB64(str) {
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function randomBytes(n) {
  return crypto.getRandomValues(new Uint8Array(n));
}

async function deriveKey(password, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false, // key is not extractable
    ['encrypt', 'decrypt'],
  );
}

/** Start a new session (new random salt) from a master password. */
export async function createSession(password, iterations = KDF_ITERATIONS) {
  const salt = randomBytes(16);
  return { key: await deriveKey(password, salt, iterations), salt, iterations };
}

/** Encrypt any JSON-serialisable value. A fresh random IV is used every time. */
export async function seal(session, data) {
  const iv = randomBytes(12);
  const plaintext = enc.encode(JSON.stringify(data));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, session.key, plaintext),
  );
  return {
    v: 1,
    kdf: 'PBKDF2-SHA256',
    iterations: session.iterations,
    salt: toB64(session.salt),
    iv: toB64(iv),
    ct: toB64(ct),
  };
}

/**
 * Decrypt an envelope with the master password.
 * Returns { session, data }. Throws Error('WRONG_PASSWORD') if the password is
 * wrong or the data was tampered with, and Error('BAD_FORMAT') for invalid files.
 */
export async function open(password, envelope) {
  if (
    !envelope ||
    envelope.v !== 1 ||
    envelope.kdf !== 'PBKDF2-SHA256' ||
    typeof envelope.salt !== 'string' ||
    typeof envelope.iv !== 'string' ||
    typeof envelope.ct !== 'string' ||
    !Number.isInteger(envelope.iterations) ||
    envelope.iterations < MIN_ITERATIONS ||
    envelope.iterations > MAX_ITERATIONS
  ) {
    throw new Error('BAD_FORMAT');
  }
  let salt, iv, ct;
  try {
    salt = fromB64(envelope.salt);
    iv = fromB64(envelope.iv);
    ct = fromB64(envelope.ct);
  } catch {
    throw new Error('BAD_FORMAT');
  }
  const key = await deriveKey(password, salt, envelope.iterations);
  let plaintext;
  try {
    plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: AAD }, key, ct);
  } catch {
    throw new Error('WRONG_PASSWORD');
  }
  return {
    session: { key, salt, iterations: envelope.iterations },
    data: JSON.parse(dec.decode(plaintext)),
  };
}
