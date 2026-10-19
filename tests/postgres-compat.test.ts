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

test('every Postgres migration locks tables with RLS and mirrors the SQLite schema', () => {
  const tables = (s: string) => [...s.matchAll(/CREATE TABLE (\w+)/g)].map((m) => m[1]).filter((t) => t !== 'IF').sort();
  const sqliteFiles = fs.readdirSync('migrations').filter((f) => f.endsWith('.sql')).sort();
  const pgFiles = fs.readdirSync('supabase/migrations').filter((f) => f.endsWith('.sql')).sort();
  assert.deepEqual(pgFiles, sqliteFiles);
  for (const f of pgFiles) {
    const pg = fs.readFileSync(path.join('supabase/migrations', f), 'utf8');
    assert.match(pg, /ENABLE ROW LEVEL SECURITY/, f);
    assert.match(pg, /REVOKE ALL ON public\.%I FROM anon, authenticated/, f);
    assert.equal(/PRAGMA|\?/.test(pg), false, `${f} has SQLite-only syntax or a placeholder`);
    assert.deepEqual(tables(pg), tables(fs.readFileSync(path.join('migrations', f), 'utf8')), f);
  }
});
