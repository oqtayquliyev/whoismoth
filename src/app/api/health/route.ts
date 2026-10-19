// Public status check: confirms the deployed version and whether the database
// is reachable. Reveals no secrets or connection details.
import { getDb } from '@/lib/db.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CODE_VERSION = 'supabase-1';

export async function GET() {
  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());
  try {
    const db = await getDb();
    const tables = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM reports');
    return Response.json({ ok: true, version: CODE_VERSION, database: db.kind, hasDatabaseUrl, reports: Number(tables?.n ?? 0) });
  } catch (err) {
    const message = err instanceof Error ? err.message.replace(/postgres(ql)?:\/\/\S+/g, '[redacted]') : 'unknown error';
    return Response.json({ ok: false, version: CODE_VERSION, hasDatabaseUrl, error: message.slice(0, 300) }, { status: 500 });
  }
}
