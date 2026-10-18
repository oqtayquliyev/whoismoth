// Deletes expired reports and stale records. Run daily from cron in production.
import { purgeExpired } from '../src/lib/retention.ts';

const r = purgeExpired();
console.log(`Purged ${r.reports} reports, ${r.visitors} visitors, ${r.events} payment notifications.`);
