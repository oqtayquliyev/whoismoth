import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, stubFetch, testEnv } from './helpers.ts';
import { fetchOfficialProfile } from '../src/lib/providers/businessDiscovery.ts';
import { providerStatuses } from '../src/lib/providers/index.ts';
import { createReport, buildReportView, getOwnedReport, refreshOfficialMetadata } from '../src/lib/reports.ts';
import { DEFAULT_SETTINGS } from '../src/lib/settings.ts';

const igEnv = () => testEnv({ IG_ACCESS_TOKEN: 'tok', IG_BUSINESS_ACCOUNT_ID: '178414' });
const bd = (over: Record<string, unknown> = {}) => ({ business_discovery: { username: 'pro.studio', name: 'Pro Studio', biography: 'bio', followers_count: 8200, media_count: 140, profile_picture_url: 'https://scontent.cdninstagram.com/x.jpg', is_verified: false, ...over } });

beforeEach(() => freshDb());

test('official provider is unavailable until configured', () => {
  const statuses = providerStatuses(testEnv());
  const s = statuses.find((x) => x.id === 'instagram_business_discovery')!;
  assert.equal(s.supported, true);
  assert.equal(s.available, false);
  assert.ok(providerStatuses(igEnv()).find((x) => x.id === 'instagram_business_discovery')!.available);
  // The suggestions row is always listed as unauthorized.
  const sug = statuses.find((x) => x.id === 'instagram_suggestions')!;
  assert.deepEqual([sug.supported, sug.authorized, sug.available], [false, false, false]);
});

test('Business Discovery parses real public professional metadata', async () => {
  const f = stubFetch((url) => {
    assert.ok(url.startsWith('https://graph.facebook.com/'));
    assert.ok(url.includes('business_discovery.username(pro.studio)'));
    return [200, bd()];
  });
  const r = await fetchOfficialProfile('pro.studio', igEnv(), f.impl);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.source, 'instagram_business_discovery');
    assert.deepEqual([r.profile.displayName, r.profile.followerCount, r.profile.postCount], ['Pro Studio', 8200, 140]);
    assert.equal(r.profile.profilePictureUrl, 'https://scontent.cdninstagram.com/x.jpg');
  }
});

test('personal/private/unknown targets return not_professional, never fabricated data', async () => {
  const f = stubFetch(() => [400, { error: { code: 110, message: 'User cannot be found' } }]);
  assert.deepEqual(await fetchOfficialProfile('someone.private', igEnv(), f.impl), { ok: false, reason: 'not_professional' });
});

test('without config, no request is made', async () => {
  const f = stubFetch(() => [200, bd()]);
  assert.deepEqual(await fetchOfficialProfile('pro.studio', testEnv(), f.impl), { ok: false, reason: 'not_configured' });
  assert.equal(f.calls.length, 0);
});

test('refreshOfficialMetadata fills the target card and labels the source; photo shown', async () => {
  const id = await createReport('owner', 'pro.studio', 30);
  const f = stubFetch(() => [200, bd()]);
  assert.equal(await refreshOfficialMetadata(id, 'pro.studio', igEnv(), f.impl), 'updated');
  const v = await buildReportView((await getOwnedReport(id, 'owner'))!, DEFAULT_SETTINGS);
  assert.equal(v.target.metadataSource, 'instagram_business_discovery');
  assert.equal(v.target.photo, 'https://scontent.cdninstagram.com/x.jpg');
  assert.equal(v.target.followerCount!.value, 8200);
  assert.equal(v.target.followerCount!.source, 'instagram_business_discovery');
  // cached within the hour: a second refresh makes no second call
  assert.equal(await refreshOfficialMetadata(id, 'pro.studio', igEnv(), f.impl), 'skipped');
  assert.equal(f.calls.length, 1);
});

test('when unavailable, the card stays user-fillable and photo is null', async () => {
  const id = await createReport('owner', 'someone.private', 30);
  const f = stubFetch(() => [400, { error: { message: 'not a business' } }]);
  assert.equal(await refreshOfficialMetadata(id, 'someone.private', igEnv(), f.impl), 'unavailable');
  const v = await buildReportView((await getOwnedReport(id, 'owner'))!, DEFAULT_SETTINGS);
  assert.equal(v.target.photo, null);
  assert.equal(v.target.metadataSource, null);
});

import { automaticSuggestionProvider, SUGGESTION_BLOCKER } from '../src/lib/providers/suggestions.ts';

test('automatic suggestion provider is null (core feature blocked on a missing authorized source)', () => {
  assert.equal(automaticSuggestionProvider(igEnv()), null);
  assert.equal(automaticSuggestionProvider(testEnv()), null);
  assert.ok(SUGGESTION_BLOCKER.includes('authorized source'));
});
