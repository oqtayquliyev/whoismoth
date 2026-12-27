import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db.ts';
import { ensureIntelTables } from '@/lib/commerce/intelSchema.ts';
import { getAllSourceAdapters } from '@/lib/commerce/sourceAdapters.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  const adapters = getAllSourceAdapters();
  const liveConnected = adapters.filter((a) => a.accessType !== 'manual_import' && a.connected).length;
  const manualReady = adapters.filter((a) => a.accessType === 'manual_import').length;

  let stats = { savedListings: 0, cachedQueries: 0, importsTotal: 0, restrictedImages: 0 };
  try {
    const db = await getDb();
    await ensureIntelTables(db);
    const [listings, cache, imports] = await Promise.all([
      db.get<{ c: number }>('SELECT COUNT(*) AS c FROM wm_source_listings'),
      db.get<{ c: number }>('SELECT COUNT(*) AS c FROM wm_source_cache'),
      db.get<{ c: number }>('SELECT COUNT(*) AS c FROM wm_import_history'),
    ]);
    const restricted = await db.get<{ c: number }>(
      "SELECT COUNT(*) AS c FROM wm_import_history WHERE permission_status = 'Restricted - preview only'",
    );
    stats = {
      savedListings: Number(listings?.c ?? 0),
      cachedQueries: Number(cache?.c ?? 0),
      importsTotal: Number(imports?.c ?? 0),
      restrictedImages: Number(restricted?.c ?? 0),
    };
  } catch {
    // Non-fatal stats fallback
  }

  return NextResponse.json({
    totalAdapters: adapters.length,
    liveConnected,
    manualReady,
    adapters,
    stats,
  });
}
