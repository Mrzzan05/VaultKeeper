import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  generatePassword, randomInt, entropyBits, poolSize, strengthOf, CHARSETS,
} from '../js/generator.js';
import { createSession, seal, open, KDF_ITERATIONS } from '../js/crypto.js';

const ALL = { length: 20, lower: true, upper: true, digits: true, symbols: true, excludeAmbiguous: false };

test('randomInt stays in range and covers every value', () => {
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const n = randomInt(6);
    assert.ok(n >= 0 && n < 6);
    seen.add(n);
  }
  assert.equal(seen.size, 6);
});

test('randomInt rejects invalid bounds', () => {
  assert.throws(() => randomInt(0), RangeError);
  assert.throws(() => randomInt(-3), RangeError);
  assert.throws(() => randomInt(1.5), RangeError);
});

test('generatePassword returns the requested length', () => {
  for (const length of [8, 16, 64, 128]) {
    assert.equal(generatePassword({ ...ALL, length }).length, length);
  }
});

test('every selected character type appears at least once', () => {
  for (let i = 0; i < 300; i++) {
    const p = generatePassword({ ...ALL, length: 8 });
    assert.match(p, /[a-z]/);
    assert.match(p, /[A-Z]/);
    assert.match(p, /[0-9]/);
    assert.match(p, /[^A-Za-z0-9]/);
  }
});

test('unselected character types never appear', () => {
  for (let i = 0; i < 100; i++) {
    const p = generatePassword({ ...ALL, upper: false, symbols: false });
    assert.match(p, /^[a-z0-9]+$/);
  }
});

test('excludeAmbiguous removes look-alike characters', () => {
  for (let i = 0; i < 200; i++) {
    const p = generatePassword({ ...ALL, length: 64, excludeAmbiguous: true });
    assert.doesNotMatch(p, /[O0oIl1|`'"]/);
  }
});

test('invalid options are rejected', () => {
  assert.throws(() => generatePassword({ ...ALL, length: 4 }), RangeError);
  assert.throws(() => generatePassword({ ...ALL, length: 500 }), RangeError);
  assert.throws(() => generatePassword({ ...ALL, lower: false, upper: false, digits: false, symbols: false }));
});

test('passwords are different each time', () => {
  const set = new Set(Array.from({ length: 500 }, () => generatePassword(ALL)));
  assert.equal(set.size, 500);
});

test('character distribution is roughly uniform (no modulo bias)', () => {
  const opts = { length: 128, lower: true, upper: false, digits: false, symbols: false };
  const counts = Object.fromEntries([...CHARSETS.lower].map((c) => [c, 0]));
  const rounds = 400;
  for (let i = 0; i < rounds; i++) for (const c of generatePassword(opts)) counts[c]++;
  const expected = (rounds * 128) / 26;
  for (const [c, n] of Object.entries(counts)) {
    assert.ok(Math.abs(n - expected) / expected < 0.1, `${c}: ${n} vs ~${Math.round(expected)}`);
  }
});

test('entropy and pool size are computed from the selected sets', () => {
  assert.equal(poolSize({ ...ALL, upper: false, digits: false, symbols: false }), 26);
  assert.equal(entropyBits({ ...ALL, length: 16, upper: false, digits: false, symbols: false }), Math.round(16 * Math.log2(26)));
  assert.equal(entropyBits({ ...ALL, lower: false, upper: false, digits: false, symbols: false }), 0);
});

test('strengthOf ranks weak below strong', () => {
  assert.equal(strengthOf('abc').level, 0);
  assert.ok(strengthOf('correct Horse 7 battery Staple!').level >= 3);
});

test('seal/open round-trips data with the right password', async () => {
  const session = await createSession('correct horse battery staple', 150_000);
  const data = { entries: [{ id: '1', title: 'Mail', password: 'p@ss — رمز' }] };
  const envelope = await seal(session, data);
  const { data: out } = await open('correct horse battery staple', envelope);
  assert.deepEqual(out, data);
});

test('wrong password is rejected', async () => {
  const session = await createSession('right-password-123', 150_000);
  const envelope = await seal(session, { a: 1 });
  await assert.rejects(() => open('wrong-password-123', envelope), { message: 'WRONG_PASSWORD' });
});

test('tampered ciphertext is rejected', async () => {
  const session = await createSession('right-password-123', 150_000);
  const envelope = await seal(session, { a: 1 });
  const bytes = Buffer.from(envelope.ct, 'base64');
  bytes[0] ^= 0xff;
  await assert.rejects(
    () => open('right-password-123', { ...envelope, ct: bytes.toString('base64') }),
    { message: 'WRONG_PASSWORD' },
  );
});

test('each save uses a new IV and ciphertext', async () => {
  const session = await createSession('right-password-123', 150_000);
  const a = await seal(session, { a: 1 });
  const b = await seal(session, { a: 1 });
  assert.notEqual(a.iv, b.iv);
  assert.notEqual(a.ct, b.ct);
});

test('malformed or hostile envelopes fail with BAD_FORMAT', async () => {
  const session = await createSession('right-password-123', 150_000);
  const good = await seal(session, { a: 1 });
  for (const bad of [null, {}, { ...good, v: 2 }, { ...good, iterations: 1 }, { ...good, iterations: 1e12 }, { ...good, ct: 5 }]) {
    await assert.rejects(() => open('right-password-123', bad), { message: 'BAD_FORMAT' });
  }
});

test('default KDF cost meets the OWASP minimum', () => {
  assert.ok(KDF_ITERATIONS >= 600_000);
});
