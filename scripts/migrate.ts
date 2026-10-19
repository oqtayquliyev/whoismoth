// Applies pending migrations.
//   With DATABASE_URL (Supabase/Postgres): runs supabase/migrations/*.sql in order.
//   Without it (local SQLite): runs migrations/*.sql.
// You can also paste supabase/migrations/001_init.sql into Supabase's SQL Editor instead.
import fs from 'node:fs';
import path from 'node:path';
import { getDb, nowIso } from '../src/lib/db.ts';

const db = await getDb();
if (db.kind === 'sqlite') {
  console.log('Local SQLite database is migrated automatically.');
} else {
  const dir = path.join(process.cwd(), 'supabase', 'migrations');
  const exists = await db.get<{ t: string | null }>("SELECT to_regclass('public.schema_migrations')::text AS t");
  const applied = new Set(exists?.t ? (await db.all<{ name: string }>('SELECT name FROM schema_migrations')).map((r) => r.name) : []);
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    await db.tx(async (t) => {
      await t.run(sql);
      await t.run('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?) ON CONFLICT (name) DO NOTHING', [file, nowIso()]);
    });
    console.log(`Applied ${file}`);
  }
  console.log('Database is up to date.');
}
process.exit(0);
