// Deletes expired reports and stale records. On Vercel the daily cron at
// /api/cron/purge does this; this script is for manual runs.
import { purgeExpired } from '../src/lib/retention.ts';

const r = await purgeExpired();
console.log(`Purged ${r.reports} reports, ${r.visitors} visitors, ${r.events} payment notifications.`);
process.exit(0);
