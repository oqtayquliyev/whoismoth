// Database access. Uses Node's built-in SQLite (node:sqlite, Node >= 22.13),
// loaded through process.getBuiltinModule so bundlers never try to resolve it.
// This module is server-only: nothing here may be imported by client components.
import type { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export type Db = DatabaseSync;

let instance: Db | null = null;

function openDatabase(file: string): Db {
  const sqlite = process.getBuiltinModule('node:sqlite') as typeof import('node:sqlite');
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new sqlite.DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON;');
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  return db;
}

export function migrate(db: Db, dir = path.join(process.cwd(), 'migrations')): string[] {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
  const applied = new Set(
    (db.prepare('SELECT name FROM schema_migrations').all() as { name: string }[]).map((r) => r.name),
  );
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const ran: string[] = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    transaction(db, () => {
      db.exec(sql);
      db.prepare('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)').run(file, nowIso());
    });
    ran.push(file);
  }
  return ran;
}

export function getDb(): Db {
  if (!instance) {
    const file = process.env.DATABASE_PATH || path.join(process.cwd(), 'data', 'whoismoth.db');
    instance = openDatabase(file);
    migrate(instance);
  }
  return instance;
}

/** Test helper: a fresh, migrated in-memory database installed as the singleton. */
export function useTestDb(): Db {
  instance = openDatabase(':memory:');
  migrate(instance);
  return instance;
}

export function transaction<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function nowIso(date = new Date()): string {
  return date.toISOString();
}
