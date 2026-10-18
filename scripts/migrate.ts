// Applies pending SQL migrations from ./migrations to DATABASE_PATH.
import { getDb, migrate } from '../src/lib/db.ts';

const ran = migrate(getDb());
console.log(ran.length ? `Applied: ${ran.join(', ')}` : 'Database is up to date.');
