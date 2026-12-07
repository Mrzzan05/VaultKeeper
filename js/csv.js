// Reads password exports (CSV) from other managers: Chrome, Edge, Firefox, Bitwarden,
// LastPass, 1Password and KeePass. Pure functions with no DOM access, so they are easy to test.

export const MAX_CSV_BYTES = 5_000_000;
export const MAX_CSV_ROWS = 20_000;

/** Pick the delimiter (comma, semicolon or tab) that appears most in the header line. */
export function detectDelimiter(text) {
  const head = text.replace(/^﻿/, '').split(/\r?\n/, 1)[0] || '';
  let best = ',';
  let bestCount = 0;
  for (const d of [',', ';', '\t']) {
    const n = head.split(d).length - 1;
    if (n > bestCount) {
      best = d;
      bestCount = n;
    }
  }
  return best;
}

/** RFC 4180 parser: quoted fields, doubled quotes, line breaks inside quotes, CRLF or LF. */
export function parseCsv(text, delimiter = ',') {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"' && field === '') {
      inQuotes = true;
    } else if (c === delimiter) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}

// Column names are compared in lowercase with everything except letters and digits removed.
const COLUMNS = {
  title: ['name', 'title', 'accountname', 'account'],
  username: ['username', 'loginusername', 'loginname', 'login', 'userid', 'user', 'emailaddress', 'email'],
  password: ['password', 'loginpassword', 'pass'],
  url: ['url', 'loginuri', 'website', 'weburl', 'uri', 'site'],
  notes: ['notes', 'note', 'extra', 'comments', 'comment'],
  totp: ['totp', 'logintotp', 'otpauth'],
};

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

function columnIndexes(header) {
  const names = header.map(norm);
  const found = {};
  for (const [field, candidates] of Object.entries(COLUMNS)) {
    for (const c of candidates) {
      const i = names.indexOf(c);
      if (i !== -1) {
        found[field] = i;
        break;
      }
    }
  }
  return found;
}

function hostOf(url) {
  try {
    const h = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(url) ? url : `https://${url}`).hostname;
    return h.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/**
 * Turn CSV text into vault entries.
 * Returns { entries: [{title, username, password, url, notes}], skipped }.
 * `skipped` counts rows without a password (secure notes, cards, empty rows).
 * Throws Error('BAD_CSV') when there is no password column, Error('TOO_BIG') when over the limits.
 */
export function entriesFromCsv(text) {
  if (typeof text !== 'string' || text.length > MAX_CSV_BYTES) throw new Error('TOO_BIG');
  const rows = parseCsv(text, detectDelimiter(text));
  if (rows.length - 1 > MAX_CSV_ROWS) throw new Error('TOO_BIG');
  if (rows.length === 0) throw new Error('BAD_CSV');

  const col = columnIndexes(rows[0]);
  if (col.password === undefined) throw new Error('BAD_CSV');
  const cell = (row, field) => (col[field] === undefined ? '' : (row[col[field]] ?? '').trim());

  const entries = [];
  let skipped = 0;
  for (const row of rows.slice(1)) {
    const password = row[col.password] ?? ''; // keep exactly as exported, spaces included
    if (!password) {
      skipped += 1;
      continue;
    }
    const url = cell(row, 'url');
    const username = cell(row, 'username');
    let notes = (row[col.notes] ?? '').trim();
    const totp = cell(row, 'totp');
    if (totp) notes = notes ? `${notes}\nTOTP: ${totp}` : `TOTP: ${totp}`;
    entries.push({
      title: cell(row, 'title') || hostOf(url) || username || '—',
      username,
      password,
      url,
      notes,
    });
  }
  return { entries, skipped };
}

/** Two entries are the same login when name, username, website and password all match. */
export function dedupeKey(e) {
  const n = (s) => String(s ?? '').trim().toLowerCase();
  return [n(e.title), n(e.username), n(e.url), e.password].join('\u0000');
}
