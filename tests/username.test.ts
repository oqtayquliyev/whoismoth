import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeUsername } from '../src/lib/username.ts';

test('accepts plain and @-prefixed usernames, lowercased', () => {
  assert.deepEqual(normalizeUsername('Night.Garden'), { ok: true, username: 'night.garden' });
  assert.deepEqual(normalizeUsername('  @moth_line99 '), { ok: true, username: 'moth_line99' });
});

test('rejects URLs, paths and injection attempts', () => {
  for (const bad of [
    'https://instagram.com/someone',
    'instagram.com/someone',
    'someone/../../etc',
    'some one',
    'a?b=1',
    'name#frag',
    "x'; DROP TABLE reports;--",
    '<script>',
    'a%2fb',
    'http:evil',
  ]) {
    assert.equal(normalizeUsername(bad).ok, false, bad);
  }
});

test('enforces Instagram format rules', () => {
  assert.equal(normalizeUsername('').ok, false);
  assert.equal(normalizeUsername('@').ok, false);
  assert.equal(normalizeUsername('a'.repeat(31)).ok, false);
  assert.equal(normalizeUsername('a'.repeat(30)).ok, true);
  assert.equal(normalizeUsername('.leading').ok, false);
  assert.equal(normalizeUsername('trailing.').ok, false);
  assert.equal(normalizeUsername('two..dots').ok, false);
  assert.equal(normalizeUsername('émile').ok, false);
  assert.equal(normalizeUsername(42).ok, false);
  assert.equal(normalizeUsername(null).ok, false);
});
