import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORDS } from '../js/wordlist.js';
import {
  generatePassphrase, phraseEntropyBits, PHRASE_MIN, PHRASE_MAX, SEPARATORS,
} from '../js/generator.js';
import { parseCsv, detectDelimiter, entriesFromCsv, dedupeKey } from '../js/csv.js';

/* ---------------------------------------------------------------- word list */

test('word list is clean: unique, lowercase letters only, large enough', () => {
  assert.ok(WORDS.length >= 7000);
  assert.equal(new Set(WORDS).size, WORDS.length);
  for (const w of WORDS) assert.match(w, /^[a-z]{3,9}$/);
});

/* -------------------------------------------------------------- passphrases */

const PHRASE = { words: 6, separator: 'hyphen', capitalize: false, number: false };

test('passphrase has the requested number of dictionary words', () => {
  for (let n = PHRASE_MIN; n <= PHRASE_MAX; n++) {
    const parts = generatePassphrase({ ...PHRASE, words: n }).split('-');
    assert.equal(parts.length, n);
    for (const p of parts) assert.ok(WORDS.includes(p));
  }
});

test('separators are applied', () => {
  assert.ok(generatePassphrase({ ...PHRASE, separator: 'space' }).includes(' '));
  assert.ok(generatePassphrase({ ...PHRASE, separator: 'dot' }).split('.').length === 6);
  assert.match(generatePassphrase({ ...PHRASE, separator: 'none' }), /^[a-z]+$/);
  assert.deepEqual(Object.keys(SEPARATORS).sort(), ['dot', 'hyphen', 'none', 'space']);
});

test('capitalize upper-cases the first letter of every word', () => {
  for (let i = 0; i < 50; i++) {
    for (const p of generatePassphrase({ ...PHRASE, capitalize: true }).split('-')) assert.match(p, /^[A-Z][a-z]+$/);
  }
});

test('number adds exactly one digit', () => {
  for (let i = 0; i < 100; i++) {
    const p = generatePassphrase({ ...PHRASE, number: true });
    assert.equal((p.match(/[0-9]/g) || []).length, 1);
  }
});

test('every word position and every digit shows up (uniform choice)', () => {
  const positions = new Set();
  const digits = new Set();
  for (let i = 0; i < 1500; i++) {
    const parts = generatePassphrase({ ...PHRASE, words: 4, number: true }).split('-');
    positions.add(parts.findIndex((w) => /[0-9]/.test(w)));
    digits.add(parts.join('').match(/[0-9]/)[0]);
  }
  assert.equal(positions.size, 4);
  assert.equal(digits.size, 10);
});

test('passphrases are different each time', () => {
  assert.equal(new Set(Array.from({ length: 300 }, () => generatePassphrase(PHRASE))).size, 300);
});

test('entropy matches words * log2(list size)', () => {
  assert.equal(phraseEntropyBits(PHRASE), Math.round(6 * Math.log2(WORDS.length)));
  assert.ok(phraseEntropyBits(PHRASE) >= 76);
  assert.ok(phraseEntropyBits({ ...PHRASE, number: true }) > phraseEntropyBits(PHRASE));
});

test('invalid passphrase options are rejected', () => {
  assert.throws(() => generatePassphrase({ ...PHRASE, words: 2 }), RangeError);
  assert.throws(() => generatePassphrase({ ...PHRASE, words: 99 }), RangeError);
  assert.throws(() => generatePassphrase({ ...PHRASE, separator: 'pipe' }), RangeError);
});

/* ---------------------------------------------------------------------- CSV */

test('parseCsv handles quotes, doubled quotes, commas and line breaks inside fields', () => {
  const rows = parseCsv('a,b,c\r\n"x, y","say ""hi""","line1\nline2"\r\n');
  assert.deepEqual(rows, [['a', 'b', 'c'], ['x, y', 'say "hi"', 'line1\nline2']]);
});

test('parseCsv strips the BOM, ignores blank lines and keeps a last line without newline', () => {
  assert.deepEqual(parseCsv('﻿a,b\n\n1,2'), [['a', 'b'], ['1', '2']]);
});

test('detectDelimiter finds semicolons and tabs', () => {
  assert.equal(detectDelimiter('name;url;password'), ';');
  assert.equal(detectDelimiter('name\turl\tpassword'), '\t');
  assert.equal(detectDelimiter('name,url,password'), ',');
});

test('Chrome export', () => {
  const csv = 'name,url,username,password,note\nGitHub,https://github.com/login,ali,p@ss1,work\n';
  assert.deepEqual(entriesFromCsv(csv).entries, [
    { title: 'GitHub', username: 'ali', password: 'p@ss1', url: 'https://github.com/login', notes: 'work' },
  ]);
});

test('Firefox export: title comes from the website host', () => {
  const csv = 'url,username,password,httpRealm,formActionOrigin,guid,timeCreated\nhttps://www.example.com/a,bob,s3cret,,,{x},1\n';
  const [e] = entriesFromCsv(csv).entries;
  assert.equal(e.title, 'example.com');
  assert.equal(e.password, 's3cret');
});

test('Bitwarden export: notes and cards without a password are skipped, TOTP is kept in notes', () => {
  const csv = [
    'folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp',
    ',,login,Mail,my note,,0,https://mail.example.com,me@example.com,pw-1,otpauth://totp/x?secret=ABC',
    ',,note,Secret note,just text,,0,,,,',
    ',,card,Visa,,,0,,,,',
  ].join('\n');
  const { entries, skipped } = entriesFromCsv(csv);
  assert.equal(skipped, 2);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].username, 'me@example.com');
  assert.equal(entries[0].notes, 'my note\nTOTP: otpauth://totp/x?secret=ABC');
});

test('LastPass export', () => {
  const csv = 'url,username,password,totp,extra,name,grouping,fav\nhttp://sn,,pw,,note here,Notes thing,,0\nhttps://a.com,u,"p,w",,,A site,,0\n';
  const { entries } = entriesFromCsv(csv);
  assert.equal(entries[1].title, 'A site');
  assert.equal(entries[1].password, 'p,w');
  assert.equal(entries[0].notes, 'note here');
});

test('KeePass export', () => {
  const csv = '"Account","Login Name","Password","Web Site","Comments"\n"Bank","me","pw!","https://bank.test","c"\n';
  assert.deepEqual(entriesFromCsv(csv).entries[0], {
    title: 'Bank', username: 'me', password: 'pw!', url: 'https://bank.test', notes: 'c',
  });
});

test('passwords keep leading and trailing spaces exactly as exported', () => {
  const { entries } = entriesFromCsv('name,password\nA," pw "\n');
  assert.equal(entries[0].password, ' pw ');
});

test('files without a password column are rejected', () => {
  assert.throws(() => entriesFromCsv('name,email\nA,a@b.c\n'), { message: 'BAD_CSV' });
  assert.throws(() => entriesFromCsv(''), { message: 'BAD_CSV' });
  assert.throws(() => entriesFromCsv('x'.repeat(5_000_001)), { message: 'TOO_BIG' });
});

test('dedupeKey ignores case and spaces in text fields but not in the password', () => {
  const a = { title: 'GitHub', username: 'Ali', url: 'github.com', password: 'Pw' };
  assert.equal(dedupeKey(a), dedupeKey({ ...a, title: ' github ', username: 'ali' }));
  assert.notEqual(dedupeKey(a), dedupeKey({ ...a, password: 'pw' }));
});
