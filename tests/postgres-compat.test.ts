// Production runs on Postgres and tests on SQLite, so all SQL must stay in the shared subset.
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
  const banned = [/INSERT OR (IGNORE|REPLACE)/i, /\bIFNULL\(/i, /datetime\(/i, /\bAUTOINCREMENT\b/i, /\bGLOB\b/, /\bGROUP_CONCAT\(/i];
  for (const file of sourceFiles('src')) {
    if (file.endsWith(path.join('lib', 'db.ts'))) continue;
    const text = fs.readFileSync(file, 'utf8');
    for (const re of banned) assert.equal(re.test(text), false, `${file} uses ${re}`);
  }
});

test('Postgres migration locks tables with RLS and mirrors the SQLite schema', () => {
  // A SQLite table rebuild (CREATE x_v2, copy, DROP x, RENAME x_v2 TO x) is an ALTER in Postgres, so renamed temp tables do not count.
  const tables = (s: string) => {
    const renamed = new Set([...s.matchAll(/ALTER TABLE (\w+) RENAME TO/g)].map((m) => m[1]));
    return [...s.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?(\w+)/g)].map((m) => m[1]).filter((t) => t !== 'IF' && t !== 'schema_migrations' && !renamed.has(t)).sort();
  };
  const files = fs.readdirSync('migrations').filter((f) => f.endsWith('.sql')).sort();
  assert.deepEqual(fs.readdirSync('supabase/migrations').filter((f) => f.endsWith('.sql')).sort(), files);
  for (const f of files) {
    const pg = fs.readFileSync(path.join('supabase/migrations', f), 'utf8');
    assert.match(pg, /ENABLE ROW LEVEL SECURITY/);
    assert.match(pg, /REVOKE ALL ON public\.%I FROM anon, authenticated/);
    assert.equal(/PRAGMA|\?/.test(pg), false);
    const list = tables(pg);
    assert.deepEqual(list, tables(fs.readFileSync(path.join('migrations', f), 'utf8')));
    for (const t of list) assert.ok(pg.includes(`'${t}'`), `${t} missing from RLS list`);
  }
});
