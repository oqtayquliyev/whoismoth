import { getSettings, saveSettings, validateSettings } from '@/lib/settings.ts';
import { audit } from '@/lib/audit.ts';
import { fail, json, readJson, requireAdminApi, sameOrigin } from '@/lib/http.ts';

export const runtime = 'nodejs';

export async function GET() {
  const gate = await requireAdminApi();
  if ('response' in gate) return gate.response;
  return json({ settings: await getSettings() });
}

export async function PUT(req: Request) {
  if (!(await sameOrigin())) return fail(403, 'bad_origin', 'This request did not come from WhoIsMoth.');
  const gate = await requireAdminApi();
  if ('response' in gate) return gate.response;
  const body = await readJson(req);
  const v = validateSettings(body);
  if (!v.ok) return fail(400, 'invalid_settings', v.errors[0], { errors: v.errors });

  const before = await getSettings();
  await saveSettings(v.value, gate.user.id);
  const changed = (Object.keys(v.value) as (keyof typeof v.value)[]).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(v.value[k]));
  await audit('settings.update', gate.user.id, { changed: changed.join(',') });
  return json({ settings: v.value });
}
