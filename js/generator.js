// Password and passphrase generator. Uses only crypto.getRandomValues — never Math.random.

import { WORDS } from './wordlist.js';

export const CHARSETS = Object.freeze({
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?/~',
});

// Characters that are easy to confuse when read aloud or typed from paper.
const AMBIGUOUS = new Set('O0oIl1|`\'"');

export const MIN_LENGTH = 8;
export const MAX_LENGTH = 128;

/**
 * Uniform random integer in [0, max) using rejection sampling,
 * so there is no modulo bias.
 */
export function randomInt(max, rng = globalThis.crypto) {
  if (!Number.isInteger(max) || max <= 0 || max > 2 ** 32) {
    throw new RangeError('max must be an integer between 1 and 2^32');
  }
  const limit = Math.floor(2 ** 32 / max) * max;
  const buf = new Uint32Array(1);
  let x;
  do {
    rng.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return x % max;
}

function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, rng);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function activeSets(opts) {
  const sets = [];
  for (const name of ['lower', 'upper', 'digits', 'symbols']) {
    if (!opts[name]) continue;
    let chars = [...CHARSETS[name]];
    if (opts.excludeAmbiguous) chars = chars.filter((c) => !AMBIGUOUS.has(c));
    if (chars.length) sets.push(chars);
  }
  return sets;
}

/** Size of the pool the password is drawn from (used for entropy estimates). */
export function poolSize(opts) {
  return activeSets(opts).reduce((n, s) => n + s.length, 0);
}

/** Entropy estimate in bits: length * log2(pool size). */
export function entropyBits(opts) {
  const size = poolSize(opts);
  if (size < 2) return 0;
  return Math.round(opts.length * Math.log2(size));
}

/**
 * Generate a random password.
 * opts: { length, lower, upper, digits, symbols, excludeAmbiguous }
 * At least one character from every selected set is guaranteed.
 */
export function generatePassword(opts, rng = globalThis.crypto) {
  const length = Number(opts.length);
  if (!Number.isInteger(length) || length < MIN_LENGTH || length > MAX_LENGTH) {
    throw new RangeError(`length must be between ${MIN_LENGTH} and ${MAX_LENGTH}`);
  }
  const sets = activeSets(opts);
  if (sets.length === 0) throw new Error('Select at least one character type');
  if (length < sets.length) throw new RangeError('length is shorter than the number of selected types');

  const pool = sets.flat();
  const chars = sets.map((s) => s[randomInt(s.length, rng)]);
  while (chars.length < length) chars.push(pool[randomInt(pool.length, rng)]);
  return shuffle(chars, rng).join('');
}

/* ------------------------------------------------------------- passphrases */

export const PHRASE_MIN = 4;
export const PHRASE_MAX = 10;
export const SEPARATORS = Object.freeze({ hyphen: '-', space: ' ', dot: '.', none: '' });

function checkPhraseOpts(opts) {
  const words = Number(opts.words);
  if (!Number.isInteger(words) || words < PHRASE_MIN || words > PHRASE_MAX) {
    throw new RangeError(`words must be between ${PHRASE_MIN} and ${PHRASE_MAX}`);
  }
  if (!(opts.separator in SEPARATORS)) throw new RangeError('unknown separator');
  return words;
}

/**
 * Generate a passphrase from random dictionary words.
 * opts: { words, separator: 'hyphen'|'space'|'dot'|'none', capitalize, number }
 * `number` appends one random digit to one randomly chosen word.
 */
export function generatePassphrase(opts, rng = globalThis.crypto) {
  const count = checkPhraseOpts(opts);
  const picked = Array.from({ length: count }, () => WORDS[randomInt(WORDS.length, rng)]);
  if (opts.capitalize) {
    for (let i = 0; i < picked.length; i++) picked[i] = picked[i][0].toUpperCase() + picked[i].slice(1);
  }
  if (opts.number) {
    const at = randomInt(picked.length, rng);
    picked[at] += String(randomInt(10, rng));
  }
  return picked.join(SEPARATORS[opts.separator]);
}

/** Entropy in bits: every word is an independent uniform pick; the number adds position + digit. */
export function phraseEntropyBits(opts) {
  const count = checkPhraseOpts(opts);
  let bits = count * Math.log2(WORDS.length);
  if (opts.number) bits += Math.log2(count * 10);
  return Math.round(bits);
}

/** Classify a character for colouring in the UI. */
export function charKind(c) {
  if (/[a-z]/i.test(c)) return 'letter';
  if (/[0-9]/.test(c)) return 'digit';
  return 'symbol';
}

/** Rough strength label for a master password (length + variety). */
export function strengthOf(password) {
  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/[0-9]/.test(password)) pool += 10;
  if (/[^A-Za-z0-9]/.test(password)) pool += 32;
  const bits = pool ? Math.round(password.length * Math.log2(pool)) : 0;
  let level = 0;
  if (bits >= 40) level = 1;
  if (bits >= 60) level = 2;
  if (bits >= 80) level = 3;
  return { bits, level }; // level 0..3
}
