// Audit log for administrative and security-relevant events. Metadata must be
// minimal: identifiers and counts, never tokens, secrets or observation content.
import { getDb, nowIso } from './db.ts';
import { randomId } from './crypto.ts';

const FORBIDDEN_KEYS = /token|secret|password|cookie|license|session/i;

export async function audit(action: string, adminUserId: string | null, metadata: Record<string, unknown> = {}): Promise<void> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(metadata)) {
    if (FORBIDDEN_KEYS.test(k)) continue;
    clean[k] = typeof v === 'string' ? v.slice(0, 200) : v;
  }
  const db = await getDb();
  await db.run('INSERT INTO admin_audit_events (id, admin_user_id, action, metadata_json, created_at) VALUES (?, ?, ?, ?, ?)', [
    randomId(),
    adminUserId,
    action,
    JSON.stringify(clean),
    nowIso(),
  ]);
}
