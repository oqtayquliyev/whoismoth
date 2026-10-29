// Database access behind one small async interface, with two drivers:
//   * Postgres (Supabase) when DATABASE_URL is set — used on Vercel.
//   * SQLite (Node's built-in node:sqlite) otherwise — local development and tests.
// All SQL in this codebase is written in the common subset both understand,
// with `?` placeholders (converted to $1, $2… for Postgres).
// Server-only: never import this from a client component.
import fs from 'node:fs';
import path from 'node:path';

export interface Db {
  kind: 'postgres' | 'sqlite';
  all<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  get<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | undefined>;
  /** Executes a statement and returns the number of affected rows. */
  run(sql: string, params?: unknown[]): Promise<number>;
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
}

// ---------- SQLite ----------

// Minimal shape of node:sqlite's DatabaseSync (kept local so builds don't depend on its typings).
interface DatabaseSync {
  exec(sql: string): void;
  prepare(sql: string): {
    all(...params: unknown[]): Record<string, unknown>[];
    get(...params: unknown[]): Record<string, unknown> | undefined;
    run(...params: unknown[]): { changes: number | bigint };
  };
}

function sqliteAdapter(raw: DatabaseSync): Db {
  let chain: Promise<unknown> = Promise.resolve();
  const norm = (params: unknown[]) => params.map((p) => (typeof p === 'boolean' ? (p ? 1 : 0) : p === undefined ? null : p));
  const base: Omit<Db, 'tx'> = {
    kind: 'sqlite',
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
  };
  const db: Db = {
    ...base,
    // One connection: serialize transactions so concurrent callers cannot interleave.
    tx<T>(fn: (d: Db) => Promise<T>): Promise<T> {
      const next = chain.then(async () => {
        raw.exec('BEGIN IMMEDIATE');
        try {
          const out = await fn(db);
          raw.exec('COMMIT');
          return out;
        } catch (err) {
          raw.exec('ROLLBACK');
          throw err;
        }
      });
      chain = next.catch(() => undefined);
      return next;
    },
  };
  return db;
}

function openSqlite(file: string): DatabaseSync {
  const load = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule;
  if (!load) throw new Error('Local SQLite needs Node 22.13+. In production, set DATABASE_URL.');
  const sqlite = load('node:sqlite') as { DatabaseSync: new (file: string) => DatabaseSync };
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const raw = new sqlite.DatabaseSync(file);
  raw.exec('PRAGMA foreign_keys = ON;');
  if (file !== ':memory:') raw.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  return raw;
}

export function migrateSqlite(raw: DatabaseSync, dir = path.join(process.cwd(), 'migrations')): string[] {
  raw.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
  const applied = new Set((raw.prepare('SELECT name FROM schema_migrations').all() as { name: string }[]).map((r) => r.name));
  const ran: string[] = [];
  // Foreign keys are off while migrating (a table rebuild drops and renames tables), then checked and switched back on.
  raw.exec('PRAGMA foreign_keys = OFF');
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    if (applied.has(file)) continue;
    raw.exec('BEGIN');
    try {
      raw.exec(fs.readFileSync(path.join(dir, file), 'utf8'));
      raw.prepare('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)').run(file, nowIso());
      raw.exec('COMMIT');
    } catch (e) {
      raw.exec('ROLLBACK');
      throw e;
    }
    ran.push(file);
  }
  const broken = raw.prepare('PRAGMA foreign_key_check').all();
  raw.exec('PRAGMA foreign_keys = ON');
  if (broken.length) throw new Error(`Migration left ${broken.length} broken foreign key reference(s).`);
  return ran;
}

// ---------- Postgres (Supabase) ----------

type Sql = import('postgres').Sql;
type TxSql = import('postgres').TransactionSql;

export function toPg(sql: string): string {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

function pgAdapter(sql: Sql | TxSql, root: Sql): Db {
  // No parameters → simple protocol, which also allows multi-statement migrations.
  const exec = (text: string, params: unknown[]) =>
    params.length ? sql.unsafe(toPg(text), params.map((p) => (p === undefined ? null : p)) as never[]) : sql.unsafe(text);
  return {
    kind: 'postgres',
    async all<T>(text: string, params: unknown[] = []) {
      return (await exec(text, params)) as unknown as T[];
    },
    async get<T>(text: string, params: unknown[] = []) {
      const rows = await exec(text, params);
      return rows[0] as T | undefined;
    },
    async run(text: string, params: unknown[] = []) {
      const res = await exec(text, params);
      return res.count;
    },
    async tx<T>(fn: (d: Db) => Promise<T>): Promise<T> {
      return (await root.begin((t) => fn(pgAdapter(t, root)))) as T;
    },
  };
}

async function openPostgres(url: string): Promise<Db> {
  const { default: postgres } = await import('postgres');
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const options: Record<string, unknown> = {
    ssl: local ? false : 'require',
    prepare: false, // required by Supabase's transaction pooler (port 6543)
    max: 3,
    idle_timeout: 20,
    connect_timeout: 10,
    // Counts and sums come back as int8/numeric; parse them as JS numbers.
    types: {
      bigint: { to: 20, from: [20, 1700], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
    },
  };
  const sql = postgres(url, options as never) as unknown as Sql;
  return pgAdapter(sql, sql);
}

// ---------- Singleton ----------

const g = globalThis as unknown as { __wmDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  if (!g.__wmDb) {
    const url = process.env.DATABASE_URL?.trim();
    if (!url && (process.env.VERCEL || process.env.NODE_ENV === 'production') && !process.env.DATABASE_PATH) {
      return Promise.reject(new Error('DATABASE_URL is not set for this deployment. Add it in Vercel → Settings → Environment Variables, then redeploy.'));
    }
    g.__wmDb = url
      ? openPostgres(url)
      : Promise.resolve().then(() => {
          const raw = openSqlite(process.env.DATABASE_PATH || path.join(process.cwd(), 'data', 'whoismoth.db'));
          migrateSqlite(raw);
          return sqliteAdapter(raw);
        });
    g.__wmDb.catch(() => {
      g.__wmDb = undefined; // retry on the next request
    });
  }
  return g.__wmDb;
}

/** Test helper: a fresh, migrated in-memory SQLite database installed as the singleton. */
export function useTestDb(): Db {
  const raw = openSqlite(':memory:');
  migrateSqlite(raw);
  const db = sqliteAdapter(raw);
  g.__wmDb = Promise.resolve(db);
  return db;
}

export function nowIso(date = new Date()): string {
  return date.toISOString();
}
