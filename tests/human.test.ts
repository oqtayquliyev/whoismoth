import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb } from './helpers.ts';
import { CAPABILITY_SEED, slugify } from '../src/lib/human/capabilitySeed.ts';
import { FAMILIES } from '../src/lib/human/families.ts';
import { FUTURE_SEED } from '../src/lib/human/futureSeed.ts';
import { SOURCES } from '../src/lib/human/sources.ts';
import { rank, scoreCandidate, type Candidate } from '../src/lib/human/match.ts';
import { cleanSkillIds } from '../src/lib/human/skills.ts';
import {
  ensureHuman,
  invalidateHuman,
  hxIndex,
  listCapabilities,
  capabilityDetail,
  searchRoles,
  matchRoles,
  suggestSkills,
  validSkills,
  similarRoles,
  listFutures,
  industryComparison,
  SEED_VERSION,
} from '../src/lib/human/store.ts';
import { getDb } from '../src/lib/db.ts';

const reset = () => {
  freshDb();
  invalidateHuman(true);
};

test('taxonomy: at least 545 unique capabilities across all 15 families, no duplicates', () => {
  assert.ok(CAPABILITY_SEED.length >= 545, `${CAPABILITY_SEED.length} capabilities`);
  const ids = new Set(CAPABILITY_SEED.map((c) => c.id));
  assert.equal(ids.size, CAPABILITY_SEED.length, 'ids are unique');
  const names = new Set(CAPABILITY_SEED.map((c) => slugify(c.name)));
  assert.equal(names.size, CAPABILITY_SEED.length, 'names are unique');
  assert.equal(FAMILIES.length, 15);
  for (const f of FAMILIES) assert.ok(CAPABILITY_SEED.some((c) => c.family === f.code), `${f.name} has capabilities`);
  for (const c of CAPABILITY_SEED) assert.ok(c.definition.length > 10, `${c.name} has a definition`);
  // every brief number 1..545 resolves to a record (duplicates merge into one)
  const nums = new Set(CAPABILITY_SEED.flatMap((c) => [c.num, ...c.aliases]));
  for (let n = 1; n <= 545; n++) assert.ok(nums.has(n), `brief capability ${n} is present`);
});

test('future professions: every profile is complete and cites known sources', () => {
  const src = new Set(SOURCES.map((s) => s.id));
  assert.ok(FUTURE_SEED.length >= 20);
  for (const f of FUTURE_SEED) {
    for (const [k, v] of Object.entries(f.profile)) assert.ok(String(v).length > 10, `${f.title}: ${k}`);
    assert.ok(f.caps.some((c) => c.importance === 'essential'), `${f.title} has essential capabilities`);
    for (const s of f.sources) assert.ok(src.has(s), `${f.title} cites ${s}`);
    assert.doesNotMatch(JSON.stringify(f.profile), /\$\d|\d+%|\d{2,} (jobs|vacancies|openings)/, `${f.title} invents no demand or salary figures`);
  }
});

const cand = (id: string, links: Candidate['links'], over: Partial<Candidate> = {}): Candidate => ({
  id, grp: 'Health', level: 'Intermediate', outlook: 'stable', exposure: 'Moderate', evidence: 'Strong', remote: false, freelance: false, changer: false,
  interpersonal: 2, physical: 0, accountability: 1, creative: 0, investigative: 0, leadership: 0, community: 0, adaptive: 0,
  links, familyMax: {}, essentialTotal: links.filter((l) => l.importance === 'essential').length * 3, ...over,
});

test('matching: the combination matters more than one strong capability', () => {
  const sel = ['empathy', 'conflict-resolution', 'building-trust', 'active-listening'];
  const one = cand('one-essential', [{ capabilityId: 'empathy', importance: 'essential', explanation: '' }]);
  const combo = cand('needs-the-combination', sel.slice(0, 3).map((id) => ({ capabilityId: id, importance: 'valuable' as const, explanation: '' })));
  const out = rank([one, combo], { caps: sel, family: () => 'E' });
  assert.equal(out[0].id, 'needs-the-combination');
  assert.equal(out[0].direct.length, 3);
  assert.match(out[0].summary, /Needs 3 of your 4 capabilities/);
  const s = scoreCandidate(one, { caps: ['empathy'], family: () => 'E' });
  assert.equal(s.strength, 'strong');
  // a role with none of the selected capabilities is not returned
  assert.equal(rank([cand('none', [])], { caps: sel, family: () => 'E' }).length, 0);
});

test('matching: environment and preferences change the ranking without hiding results', () => {
  const links = [{ capabilityId: 'negotiation', importance: 'essential' as const, explanation: '' }];
  const remote = cand('remote', links, { remote: true });
  const onsite = cand('onsite', links, { remote: false });
  const r = rank([onsite, remote], { caps: ['negotiation'], family: () => 'C', prefs: ['remote'] });
  assert.deepEqual(r.map((x) => x.id), ['remote', 'onsite']);
  assert.deepEqual(r[1].prefMisses, ['remote']);
});

test('skill ids are cleaned', () => {
  assert.deepEqual(cleanSkillIds(['Empathy', 'empathy', '<x>', 'a', 'building-trust']), ['empathy', 'building-trust']);
});

test('store: seeds once, idempotently, and serves capability queries', async () => {
  reset();
  await ensureHuman();
  const db = await getDb();
  const n = Number((await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM hx_capabilities'))!.n);
  assert.equal(n, CAPABILITY_SEED.length);
  // re-seed does not duplicate and keeps admin edits
  await db.run("UPDATE hx_capabilities SET definition = 'Edited by admin', origin = 'admin' WHERE id = 'empathy'");
  await db.run("UPDATE hx_meta SET value = 'old' WHERE key = 'seed'");
  invalidateHuman(true);
  await ensureHuman();
  assert.equal(Number((await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM hx_capabilities'))!.n), CAPABILITY_SEED.length);
  assert.equal((await db.get<{ definition: string }>("SELECT definition FROM hx_capabilities WHERE id = 'empathy'"))!.definition, 'Edited by admin');
  assert.equal((await db.get<{ value: string }>("SELECT value FROM hx_meta WHERE key = 'seed'"))!.value, SEED_VERSION);
  const idx = await hxIndex();
  assert.equal(idx.families.length, 15);
  const page = await listCapabilities({ family: 'emotional-intelligence', size: 12 });
  assert.ok(page.total > 12 && page.items.length === 12);
  assert.ok(page.items.every((c) => c.family === 'emotional-intelligence'));
  const q = await listCapabilities({ q: 'negotiat' });
  assert.ok(q.items.some((c) => c.id === 'negotiation'));
  const d = await capabilityDetail('negotiation');
  assert.ok(d && d.roles.length > 0 && d.related.length > 0);
});

test('store: role search combines filters server-side with pagination', async () => {
  reset();
  const all = await searchRoles({ size: 24 });
  assert.ok(all.total > 400);
  assert.equal(all.items.length, 24);
  const growingRemote = await searchRoles({ outlook: ['growing'], remote: true });
  assert.ok(growingRemote.total > 0 && growingRemote.total < all.total);
  assert.ok(growingRemote.items.every((r) => r.outlook === 'growing' && Number(r.remote) === 1));
  const both = await searchRoles({ caps: ['building-trust', 'negotiation'] });
  const any = await searchRoles({ caps: ['building-trust', 'negotiation'], capMode: 'any' });
  assert.ok(both.total > 0 && any.total >= both.total);
  for (const r of both.items) {
    const ids = r.caps.map((c) => c.id);
    assert.ok(ids.includes('building-trust') && ids.includes('negotiation'));
  }
  const essential = await searchRoles({ caps: ['empathy'], importance: ['essential'] });
  assert.ok(essential.items.every((r) => r.caps.find((c) => c.id === 'empathy')?.importance === 'essential'));
  const physical = await searchRoles({ ai: ['physical'], family: ['physical-intervention-and-dexterity'] });
  assert.ok(physical.total > 0);
  const last = await searchRoles({ page: 999 });
  assert.ok(last.page >= 1 && last.items.length > 0, 'page is clamped');
});

test('store: different capability combinations give different professions', async () => {
  reset();
  const care = await matchRoles({ caps: ['empathy', 'conflict-resolution', 'building-trust', 'emotional-intelligence', 'crisis-leadership', 'active-listening'] });
  const creative = await matchRoles({ caps: ['original-creative-direction', 'aesthetic-judgment', 'contextual-understanding', 'negotiation', 'leadership', 'strategic-imagination'] });
  assert.ok(care.results.length >= 5 && creative.results.length >= 5);
  const a = care.results.slice(0, 5).map((r) => r.role.title);
  const b = creative.results.slice(0, 5).map((r) => r.role.title);
  assert.ok(a.filter((t) => b.includes(t)).length <= 1, `${a} vs ${b}`);
  assert.ok(care.results[0].direct.length >= 2, 'top match needs several of the selected capabilities');
  assert.ok(care.develop.length > 0);
  // titles are not repeated
  assert.equal(new Set(care.results.map((r) => r.role.title)).size, care.results.length);
  const unknown = await matchRoles({ caps: ['not-a-capability'] });
  assert.equal(unknown.results.length, 0);
});

test('store: suggested human skills for seats, validation, related roles, futures, industries', async () => {
  reset();
  const s = await suggestSkills('Software Engineer');
  assert.equal(s.source, 'market');
  assert.ok(s.auto.length >= 2 && s.owns.length > 0);
  const own = await suggestSkills('Pitch deck storyteller');
  assert.equal(own.source, 'lens');
  assert.ok(own.auto.length >= 1);
  assert.deepEqual(await validSkills(['empathy', 'made-up-skill', 'negotiation']), ['empathy', 'negotiation']);
  const sim = await similarRoles(1, { limit: 4 });
  assert.ok(sim.length > 0 && sim.every((r) => r.sharedCaps.length > 0));
  const alt = await similarRoles(1, { otherGroups: true, limit: 4 });
  assert.ok(alt.every((r) => r.grp !== 'Technology'));
  const f = await listFutures();
  assert.equal(f.length, FUTURE_SEED.length);
  assert.ok(f.every((x) => x.caps.length > 0));
  const ind = await industryComparison();
  assert.ok(ind.length > 50 && ind.every((i) => i.acc >= 0 && i.acc <= 3));
});

test('seats keep the human skills the client picked, validated, or the role defaults', async () => {
  reset();
  const { testEnv, makeUser, tableInput } = await import('./helpers.ts');
  const { createTable } = await import('../src/lib/tables.ts');
  const e = testEnv();
  const owner = await makeUser();
  const input = tableInput({}, [2000, 2000, 2000, 2000, 2000]);
  (input.seats as unknown as Record<string, unknown>[])[0].humanSkills = ['negotiation', 'not-a-capability', 'building-trust'];
  (input.seats as unknown as Record<string, unknown>[])[1].label = 'Software Engineer';
  const r = await createTable(owner, input, e, true);
  assert.ok(r.ok, r.ok ? '' : r.error);
  const db = await getDb();
  const seats = await db.all<{ position: number; human_skills: string }>('SELECT position, human_skills FROM seats WHERE product_id = ? ORDER BY position', [r.ok ? r.id : '']);
  const first = seats.find((s) => s.human_skills.includes('negotiation'))!;
  assert.deepEqual(first.human_skills.split('\n'), ['negotiation', 'building-trust'], 'unknown ids are dropped');
  assert.ok(seats.every((s) => s.human_skills.split('\n').filter(Boolean).length >= 1), 'every seat has human skills (defaults when none picked)');
});

test('admin: capabilities, curated mappings and future profiles are editable and survive a refresh', async () => {
  reset();
  const { saveCapability, saveRoleCap, saveFuture, reseed } = await import('../src/lib/human/admin.ts');
  const c = await saveCapability('admin', { name: 'Reading tidal conditions', family: 'contextual-intelligence', basis: 'presence', definition: 'Judging tides and currents on the spot.', why: '', ai: '', human: '', industries: 'Maritime and ports', status: 'published' });
  assert.ok(c.ok);
  const dup = await saveCapability('admin', { name: 'Empathy', family: 'emotional-intelligence', basis: 'simulate', definition: 'A duplicate that should be refused.', why: '', ai: '', human: '', industries: '', status: 'published' });
  assert.equal(dup.ok, false, 'duplicate names are refused');
  const m = await saveRoleCap('admin', 1, { capability: 'reading-tidal-conditions', importance: 'essential', explanation: 'Curated for the test by an editor.', evidence: 'Editor review' });
  assert.ok(m.ok);
  assert.equal((await saveRoleCap('admin', 1, { capability: 'nope', importance: 'essential', explanation: 'Unknown capability here.', evidence: '' })).ok, false);
  await reseed('admin');
  const db = await getDb();
  const kept = await db.get<{ source: string }>("SELECT source FROM hx_role_caps WHERE role_id = 1 AND capability_id = 'reading-tidal-conditions'");
  assert.equal(kept?.source, 'admin', 'curated mapping survives a refresh');
  const bad = await saveFuture('admin', { title: 'Test Future Role', status: 'draft', why: 'It pays $90,000 a year on average.' });
  assert.equal(bad.ok, false, 'money figures are refused');
  const incomplete = await saveFuture('admin', { title: 'Another Future Role', status: 'published', why: 'Only one field is filled in here.' });
  assert.equal(incomplete.ok, false, 'publishing needs every field');
  const draft = await saveFuture('admin', { title: 'Another Future Role', status: 'draft', why: 'A draft can be partial.', caps: 'empathy:essential\nnegotiation:valuable' });
  assert.ok(draft.ok);
  assert.equal(Number((await db.get<{ n: number }>("SELECT COUNT(*) AS n FROM hx_future_caps WHERE future_id = 'another-future-role'"))!.n), 2);
});
