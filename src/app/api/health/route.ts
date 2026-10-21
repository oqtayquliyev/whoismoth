// GET /api/health — tells you whether the database is reachable and on the current schema.
import { getDb } from '@/lib/db.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  let db;
  try {
    db = await getDb();
    await db.get('SELECT 1 AS ok');
  } catch {
    return Response.json({ ok: false, problem: 'database_unreachable', fix: 'Check DATABASE_URL in Vercel and redeploy.' }, { status: 503 });
  }
  try {
    await db.get('SELECT id FROM products LIMIT 1');
    await db.get('SELECT handle FROM users LIMIT 1');
    await db.get('SELECT id FROM xp_events LIMIT 1');
  } catch {
    let legacy = false;
    try {
      await db.get('SELECT 1 AS x FROM reports LIMIT 1');
      legacy = true;
    } catch {
      legacy = false;
    }
    return Response.json(
      {
        ok: false,
        problem: legacy ? 'old_schema' : 'schema_missing',
        fix: legacy
          ? 'Back up, run supabase/reset_previous_app.sql, then supabase/migrations/010_whoismoth_tables.sql in the Supabase SQL Editor.'
          : 'Run supabase/migrations/010_whoismoth_tables.sql in the Supabase SQL Editor.',
      },
      { status: 503 },
    );
  }
  return Response.json({ ok: true });
}
