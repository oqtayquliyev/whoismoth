// Regression tests for production schema_outdated recovery (025 -> 028):
// 1. Runtime Postgres auto-migration applies additive migrations 026-028 under an advisory lock and caches completion.
// 2. Embedded SQL in pgAutoMigrate stays in sync with supabase/migrations/026-028.
// 3. Homepage & core loaders degrade gracefully even when running against a frozen 025 database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Db } from '../src/lib/db.ts';
import { ADDITIVE_PG_MIGRATIONS, ensurePostgresSchema, resetPgSchemaCache } from '../src/lib/pgAutoMigrate.ts';
import { EXPECTED_SCHEMA } from '../src/lib/schema.ts';
import { invalidateHuman, hxIndex } from '../src/lib/human/store.ts';
import { listAssessments } from '../src/lib/human/assessments.ts';
import { getGlobalMarketOverview, listProjectBlueprints, searchProjectsAndTemplates } from '../src/lib/human/projectIntelligence.ts';
import { verifiedTraceForProducts } from '../src/lib/trace/store.ts';

test('ADDITIVE_PG_MIGRATIONS stays in sync with supabase/migrations 026–029', () => {
  const expectedFiles = [
    '026_trace_hiq.sql',
    '027_project_intelligence.sql',
    '028_master_evolution.sql',
    '029_capability_development.sql',
    '030_whoismoth_commerce.sql',
  ];
  assert.deepEqual(
    ADDITIVE_PG_MIGRATIONS.map((m) => m.name),
    expectedFiles,
  );
  const tables = (s: string) =>
    [...s.matchAll(/CREATE TABLE IF NOT EXISTS (\w+)/g)].map((m) => m[1]).sort();
  for (const m of ADDITIVE_PG_MIGRATIONS) {
    const disk = fs.readFileSync(path.join('supabase', 'migrations', m.name), 'utf8');
    assert.deepEqual(tables(m.sql), tables(disk), `table mismatch in ${m.name}`);
    assert.match(m.sql, /pg_roles WHERE rolname = 'anon'/);
    assert.match(disk, /pg_roles WHERE rolname = 'anon'/);
  }
});

test('ensurePostgresSchema auto-applies 026–029 from 025 and caches completion', async () => {
  resetPgSchemaCache();
  const applied = new Set<string>(['010_whoismoth_tables.sql', '025_human_advantage.sql']);
  const ranSql: string[] = [];
  let lockAcquired = false;
  let queryCount = 0;

  const fakePg: Db = {
    kind: 'postgres',
    async all<T>(sql: string) {
      queryCount++;
      if (sql.includes('SELECT name FROM schema_migrations')) {
        return [...applied].map((name) => ({ name })) as unknown as T[];
      }
      return [];
    },
    async get<T>(sql: string) {
      queryCount++;
      if (sql.includes('MAX(name)')) {
        const max = [...applied].sort().pop() ?? null;
        return { name: max } as unknown as T;
      }
      return undefined;
    },
    async run(sql: string, params: unknown[] = []) {
      queryCount++;
      if (sql.includes('pg_advisory_xact_lock')) lockAcquired = true;
      if (sql.startsWith('INSERT INTO schema_migrations')) {
        applied.add(String(params[0]));
      } else if (sql.includes('CREATE TABLE') || sql.includes('ALTER TABLE')) {
        ranSql.push(sql);
      }
      return 1;
    },
    async tx<T>(fn: (d: Db) => Promise<T>) {
      return fn(fakePg);
    },
  };

  const version = await ensurePostgresSchema(fakePg);
  assert.equal(version, EXPECTED_SCHEMA);
  assert.equal(lockAcquired, true);
  assert.equal(ranSql.length, 5);
  assert.ok(applied.has('026_trace_hiq.sql'));
  assert.ok(applied.has('027_project_intelligence.sql'));
  assert.ok(applied.has('028_master_evolution.sql'));
  assert.ok(applied.has('029_capability_development.sql'));
  assert.ok(applied.has('030_whoismoth_commerce.sql'));

  // Subsequent calls must hit the cache with zero DB queries.
  const countAfterFirst = queryCount;
  const cached = await ensurePostgresSchema(fakePg);
  assert.equal(cached, EXPECTED_SCHEMA);
  assert.equal(queryCount, countAfterFirst);
  resetPgSchemaCache();
});

test('homepage and core loaders succeed gracefully on a frozen 025 database without 026–028', async () => {
  // Build an in-memory SQLite DB migrated ONLY up to 025_human_advantage.sql
  const load = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule!;
  const sqlite = load('node:sqlite') as {
    DatabaseSync: new (file: string) => {
      exec(sql: string): void;
      prepare(sql: string): {
        all(...p: unknown[]): Record<string, unknown>[];
        get(...p: unknown[]): Record<string, unknown> | undefined;
        run(...p: unknown[]): { changes: number | bigint };
      };
    };
  };
  const raw = new sqlite.DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = OFF;');
  raw.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
  const files = fs
    .readdirSync('migrations')
    .filter((f) => f.endsWith('.sql') && f <= '025_human_advantage.sql')
    .sort();
  for (const f of files) {
    raw.exec(fs.readFileSync(path.join('migrations', f), 'utf8'));
    raw.prepare('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)').run(f, new Date().toISOString());
  }
  raw.exec('PRAGMA foreign_keys = ON;');

  // Seed one family and one capability row in the 025 schema (no 028 columns exist).
  raw
    .prepare(
      'INSERT INTO hx_families (id, code, name, icon, color, position, summary, why, ai_assist, human_remains, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    .run('emotional-intelligence', 'E', 'Emotional Intelligence', 'heart', '#D6336C', 0, 'Summary', 'Why', 'AI', 'Human', new Date().toISOString());
  raw
    .prepare(
      'INSERT INTO hx_capabilities (id, num, aliases, name, family_id, basis, definition, industries, sections, status, origin, search, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    .run('emotional-intelligence', 1, '', 'Emotional Intelligence', 'emotional-intelligence', 'simulate', 'Reading emotion', 'Healthcare', '', 'published', 'seed', 'emotional intelligence', new Date().toISOString());
  raw.prepare("INSERT INTO hx_meta (key, value) VALUES ('seed', 'frozen-025')").run();

  const norm = (params: unknown[]) => params.map((p) => (typeof p === 'boolean' ? (p ? 1 : 0) : p === undefined ? null : p));
  const frozenDb: Db = {
    kind: 'postgres', // prevents ensureHuman() from running full 028 seed on this 025 DB
    async all<T>(sql: string, params: unknown[] = []) {
      return raw.prepare(sql).all(...norm(params)).map((r) => ({ ...r })) as T[];
    },
    async get<T>(sql: string, params: unknown[] = []) {
      const row = raw.prepare(sql).get(...norm(params));
      return (row ? { ...row } : undefined) as T | undefined;
    },
    async run(sql: string, params: unknown[] = []) {
      return Number(raw.prepare(sql).run(...norm(params)).changes);
    },
    async tx<T>(fn: (d: Db) => Promise<T>) {
      return fn(frozenDb);
    },
  };

  const g = globalThis as unknown as { __wmDb?: Promise<Db> };
  const prevDb = g.__wmDb;
  g.__wmDb = Promise.resolve(frozenDb);
  invalidateHuman(true);

  try {
    const [idx, assessments, blueprints, overview, searchHits, traceMap] = await Promise.all([
      hxIndex(),
      listAssessments(),
      listProjectBlueprints(),
      getGlobalMarketOverview(),
      searchProjectsAndTemplates('saas', 4),
      verifiedTraceForProducts(frozenDb, ['prod_1']),
    ]);

    assert.equal(idx.families.length, 1);
    assert.equal(idx.list.length, 1);
    assert.ok(assessments.length >= 10, 'should fall back to ASSESSMENT_SEED');
    assert.ok(blueprints.length >= 200, 'should fall back to PROJECT_BLUEPRINTS');
    assert.ok(overview.templatesCount >= 200);
    assert.ok(overview.assessmentsCount >= 10);
    assert.ok(searchHits.length >= 1, 'should search templates in-memory when table missing');
    assert.equal(traceMap.size, 0);
  } finally {
    g.__wmDb = prevDb;
    invalidateHuman(true);
  }
});
