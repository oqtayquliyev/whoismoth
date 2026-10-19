import { purgeExpired } from '@/lib/retention.ts';
import { audit } from '@/lib/audit.ts';
import { fail, json, requireAdminApi, sameOrigin } from '@/lib/http.ts';

export const runtime = 'nodejs';

export async function POST() {
  if (!(await sameOrigin())) return fail(403, 'bad_origin', 'This request did not come from WhoIsMoth.');
  const gate = await requireAdminApi();
  if ('response' in gate) return gate.response;
  const result = await purgeExpired();
  await audit('retention.purge', gate.user.id, result);
  return json(result);
}
