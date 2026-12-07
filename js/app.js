import {
  generatePassword, entropyBits, charKind, strengthOf, randomInt, CHARSETS, MIN_LENGTH,
  generatePassphrase, phraseEntropyBits, PHRASE_MIN, PHRASE_MAX, SEPARATORS,
} from './generator.js';
import { entriesFromCsv, dedupeKey, MAX_CSV_BYTES } from './csv.js';
import { createSession, seal, open } from './crypto.js';
import {
  loadEnvelope, saveEnvelope, wipeEnvelope, loadLang, saveLang, loadPrefs, savePrefs,
} from './storage.js';
import { t, setLang, getLang, detectLang, applyI18n } from './i18n.js';

const $ = (id) => document.getElementById(id);

const MIN_MASTER = 12;
const CLEAR_MS = 30_000;
const LOCK_CHOICES = [1, 5, 15, 30, 60];
const GEN_MAX = 64;
const DAY_MS = 86_400_000;
const BACKUP_MAX_AGE_DAYS = 30;

/* ------------------------------------------------------------------ state */

const state = {
  session: null, // { key, salt, iterations } — exists only while unlocked
  entries: [],
  currentPassword: '', // what the generator is showing
  editingId: null,
  entryFrom: 'vault',
  lastActive: Date.now(),
  bannerDismissed: false, // "Remind me later" lasts until the next lock
};

const prefs = loadSettings();

function loadSettings() {
  const saved = loadPrefs();
  const gen = { length: 20, lower: true, upper: true, digits: true, symbols: true, excludeAmbiguous: false, ...saved.gen };
  gen.length = Math.min(GEN_MAX, Math.max(MIN_LENGTH, Math.round(Number(gen.length)) || 20));
  const phrase = { words: 6, separator: 'hyphen', capitalize: false, number: false, ...saved.phrase };
  phrase.words = Math.min(PHRASE_MAX, Math.max(PHRASE_MIN, Math.round(Number(phrase.words)) || 6));
  if (!(phrase.separator in SEPARATORS)) phrase.separator = 'hyphen';
  phrase.capitalize = phrase.capitalize === true;
  phrase.number = phrase.number === true;
  const time = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
  return {
    gen,
    phrase,
    mode: saved.mode === 'passphrase' ? 'passphrase' : 'password',
    autoLockMin: LOCK_CHOICES.includes(saved.autoLockMin) ? saved.autoLockMin : 5,
    clearClipboard: saved.clearClipboard !== false,
    lastBackup: time(saved.lastBackup), // when a backup file was last downloaded
    lastChange: time(saved.lastChange), // when the vault last changed
  };
}

const num = (n) => n.toLocaleString(getLang() === 'fa' ? 'fa-IR' : 'en-US', { useGrouping: false });
const fmtDate = (ms) =>
  new Date(ms).toLocaleDateString(getLang() === 'fa' ? 'fa-IR' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' });
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* -------------------------------------------------------------- UI helpers */

function showMsg(el, text) {
  el.textContent = text || '';
  el.hidden = !text;
}

let toastTimer;
function toast(text, ms = 3200) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

async function busy(button, work) {
  const label = button.textContent;
  button.disabled = true;
  button.textContent = t('busy');
  await new Promise((r) => setTimeout(r, 30)); // let the browser paint before the heavy key derivation
  try {
    return await work();
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

function showScreen(name) {
  for (const id of ['setup', 'unlock', 'main']) $(`screen-${id}`).hidden = id !== name;
  $('session-actions').hidden = name !== 'main';
  const focusTarget = { setup: 'setup-pw', unlock: 'unlock-pw' }[name];
  if (focusTarget) $(focusTarget).focus();
}

/* ------------------------------------------------------------- persistence */

/** Encrypt and save `entries`; only replaces the in-memory list if saving worked. */
async function persist(entries) {
  try {
    saveEnvelope(await seal(state.session, { version: 1, entries }));
    state.entries = entries;
    prefs.lastChange = Date.now();
    savePrefs(prefs);
    updateBanner();
    return true;
  } catch {
    toast(t('err.saveFailed'));
    return false;
  }
}

/* ------------------------------------------------- backup reminder + storage */

/** What the reminder should say, or null when no reminder is needed. */
function backupStatus() {
  if (state.entries.length === 0) return null;
  if (!prefs.lastBackup) return { kind: 'never' };
  const age = Date.now() - prefs.lastBackup;
  if (prefs.lastChange > prefs.lastBackup && age > BACKUP_MAX_AGE_DAYS * DAY_MS) {
    return { kind: 'old', days: Math.floor(age / DAY_MS) };
  }
  return null;
}

function updateBanner() {
  const status = state.session && !state.bannerDismissed ? backupStatus() : null;
  $('backup-banner').hidden = !status;
  if (status) {
    $('backup-banner-text').textContent = status.kind === 'never' ? t('banner.never') : t('banner.old', { days: status.days });
  }
}

/** Ask the browser not to delete this site's data when it runs low on space. */
function requestPersistence() {
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

async function updateSettingsStatus() {
  $('backup-status').textContent = prefs.lastBackup
    ? t('settings.lastBackup', { date: fmtDate(prefs.lastBackup) })
    : t('settings.noBackup');
  const line = $('persist-status');
  line.hidden = true;
  if (navigator.storage && navigator.storage.persisted) {
    try {
      const ok = await navigator.storage.persisted();
      line.textContent = t(ok ? 'settings.persist.yes' : 'settings.persist.no');
      line.hidden = false;
    } catch {
      /* leave hidden */
    }
  }
}

function sanitizeEntries(list) {
  if (!Array.isArray(list)) return [];
  const str = (v) => (typeof v === 'string' ? v : '');
  const time = (v) => (Number.isFinite(v) ? v : 0);
  return list
    .filter((e) => e && typeof e === 'object' && typeof e.id === 'string' && typeof e.password === 'string')
    .map((e) => ({
      id: e.id,
      title: str(e.title) || '—',
      username: str(e.username),
      password: e.password,
      url: str(e.url),
      notes: str(e.notes),
      createdAt: time(e.createdAt),
      updatedAt: time(e.updatedAt),
    }));
}

function errorText(err) {
  switch (err && err.message) {
    case 'WRONG_PASSWORD': return t('err.wrongPassword');
    case 'NO_FILE': return t('err.chooseFile');
    default: return t('err.badFile');
  }
}

async function readBackup(fileEl, pwEl) {
  const file = fileEl.files[0];
  if (!file) throw new Error('NO_FILE');
  if (file.size > 20_000_000) throw new Error('BAD_FORMAT');
  let envelope;
  try {
    envelope = JSON.parse(await file.text());
  } catch {
    throw new Error('BAD_FORMAT');
  }
  const { session, data } = await open(pwEl.value, envelope);
  return { session, entries: sanitizeEntries(data && data.entries) };
}

/* ----------------------------------------------------------- lock / unlock */

function enterVault() {
  state.lastActive = Date.now();
  showScreen('main');
  switchTab('generator');
  syncGenControls();
  generate(true);
  renderVault();
  state.bannerDismissed = false;
  updateBanner();
  requestPersistence();
}

let clipTimer = null;
function clearClipboardNow() {
  if (clipTimer) {
    clearTimeout(clipTimer);
    clipTimer = null;
    navigator.clipboard.writeText('').catch(() => {});
  }
}

function lockVault(idle = false) {
  clearClipboardNow();
  state.session = null;
  state.entries = [];
  state.currentPassword = '';
  state.editingId = null;
  state.bannerDismissed = false;
  $('backup-banner').hidden = true;
  $('gen-output').replaceChildren();
  $('vault-list').replaceChildren();
  $('vault-search').value = '';
  for (const id of ['dlg-entry', 'dlg-settings']) if ($(id).open) $(id).close();
  clearSettingsFields();
  $('unlock-pw').value = '';
  showMsg($('unlock-error'), '');
  showMsg($('unlock-notice'), idle ? t('notice.locked', { min: prefs.autoLockMin }) : '');
  showScreen('unlock');
}

function checkIdle() {
  if (!state.session) return;
  if (Date.now() - state.lastActive > prefs.autoLockMin * 60_000) lockVault(true);
}

function eraseEverything() {
  wipeEnvelope();
  clearClipboardNow();
  state.session = null;
  state.entries = [];
  for (const id of ['dlg-entry', 'dlg-settings']) if ($(id).open) $(id).close();
  clearSettingsFields();
  showScreen('setup');
}

/* ------------------------------------------------------------- setup screen */

function checkNewMaster(pw, pw2) {
  if ([...pw].length < MIN_MASTER) return t('err.tooShort');
  if (pw !== pw2) return t('err.mismatch');
  return '';
}

function updateSetupMeter() {
  const pw = $('setup-pw').value;
  const meter = $('setup-meter');
  meter.hidden = !pw;
  if (!pw) return;
  const { level } = strengthOf(pw);
  meter.dataset.level = String(level);
  $('setup-meter-label').textContent = t(`strength.${level}`);
}

/* --------------------------------------------------------------- generator */

const hasType = (g) => g.lower || g.upper || g.digits || g.symbols;
const isPhrase = () => prefs.mode === 'passphrase';
/** A passphrase can always be made; a password needs at least one character type ticked. */
const canGenerate = () => isPhrase() || hasType(prefs.gen);
const makeSecret = () => (isPhrase() ? generatePassphrase(prefs.phrase) : generatePassword(prefs.gen));
const currentEntropy = () => (isPhrase() ? phraseEntropyBits(prefs.phrase) : entropyBits(prefs.gen));

function applyMode() {
  $('mode-password').checked = !isPhrase();
  $('mode-phrase').checked = isPhrase();
  $('opts-password').hidden = isPhrase();
  $('opts-phrase').hidden = !isPhrase();
  $('gen-output').classList.toggle('pw-phrase', isPhrase());
}

function syncGenControls() {
  const g = prefs.gen;
  $('gen-length').value = g.length;
  $('gen-lower').checked = g.lower;
  $('gen-upper').checked = g.upper;
  $('gen-digits').checked = g.digits;
  $('gen-symbols').checked = g.symbols;
  $('gen-ambiguous').checked = g.excludeAmbiguous;
  $('gen-length-out').textContent = num(g.length);
  const p = prefs.phrase;
  $('phrase-words').value = p.words;
  $('phrase-sep').value = p.separator;
  $('phrase-cap').checked = p.capitalize;
  $('phrase-num').checked = p.number;
  $('phrase-words-out').textContent = num(p.words);
  applyMode();
}

function readGenControls() {
  prefs.mode = $('mode-phrase').checked ? 'passphrase' : 'password';
  const g = prefs.gen;
  g.length = Number($('gen-length').value);
  g.lower = $('gen-lower').checked;
  g.upper = $('gen-upper').checked;
  g.digits = $('gen-digits').checked;
  g.symbols = $('gen-symbols').checked;
  g.excludeAmbiguous = $('gen-ambiguous').checked;
  $('gen-length-out').textContent = num(g.length);
  const p = prefs.phrase;
  p.words = Number($('phrase-words').value);
  p.separator = $('phrase-sep').value;
  p.capitalize = $('phrase-cap').checked;
  p.number = $('phrase-num').checked;
  $('phrase-words-out').textContent = num(p.words);
  applyMode();
  savePrefs(prefs);
}

function paint(pw) {
  const wrap = document.createElement('span');
  wrap.className = 'pw-inner';
  for (const c of pw) {
    const s = document.createElement('span');
    s.className = `ch ch-${charKind(c)}`;
    s.textContent = c;
    wrap.append(s);
  }
  $('gen-output').replaceChildren(wrap);
}

// A short "combination lock" roll: characters settle left to right.
let rollFrame = 0;
function rollTo(finalPw) {
  const pool = [...Object.values(CHARSETS).join('')];
  const chars = [...finalPw];
  const steps = 16;
  let step = 0;
  cancelAnimationFrame(rollFrame);
  const tick = () => {
    step += 1;
    const settled = Math.floor((step / steps) * chars.length);
    paint(chars.map((c, i) => (i < settled ? c : pool[randomInt(pool.length)])).join(''));
    if (step < steps) rollFrame = requestAnimationFrame(tick);
    else paint(finalPw);
  };
  tick();
}

function generate(animate) {
  readGenControls();
  showMsg($('gen-error'), '');
  if (!canGenerate()) {
    showMsg($('gen-error'), t('err.noType'));
    return;
  }
  const pw = makeSecret();
  state.currentPassword = pw;
  $('gen-entropy').textContent = t('gen.entropy', { bits: currentEntropy() });
  if (animate && !reducedMotion()) rollTo(pw);
  else {
    cancelAnimationFrame(rollFrame);
    paint(pw);
  }
}

/* ---------------------------------------------------------------- clipboard */

async function copyText(text, secret) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    toast(t('err.copyFailed'));
    return;
  }
  if (secret && prefs.clearClipboard) {
    clearTimeout(clipTimer);
    clipTimer = setTimeout(() => {
      clipTimer = null;
      navigator.clipboard.writeText('').catch(() => {});
    }, CLEAR_MS);
    toast(t('toast.copiedClear'));
  } else {
    toast(t('toast.copied'));
  }
}

/* -------------------------------------------------------------------- vault */

function switchTab(name) {
  for (const tab of document.querySelectorAll('[role="tab"]')) {
    const on = tab.dataset.tab === name;
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
  }
  $('panel-generator').hidden = name !== 'generator';
  $('panel-vault').hidden = name !== 'vault';
}

function renderVault() {
  const raw = $('vault-search').value.trim();
  const q = raw.toLowerCase();
  const items = state.entries
    .filter((e) => !q || [e.title, e.username, e.url].some((v) => v.toLowerCase().includes(q)))
    .sort((a, b) => a.title.localeCompare(b.title, getLang()));

  const list = $('vault-list');
  list.replaceChildren();
  list.hidden = items.length === 0;
  $('vault-empty').hidden = items.length > 0;
  if (!items.length) {
    const none = state.entries.length === 0;
    $('vault-empty-title').textContent = none ? t('vault.empty.title') : t('vault.noMatch', { q: raw });
    $('vault-empty-body').textContent = none ? t('vault.empty.body') : '';
    $('vault-empty-body').hidden = !none;
    return;
  }

  for (const e of items) {
    const li = document.createElement('li');
    li.dataset.id = e.id;

    const main = document.createElement('button');
    main.type = 'button';
    main.className = 'row-main';
    main.dataset.action = 'edit';
    const title = document.createElement('span');
    title.className = 'row-title';
    title.textContent = e.title;
    main.append(title);
    if (e.username) {
      const sub = document.createElement('span');
      sub.className = 'row-sub';
      sub.textContent = e.username;
      main.append(sub);
    }

    const actions = document.createElement('span');
    actions.className = 'row-actions';
    if (e.username) actions.append(rowButton('copy-user', t('copy.username')));
    actions.append(rowButton('copy-pass', t('copy.password')));

    li.append(main, actions);
    list.append(li);
  }
}

function rowButton(action, label) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn btn-small';
  b.dataset.action = action;
  b.textContent = label;
  return b;
}

/* -------------------------------------------------------------- entry dialog */

function openEntry(id, preset = {}) {
  state.editingId = id;
  const e = id ? state.entries.find((x) => x.id === id) : null;
  $('entry-heading').textContent = t(e ? 'entry.edit' : 'entry.new');
  $('btn-entry-save').textContent = t(e ? 'entry.saveEdit' : 'entry.saveNew');
  $('entry-title').value = e ? e.title : preset.title || '';
  $('entry-username').value = e ? e.username : preset.username || '';
  $('entry-password').value = e ? e.password : preset.password || '';
  $('entry-url').value = e ? e.url : preset.url || '';
  $('entry-notes').value = e ? e.notes : preset.notes || '';
  $('entry-password').type = 'password';
  $('btn-entry-show').textContent = t('entry.show');
  $('btn-entry-delete').hidden = !e;
  showMsg($('entry-error'), '');
  $('dlg-entry').showModal();
  $('entry-title').focus();
}

function clearEntryFields() {
  for (const id of ['entry-title', 'entry-username', 'entry-password', 'entry-url', 'entry-notes']) $(id).value = '';
  $('entry-password').type = 'password';
}

/* ----------------------------------------------------------- settings dialog */

function fillAutolockOptions() {
  const select = $('set-autolock');
  select.replaceChildren(
    ...LOCK_CHOICES.map((n) => {
      const o = document.createElement('option');
      o.value = String(n);
      o.textContent = t('settings.minutes', { n });
      return o;
    }),
  );
  select.value = String(prefs.autoLockMin);
}

function clearSettingsFields() {
  for (const id of [
    'import-file', 'import-pw', 'change-current', 'change-new', 'change-new2',
    'setup-pw', 'setup-pw2', 'setup-import-file', 'setup-import-pw', 'csv-file',
  ]) $(id).value = '';
  for (const id of ['setup-pw', 'setup-pw2', 'change-new', 'change-new2']) $(id).type = 'password';
  for (const id of [
    'import-error', 'change-error', 'setup-error', 'setup-import-error', 'csv-error',
    'setup-suggest-note', 'change-suggest-note',
  ]) showMsg($(id), '');
  $('setup-meter').hidden = true;
}

/** Fill a new-master-password pair with a random 6-word passphrase, shown so it can be written down. */
function suggestPassphrase(pwEl, pw2El, noteEl) {
  const phrase = generatePassphrase({ words: 6, separator: 'hyphen', capitalize: false, number: false });
  pwEl.value = phrase;
  pw2El.value = phrase;
  pwEl.type = 'text';
  pw2El.type = 'text';
  showMsg(noteEl, t('setup.suggest.note'));
  pwEl.dispatchEvent(new Event('input'));
}

function openSettings() {
  fillAutolockOptions();
  $('set-clipboard').checked = prefs.clearClipboard;
  clearSettingsFields();
  updateSettingsStatus();
  $('dlg-settings').showModal();
}

function exportBackup() {
  const envelope = loadEnvelope();
  if (!envelope) return;
  const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `vaultkeeper-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  prefs.lastBackup = Date.now();
  savePrefs(prefs);
  updateBanner();
  if ($('dlg-settings').open) updateSettingsStatus();
}

/* ------------------------------------------------------------------ language */

function refreshLanguage() {
  setLang(getLang());
  applyI18n();
  const other = getLang() === 'fa' ? 'en' : 'fa';
  $('btn-lang').textContent = t('lang.other');
  $('btn-lang').lang = other;
  $('btn-entry-save').textContent = t(state.editingId ? 'entry.saveEdit' : 'entry.saveNew');
  if ($('dlg-entry').open) {
    $('entry-heading').textContent = t(state.editingId ? 'entry.edit' : 'entry.new');
    $('btn-entry-show').textContent = t($('entry-password').type === 'password' ? 'entry.show' : 'entry.hide');
  }
  if ($('dlg-settings').open) {
    fillAutolockOptions();
    updateSettingsStatus();
  }
  if (state.session) {
    $('gen-length-out').textContent = num(prefs.gen.length);
    $('phrase-words-out').textContent = num(prefs.phrase.words);
    if (canGenerate()) $('gen-entropy').textContent = t('gen.entropy', { bits: currentEntropy() });
    updateBanner();
    renderVault();
  } else if (!$('unlock-notice').hidden) {
    showMsg($('unlock-notice'), t('notice.locked', { min: prefs.autoLockMin }));
  }
  updateSetupMeter();
}

/* ------------------------------------------------------------------- wiring */

function wire() {
  // activity tracking for auto-lock
  const touch = () => { state.lastActive = Date.now(); };
  for (const ev of ['pointerdown', 'keydown', 'input', 'scroll']) {
    document.addEventListener(ev, touch, { capture: true, passive: true });
  }
  setInterval(checkIdle, 5000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkIdle();
  });

  $('btn-lang').addEventListener('click', () => {
    setLang(getLang() === 'fa' ? 'en' : 'fa');
    saveLang(getLang());
    refreshLanguage();
  });
  $('btn-lock').addEventListener('click', () => lockVault(false));
  $('btn-settings').addEventListener('click', openSettings);
  $('btn-settings-close').addEventListener('click', () => $('dlg-settings').close());
  $('dlg-settings').addEventListener('close', clearSettingsFields);

  // setup
  $('setup-pw').addEventListener('input', updateSetupMeter);
  $('btn-setup-suggest').addEventListener('click', () =>
    suggestPassphrase($('setup-pw'), $('setup-pw2'), $('setup-suggest-note')));
  $('btn-change-suggest').addEventListener('click', () =>
    suggestPassphrase($('change-new'), $('change-new2'), $('change-suggest-note')));
  $('form-setup').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const problem = checkNewMaster($('setup-pw').value, $('setup-pw2').value);
    showMsg($('setup-error'), problem);
    if (problem) return;
    await busy($('btn-setup'), async () => {
      state.session = await createSession($('setup-pw').value);
      if (await persist([])) {
        clearSettingsFields();
        enterVault();
      } else {
        state.session = null;
      }
    });
  });
  $('btn-setup-import').addEventListener('click', () => {
    $('form-setup-import').hidden = !$('form-setup-import').hidden;
  });
  $('form-setup-import').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    showMsg($('setup-import-error'), '');
    await busy($('btn-setup-import-go'), async () => {
      try {
        const { session, entries } = await readBackup($('setup-import-file'), $('setup-import-pw'));
        state.session = session;
        if (await persist(entries)) {
          // The vault now matches the backup file the person just chose, so it counts as backed up.
          prefs.lastBackup = Date.now();
          savePrefs(prefs);
          clearSettingsFields();
          enterVault();
        } else {
          state.session = null;
        }
      } catch (err) {
        showMsg($('setup-import-error'), errorText(err));
      }
    });
  });

  // unlock
  $('form-unlock').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    showMsg($('unlock-error'), '');
    const envelope = loadEnvelope();
    await busy($('btn-unlock'), async () => {
      try {
        const { session, data } = await open($('unlock-pw').value, envelope);
        state.session = session;
        state.entries = sanitizeEntries(data && data.entries);
        $('unlock-pw').value = '';
        showMsg($('unlock-notice'), '');
        enterVault();
      } catch (err) {
        showMsg($('unlock-error'), err.message === 'WRONG_PASSWORD' ? t('err.wrongPassword') : t('err.corrupt'));
        $('unlock-pw').select();
      }
    });
  });
  $('btn-unlock-reset').addEventListener('click', () => {
    if (window.confirm(t('confirm.erase'))) eraseEverything();
  });

  // tabs
  for (const tab of document.querySelectorAll('[role="tab"]')) {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
    tab.addEventListener('keydown', (ev) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) return;
      ev.preventDefault();
      const next = tab.dataset.tab === 'generator' ? 'vault' : 'generator';
      switchTab(next);
      $(`tab-${next}`).focus();
    });
  }

  // generator
  for (const id of [
    'mode-password', 'mode-phrase',
    'gen-length', 'gen-lower', 'gen-upper', 'gen-digits', 'gen-symbols', 'gen-ambiguous',
    'phrase-words', 'phrase-sep', 'phrase-cap', 'phrase-num',
  ]) {
    $(id).addEventListener('input', () => generate(false));
  }

  // backup reminder
  $('btn-banner-backup').addEventListener('click', exportBackup);
  $('btn-banner-later').addEventListener('click', () => {
    state.bannerDismissed = true;
    updateBanner();
  });
  $('btn-gen-new').addEventListener('click', () => generate(true));
  $('btn-gen-copy').addEventListener('click', () => {
    if (state.currentPassword) copyText(state.currentPassword, true);
  });
  $('btn-gen-save').addEventListener('click', () => {
    if (!state.currentPassword) return;
    state.entryFrom = 'generator';
    openEntry(null, { password: state.currentPassword });
  });

  // vault list
  $('vault-search').addEventListener('input', renderVault);
  $('btn-add').addEventListener('click', () => {
    state.entryFrom = 'vault';
    openEntry(null);
  });
  $('vault-list').addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-action]');
    const li = ev.target.closest('li[data-id]');
    if (!btn || !li) return;
    const entry = state.entries.find((e) => e.id === li.dataset.id);
    if (!entry) return;
    if (btn.dataset.action === 'edit') {
      state.entryFrom = 'vault';
      openEntry(entry.id);
    } else if (btn.dataset.action === 'copy-user') copyText(entry.username, false);
    else if (btn.dataset.action === 'copy-pass') copyText(entry.password, true);
  });

  // entry dialog
  $('dlg-entry').addEventListener('close', clearEntryFields);
  $('btn-entry-cancel').addEventListener('click', () => $('dlg-entry').close());
  $('btn-entry-show').addEventListener('click', () => {
    const input = $('entry-password');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    $('btn-entry-show').textContent = t(show ? 'entry.hide' : 'entry.show');
  });
  $('btn-entry-gen').addEventListener('click', () => {
    if (!canGenerate()) {
      showMsg($('entry-error'), t('err.noType'));
      return;
    }
    showMsg($('entry-error'), '');
    $('entry-password').value = makeSecret();
    $('entry-password').type = 'text';
    $('btn-entry-show').textContent = t('entry.hide');
  });
  $('form-entry').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const title = $('entry-title').value.trim();
    const password = $('entry-password').value;
    if (!title || !password) {
      showMsg($('entry-error'), t('err.required'));
      return;
    }
    const now = Date.now();
    const fields = {
      title,
      username: $('entry-username').value.trim(),
      password,
      url: $('entry-url').value.trim(),
      notes: $('entry-notes').value,
    };
    const next = state.editingId
      ? state.entries.map((e) => (e.id === state.editingId ? { ...e, ...fields, updatedAt: now } : e))
      : [...state.entries, { id: crypto.randomUUID(), ...fields, createdAt: now, updatedAt: now }];
    if (await persist(next)) {
      $('dlg-entry').close();
      if (state.entryFrom === 'generator') switchTab('vault');
      renderVault();
      toast(t('toast.saved'));
    }
  });
  $('btn-entry-delete').addEventListener('click', async () => {
    const entry = state.entries.find((e) => e.id === state.editingId);
    if (!entry || !window.confirm(t('confirm.delete', { name: entry.title }))) return;
    if (await persist(state.entries.filter((e) => e.id !== entry.id))) {
      $('dlg-entry').close();
      renderVault();
      toast(t('toast.deleted'));
    }
  });

  // settings dialog
  $('set-autolock').addEventListener('change', () => {
    prefs.autoLockMin = Number($('set-autolock').value);
    savePrefs(prefs);
  });
  $('set-clipboard').addEventListener('change', () => {
    prefs.clearClipboard = $('set-clipboard').checked;
    savePrefs(prefs);
  });
  $('btn-export').addEventListener('click', exportBackup);
  $('form-csv').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const err = $('csv-error');
    showMsg(err, '');
    const file = $('csv-file').files[0];
    if (!file) return showMsg(err, t('err.chooseFile'));
    if (file.size > MAX_CSV_BYTES) return showMsg(err, t('err.csvBig'));
    let parsed;
    try {
      parsed = entriesFromCsv(await file.text());
    } catch (e) {
      return showMsg(err, e.message === 'TOO_BIG' ? t('err.csvBig') : t('err.csv'));
    }
    const seen = new Set(state.entries.map(dedupeKey));
    const now = Date.now();
    const fresh = [];
    let dup = 0;
    for (const e of parsed.entries) {
      const key = dedupeKey(e);
      if (seen.has(key)) {
        dup += 1;
        continue;
      }
      seen.add(key);
      fresh.push({ id: crypto.randomUUID(), ...e, createdAt: now, updatedAt: now });
    }
    if (!fresh.length) return showMsg(err, t('err.csvNone'));
    if (await persist([...state.entries, ...fresh])) {
      $('csv-file').value = '';
      renderVault();
      toast(t('csv.result', { added: fresh.length, dup, skipped: parsed.skipped }), 7000);
    }
  });
  $('form-import').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    showMsg($('import-error'), '');
    await busy(ev.submitter || $('form-import').querySelector('button[type="submit"]'), async () => {
      try {
        const { entries } = await readBackup($('import-file'), $('import-pw'));
        const merged = new Map(state.entries.map((e) => [e.id, e]));
        let added = 0;
        for (const e of entries) {
          const current = merged.get(e.id);
          if (!current) {
            merged.set(e.id, e);
            added += 1;
          } else if (e.updatedAt > current.updatedAt) merged.set(e.id, e);
        }
        if (await persist([...merged.values()])) {
          $('import-file').value = '';
          $('import-pw').value = '';
          renderVault();
          toast(t('import.merged', { n: added }));
        }
      } catch (err) {
        showMsg($('import-error'), errorText(err));
      }
    });
  });
  $('form-change').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    showMsg($('change-error'), '');
    await busy(ev.submitter || $('form-change').querySelector('button[type="submit"]'), async () => {
      try {
        await open($('change-current').value, loadEnvelope());
      } catch {
        showMsg($('change-error'), t('err.wrongPassword'));
        return;
      }
      const problem = checkNewMaster($('change-new').value, $('change-new2').value);
      if (problem) {
        showMsg($('change-error'), problem);
        return;
      }
      const previous = state.session;
      state.session = await createSession($('change-new').value);
      if (await persist(state.entries)) {
        for (const id of ['change-current', 'change-new', 'change-new2']) $(id).value = '';
        for (const id of ['change-new', 'change-new2']) $(id).type = 'password';
        showMsg($('change-suggest-note'), '');
        toast(t('toast.changed'));
      } else {
        state.session = previous;
      }
    });
  });
  $('btn-erase').addEventListener('click', () => {
    if (window.confirm(t('confirm.erase'))) eraseEverything();
  });
}

/* --------------------------------------------------------------------- boot */

function boot() {
  setLang(loadLang() || detectLang());
  applyI18n();
  $('btn-lang').textContent = t('lang.other');
  $('btn-lang').lang = getLang() === 'fa' ? 'en' : 'fa';

  if (!(window.isSecureContext && globalThis.crypto && crypto.subtle)) {
    $('unsupported').hidden = false;
    for (const id of ['setup', 'unlock', 'main']) $(`screen-${id}`).hidden = true;
    return;
  }

  wire();
  showScreen(loadEnvelope() ? 'unlock' : 'setup');

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

boot();
