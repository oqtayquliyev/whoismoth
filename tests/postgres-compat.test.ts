// The app runs on Supabase Postgres in production and SQLite in tests, so every
// query must stay in the shared subset. These checks catch SQLite-only syntax.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { toPg } from '../src/lib/db.ts';

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? sourceFiles(p) : /\.tsx?$/.test(d.name) ? [p] : [];
  });
}

test('placeholders convert to numbered Postgres parameters', () => {
  assert.equal(toPg('SELECT * FROM t WHERE a = ? AND b IN (?, ?)'), 'SELECT * FROM t WHERE a = $1 AND b IN ($2, $3)');
});

test('application SQL avoids SQLite-only syntax', () => {
  const banned = [/INSERT OR (IGNORE|REPLACE)/i, /\bSUM\(\s*\w+\s*=/i, /\bIFNULL\(/i, /datetime\(/i, /\bAUTOINCREMENT\b/i, /\bGLOB\b/];
  for (const file of sourceFiles('src')) {
    if (file.endsWith(path.join('lib', 'db.ts'))) continue; // contains the SQLite driver itself
    const text = fs.readFileSync(file, 'utf8');
    for (const re of banned) assert.equal(re.test(text), false, `${file} uses ${re}`);
  }
});

test('Postgres migration enables row-level security and has no SQLite pragmas', () => {
  const sql = fs.readFileSync('supabase/migrations/001_init.sql', 'utf8');
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /REVOKE ALL ON public\.%I FROM anon, authenticated/);
  assert.equal(/PRAGMA/i.test(sql), false);
  // Every table in the SQLite schema also exists in the Postgres schema.
  const tables = (s: string) => [...s.matchAll(/CREATE TABLE (\w+)/g)].map((m) => m[1]).sort();
  assert.deepEqual(tables(sql).filter((t) => t !== 'IF'), tables(fs.readFileSync('migrations/001_init.sql', 'utf8')));
});
