import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, testEnv, makeUser, makeTable, tableInput, createTable } from './helpers.ts';
import {seatsFor, getProduct, canViewProduct, maskSeats, claimSeat, listTables} from '../src/lib/tables.ts';
import { saveUpload, sniffImage, MAX_UPLOAD_BYTES, MAX_UNATTACHED } from '../src/lib/uploads.ts';
import { createInvite, revokeInvite, getInvite, acceptInvite, hasAcceptedInvite } from '../src/lib/invites.ts';
import { completeOnboarding, afterAuthPath } from '../src/lib/onboarding.ts';
import { getDb } from '../src/lib/db.ts';
import { makePng } from './helpers.ts';

const PNG = makePng(32, 32);

test('uploads: only real images under 5 MB, and not unlimited', async () => {
  freshDb();
  const u = await makeUser();
  assert.equal(sniffImage(new TextEncoder().encode('<svg onload=alert(1)></svg>   ')), null);
  assert.equal((await saveUpload(u, new TextEncoder().encode('<html><script>x</script></html>'))).ok, false);
  assert.equal((await saveUpload(u, new Uint8Array(MAX_UPLOAD_BYTES + 1))).ok, false);
  for (let i = 0; i < MAX_UNATTACHED; i++) assert.equal((await saveUpload(u, PNG)).ok, true);
  assert.equal((await saveUpload(u, PNG)).ok, false, 'too many unattached files');
  assert.equal((await saveUpload(await makeUser(), makePng(8, 8))).ok, false, 'too small to be a screenshot');
});

test('private tables are hidden from outsiders until an invite is opened', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const guest = await makeUser();
  const r = await createTable(owner, tableInput({ visibility: 'private' }), e, false);
  assert.ok(r.ok);
  const p = (await getProduct(r.id))!;
  assert.equal(p.visibility, 'private');
  assert.equal(await canViewProduct(p, null, false), false);
  assert.equal(await canViewProduct(p, { id: guest }, false), false);
  assert.equal(await canViewProduct(p, { id: owner }, false), true);
  assert.equal((await listTables({} as never)).some((t) => t.product.id === r.id), false, 'not listed publicly');

  const seat = (await seatsFor([r.id])).get(r.id)![0];
  const inv = await createInvite(owner, seat.id);
  assert.ok(inv.ok);
  assert.deepEqual(await createInvite(owner, seat.id), inv, 'same link until revoked');
  assert.equal((await createInvite(guest, seat.id)).ok, false, 'only the owner can invite');
  const view = await getInvite(inv.token);
  assert.equal(view?.role, seat.role);
  await acceptInvite(inv.token, guest);
  assert.equal(await hasAcceptedInvite(r.id, guest), true);
  assert.equal(await canViewProduct(p, { id: guest }, false), true);
  assert.equal(await revokeInvite(owner, seat.id), true);
  assert.equal(await getInvite(inv.token), null, 'revoked links stop working');
  assert.equal(await getInvite('short'), null);
});

test('anonymous tables hide names from everyone but the owner and the person', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const a = await makeUser();
  const other = await makeUser();
  const r = await createTable(owner, tableInput({ anonymous: true }), e, false);
  assert.ok(r.ok);
  const p = (await getProduct(r.id))!;
  const [s0] = (await seatsFor([r.id])).get(r.id)!;
  assert.ok((await claimSeat(a, s0.id, false, new Date(), true)).ok);
  const seats = (await seatsFor([r.id])).get(r.id)!;
  const name = (v: typeof seats) => v.find((s) => s.id === s0.id)!.judge_name;
  const role = (x: string) => x;
  assert.match(name(maskSeats(seats, p, other, false, role))!, /^Anonymous/);
  assert.match(name(maskSeats(seats, p, null, false, role))!, /^Anonymous/);
  assert.equal(maskSeats(seats, p, null, false, role).find((s) => s.id === s0.id)!.judge_handle, null);
  assert.notEqual(name(maskSeats(seats, p, owner, false, role)), name(maskSeats(seats, p, other, false, role)));
  assert.notEqual(name(maskSeats(seats, p, a, false, role)), name(maskSeats(seats, p, other, false, role)));
});

test('a link or a screenshot is required, and the screenshot must be yours', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const other = await makeUser();
  assert.equal((await createTable(owner, tableInput({ url: '' }), e, false)).ok, false);
  const mine = await saveUpload(owner, PNG);
  const theirs = await saveUpload(other, PNG);
  assert.ok(mine.ok && theirs.ok);
  assert.equal((await createTable(owner, tableInput({ url: '', imageId: theirs.id }), e, false)).ok, false, 'cannot attach someone else’s upload');
  const noBreaker = (extra: Record<string, unknown>) => tableInput({ ...extra, seats: (['analyst', 'copywriter', 'designer', 'strategist', 'human'] as const).map((role) => ({ role, rewardCents: 0 })) });
  const breakerOnly = await createTable(owner, tableInput({ url: '', imageId: mine.id }), e, false);
  assert.equal(breakerOnly.ok, false, 'a Security tester seat needs a real link');
  assert.equal((await createTable(owner, noBreaker({ url: '', imageId: mine.id }), e, false)).ok, true);
});

test('onboarding sends new people to pick roles once, then on their way', async () => {
  freshDb();
  const u = await makeUser();
  const db = await getDb();
  await db.run("UPDATE users SET onboarded_at = NULL, skills = '' WHERE id = ?", [u]);
  assert.equal(await afterAuthPath(u, '/i/abc'), '/i/abc', 'a specific destination wins');
  assert.equal(await afterAuthPath(u, '/'), '/tables?start=1', 'new people land on the tables page with the popup');
  await completeOnboarding(u, ['designer', 'strategist', 'wizard', 'designer']);
  const row = await db.get<{ skills: string }>('SELECT skills FROM users WHERE id = ?', [u]);
  assert.equal(row?.skills, 'designer,strategist');
  assert.equal(await afterAuthPath(u, '/i/abc'), '/i/abc');
});
