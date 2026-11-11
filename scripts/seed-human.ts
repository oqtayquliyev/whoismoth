// Fills the Human Advantage tables (taxonomy, roles, mappings, future professions, sources) for this build.
// Runs in predeploy right after migrations, so no visitor request ever has to wait for it.
// Idempotent: does nothing when the database already holds this build's seed version; admin edits are kept.
import { ensureHuman, SEED_VERSION } from '../src/lib/human/store.ts';

const t = Date.now();
await ensureHuman();
console.log(`Human Advantage data ready (${SEED_VERSION}) in ${Date.now() - t} ms.`);
process.exit(0);
