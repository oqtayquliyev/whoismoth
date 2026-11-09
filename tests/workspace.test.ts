import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, testEnv, makeUser, tableInput, goodTake, fundForTests } from './helpers.ts';
import { createTable, claimSeat, leaveSeat } from '../src/lib/tables.ts';
import { saveTake, decideTake, balances } from '../src/lib/takes.ts';
import { getDb } from '../src/lib/db.ts';
import { lensFor, seatName } from '../src/lib/roles.ts';
import {
  boardFor, setMoth, reorderSeats, removeFromSeat, addSeat, logTime, decideTime, billedCents, addMilestone, moveMilestone, listMilestones,
  postChat, listChat, scheduleMeeting, listMeetings, isMember, setCompany, companyTables, companySlug, cleanSeatPricing, parseDuration,
} from '../src/lib/workspace.ts';
import { ROLES as MARKET, STATS, views, specializationTitles } from '../src/lib/humanJobs.ts';

async function seats(productId: string) {
  return (await getDb()).all<{ id: string; role: string; role_label: string; pricing: string; hourly_rate_cents: number | null; reward_cents: number; position: number }>(
    'SELECT id, role, role_label, pricing, hourly_rate_cents, reward_cents, position FROM seats WHERE product_id = ? ORDER BY position',
    [productId],
  );
}

test('specialised and hourly seats are created from the table input', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser('Client');
  const r = await createTable(owner, tableInput({
    testScope: '',
    seats: [
      { role: 'designer', rewardCents: 3000 },
      { role: '', label: 'Registered Nurse', rewardCents: 3000 },
      { role: 'analyst', label: 'Pricing analyst for clinics', rewardCents: 0, pricing: 'hourly', hourlyRateCents: 4000, maxHours: 2 },
      { role: 'human', label: 'Our own unique QA lead', rewardCents: 2000 },
    ],
  }), e, true);
  assert.ok(r.ok, r.ok ? '' : r.error);
  const s = await seats(r.id);
  assert.equal(s.length, 4);
  const nurse = s.find((x) => x.role_label === 'Registered Nurse')!;
  assert.equal(nurse.role, lensFor('Registered Nurse'), 'a typed role gets a lens from its words');
  const hourly = s.find((x) => x.pricing === 'hourly')!;
  assert.equal(hourly.hourly_rate_cents, 4000);
  assert.equal(hourly.reward_cents, 8000, 'the cap is rate × max hours');
  assert.equal(seatName({ role: 'designer' }), 'Designer');
  assert.equal(seatName({ role: 'designer', role_label: 'Brand designer' }), 'Brand designer');
  // the company comes from the client's profile and can be changed
  assert.ok((await setCompany(owner, r.id, 'Lamp Labs')).ok);
  assert.equal(companySlug('Lamp Labs'), 'lamp-labs');
});

test('roles can be added before payment, the board tracks the moth, order, history and replacements', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser('Client');
  const [a, b, c] = [await makeUser('Ann'), await makeUser('Bo'), await makeUser('Cy')];
  const r = await createTable(owner, tableInput({ testScope: '', workOrder: 'sequential', seats: [{ role: 'analyst', rewardCents: 1000 }, { role: 'designer', rewardCents: 1000 }, { role: 'human', rewardCents: 1000 }] }), e, true);
  assert.ok(r.ok);
  // any number of roles: add a fourth and fifth before paying
  assert.ok((await addSeat(owner, r.id, { label: 'Conversation Designer', rewardCents: 1500 })).ok);
  assert.ok((await addSeat(owner, r.id, { label: 'Data Steward', pricing: 'hourly', hourlyRateCents: 3000, maxHours: 2 })).ok);
  assert.equal((await addSeat(a, r.id, { label: 'Sneaky', rewardCents: 1500 })).ok, false, 'only the client adds roles');
  assert.equal((await seats(r.id)).length, 5);
  await fundForTests(r.id);
  {
    // After payment a new role is not free: its price and fee are added to what the client still owes.
    const before = await (await getDb()).get<{ budget_cents: number; paid_cents: number }>('SELECT budget_cents, paid_cents FROM products WHERE id = ?', [r.id]);
    assert.ok((await addSeat(owner, r.id, { label: 'Late Reviewer', rewardCents: 1500 })).ok, 'roles can be added to a paid project');
    const after = await (await getDb()).get<{ budget_cents: number; paid_cents: number }>('SELECT budget_cents, paid_cents FROM products WHERE id = ?', [r.id]);
    assert.ok(Number(after!.budget_cents) > Number(before!.budget_cents) && Number(after!.paid_cents) < Number(after!.budget_cents), 'the new role is owed, not free');
  }

  const ids = (await seats(r.id)).map((x) => x.id);
  // sequential: only the first seat can be taken, until the client chooses a moth out of order
  assert.ok((await claimSeat(a, ids[0], false, new Date(), true)).ok);
  assert.deepEqual(await claimSeat(b, ids[1], false, new Date(), true), { ok: false, error: 'wait_turn' });
  // the client rearranges the start order: seat 2 goes first
  assert.ok((await reorderSeats(owner, r.id, [ids[1], ids[0], ...ids.slice(2)])).ok);
  assert.equal((await reorderSeats(owner, r.id, [ids[0]])).ok, false, 'every seat once');
  assert.ok((await claimSeat(b, ids[1], false, new Date(), true)).ok, 'now first in order');
  let board = (await boardFor(r.id))!;
  assert.equal(board.seats[0].id, ids[1]);
  assert.equal(board.mothName, 'Bo', 'in ordered tables the first unfinished seat is the moth');
  // the client puts Ann to work instead
  assert.ok((await setMoth(owner, r.id, ids[0])).ok);
  board = (await boardFor(r.id))!;
  assert.equal(board.mothName, 'Ann');
  assert.equal((await setMoth(a, r.id, ids[1])).ok, false, 'only the client picks the moth');
  // replace Ann; Cy takes over; the board remembers both
  assert.equal((await removeFromSeat(owner, ids[0], 'short')).ok, false, 'needs a reason');
  assert.ok((await removeFromSeat(owner, ids[0], 'No progress for three days, need someone today')).ok);
  assert.deepEqual(await claimSeat(c, ids[0], false, new Date(), true), { ok: false, error: 'wait_turn' }, 'ordered: Bo is first');
  assert.ok((await reorderSeats(owner, r.id, ids)).ok, 'the client moves the open seat back to the front');
  assert.ok((await claimSeat(c, ids[0], false, new Date(), true)).ok);
  board = (await boardFor(r.id))!;
  const seat = board.seats.find((x) => x.id === ids[0])!;
  assert.equal(seat.current?.name, 'Cy');
  assert.equal(seat.previous[0].name, 'Ann');
  assert.equal(seat.previous[0].outcome, 'removed');
  assert.equal(seat.previous[0].replacedBy, 'Cy');
  // leaving is recorded too
  assert.ok(await leaveSeat(b, ids[1]));
  board = (await boardFor(r.id))!;
  assert.equal(board.seats.find((x) => x.id === ids[1])!.previous[0].outcome, 'left');
  // anonymous names on the public board
  const anon = (await boardFor(r.id, { hideNames: true }))!;
  assert.ok(anon.seats.every((x) => !x.current || x.current.name.startsWith('Contributor')));
  // former contributors stay in the private channel
  assert.ok(await isMember(r.id, a));
  assert.equal(await isMember(r.id, await makeUser('Stranger')), false);
});

test('hourly seats are paid from logged time, capped at the seat budget', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser('Client');
  const pro = await makeUser('Pro');
  const r = await createTable(owner, tableInput({
    testScope: '',
    seats: [
      { role: 'analyst', label: 'Hourly analyst', rewardCents: 0, pricing: 'hourly', hourlyRateCents: 2000, maxHours: 2 },
      { role: 'designer', rewardCents: 2000 },
      { role: 'human', rewardCents: 2000 },
    ],
  }), e, true);
  assert.ok(r.ok);
  await fundForTests(r.id);
  const hourlySeat = (await seats(r.id)).find((x) => x.pricing === 'hourly')!;
  assert.equal((await logTime(pro, hourlySeat.id, { hours: '1' })).ok, false, 'not your seat yet');
  assert.ok((await claimSeat(pro, hourlySeat.id, false, new Date(), true)).ok);
  assert.equal(parseDuration('1', '30'), 90);
  assert.equal(parseDuration('0', '0'), null);
  const t1 = await logTime(pro, hourlySeat.id, { hours: '1', minutes: '15', note: 'Pricing model' });
  assert.ok(t1.ok && t1.cents === 2500, '1h15 at $20/h = $25');
  const t2 = await logTime(pro, hourlySeat.id, { hours: '0', minutes: '30' });
  assert.ok(t2.ok);
  assert.equal((await logTime(pro, hourlySeat.id, { hours: '25' })).ok, false, 'max 24 hours per entry');
  const db = await getDb();
  const s = await db.get<{ id: string; judge_id: string; reward_cents: number; pricing: string; hourly_rate_cents: number }>('SELECT * FROM seats WHERE id = ?', [hourlySeat.id]);
  assert.equal(await billedCents(db, s!), 3500, '1h45 = $35');
  // the client rejects the 30-minute entry
  const entries = await db.all<{ id: string; minutes: number }>('SELECT id, minutes FROM time_entries WHERE seat_id = ?', [hourlySeat.id]);
  assert.ok((await decideTime(owner, entries.find((x) => x.minutes === 30)!.id, false)).ok);
  assert.equal(await billedCents(db, s!), 2500);
  // more time than the cap: paid up to the cap
  assert.ok((await logTime(pro, hourlySeat.id, { hours: '3' })).ok);
  assert.equal(await billedCents(db, s!), 4000, 'capped at 2h × $20');
  // approval pays the billed amount
  assert.ok((await saveTake(pro, hourlySeat.id, goodTake, true)).ok);
  assert.ok((await decideTake(owner, hourlySeat.id, { kind: 'approve' })).ok);
  const bal = await balances(pro);
  assert.equal(bal.clearingCents + bal.availableCents, 4000);
  assert.equal(cleanSeatPricing({ pricing: 'hourly', hourlyRateCents: 100, maxHours: 1 }).ok, false, 'minimum rate');
});

test('milestones, the table channel and meetings', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser('Client');
  const pro = await makeUser('Pro');
  const outsider = await makeUser('Out');
  const r = await createTable(owner, tableInput({ testScope: '', seats: [{ role: 'analyst', rewardCents: 1000 }, { role: 'designer', rewardCents: 1000 }, { role: 'human', rewardCents: 1000 }] }), e, true);
  assert.ok(r.ok);
  await fundForTests(r.id);
  const ids = (await seats(r.id)).map((x) => x.id);
  assert.ok((await claimSeat(pro, ids[1], false, new Date(), true)).ok);
  // a client milestone is paid first: hidden from the professional until the payment arrives
  assert.equal((await addMilestone(owner, r.id, { title: 'Free work', seatId: ids[1] })).ok, false, 'client milestones need an amount');
  assert.equal((await addMilestone(owner, r.id, { title: 'No seat', amountCents: 5000 })).ok, false, 'client milestones need a role');
  const paid = await addMilestone(owner, r.id, { title: 'Wireframes', seatId: ids[1], amountCents: 5000 });
  assert.ok(paid.ok);
  assert.ok((await addMilestone(pro, r.id, { title: 'Usability test with 5 users' })).ok);
  assert.equal((await addMilestone(outsider, r.id, { title: 'Nope' })).ok, false);
  assert.deepEqual((await listMilestones(r.id)).map((m) => m.title), ['Usability test with 5 users'], 'the professional does not see the unpaid milestone');
  assert.deepEqual((await listMilestones(r.id, { includeUnpaid: true })).map((m) => m.status), ['unpaid', 'proposed']);
  const before = (await seats(r.id))[1].reward_cents;
  const { simulateMilestonePayment } = await import('../src/lib/milestonePay.ts');
  assert.equal((await simulateMilestonePayment(pro, paid.ok ? paid.id : '')).ok, false, 'only the client (an admin owner) records a test payment');
  assert.ok((await simulateMilestonePayment(owner, paid.ok ? paid.id : '')).ok);
  assert.equal((await seats(r.id))[1].reward_cents, before + 5000, 'the paid amount joins the seat pay');
  let ms = await listMilestones(r.id);
  assert.deepEqual(ms.map((m) => m.status), ['active', 'proposed']);
  assert.equal(ms[1].seatId, ids[1], "a professional's milestone belongs to their seat");
  assert.equal((await moveMilestone(pro, ms[1].id, 'accept')).ok, false, 'only the client accepts');
  assert.ok((await moveMilestone(owner, ms[1].id, 'accept')).ok);
  assert.ok((await moveMilestone(pro, ms[0].id, 'submit')).ok);
  assert.equal((await moveMilestone(pro, ms[0].id, 'approve')).ok, false);
  assert.ok((await moveMilestone(owner, ms[0].id, 'approve')).ok);
  ms = await listMilestones(r.id);
  assert.equal(ms[0].status, 'approved');
  // private channel with names, roles and system events
  assert.equal((await postChat({ id: outsider, name: 'Out' }, r.id, false, 'hello')).ok, false, 'private to the table');
  assert.ok((await postChat({ id: pro, name: 'Pro' }, r.id, false, 'First draft is up in the milestone.')).ok);
  assert.equal((await postChat({ id: pro, name: 'Pro' }, r.id, false, 'mail me at pro@example.com')).ok, false, 'no contact details');
  const chat = await listChat(r.id, owner, false, null);
  assert.ok(chat.ok);
  if (chat.ok) {
    assert.ok(chat.messages.some((m) => m.kind === 'system' && m.body.includes('milestone')));
    const line = chat.messages.find((m) => m.kind === 'text')!;
    assert.equal(line.role, 'Designer');
    assert.deepEqual(chat.members.map((m) => m.side), ['client', 'pro']);
  }
  // meetings
  const later = new Date(Date.now() + 86_400_000).toISOString();
  assert.equal((await scheduleMeeting({ id: pro, name: 'Pro' }, r.id, false, { title: 'Kickoff', startsAt: later, link: 'http://insecure.example.com' })).ok, false, 'https links only');
  assert.ok((await scheduleMeeting({ id: pro, name: 'Pro' }, r.id, false, { title: 'Kickoff', startsAt: later, minutes: 45 })).ok);
  assert.equal((await listMeetings(r.id))[0].minutes, 45);
});

test('company pages list a company’s public tables', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser('Client');
  const r = await createTable(owner, tableInput({ testScope: '', seats: [{ role: 'analyst', rewardCents: 1000 }, { role: 'designer', rewardCents: 1000 }, { role: 'human', rewardCents: 1000 }] }), e, true);
  assert.ok(r.ok);
  await fundForTests(r.id);
  await setCompany(owner, r.id, 'Moth & Co');
  const c = await companyTables(companySlug('Moth & Co'));
  assert.equal(c?.name, 'Moth & Co');
  assert.equal(c?.tables.length, 1);
  assert.equal(await companyTables('nobody'), null);
});

test('role market forecast keeps real titles and challenges weak new roles', () => {
  assert.ok(STATS.roles > 500);
  assert.ok(STATS.reclassified > 30, 'weak candidates are reclassified, not counted as jobs');
  const titles = MARKET.map((r) => r.title);
  assert.ok(!titles.some((t) => /^AI-Assisted /.test(t)), 'no "AI-Assisted X" renames');
  const tech = MARKET.find((r) => r.existing === 'Lab Technician')!;
  assert.equal(tech.title, 'Laboratory Technician');
  assert.equal(tech.outcome, 'Compressed');
  const lav = MARKET.find((r) => r.title === 'Laboratory Automation Validation Specialist')!;
  assert.equal(lav.type, 'Evolved');
  assert.equal(lav.label, 'Laboratory Scientist → Laboratory Automation Validation Specialist');
  const scribe = MARKET.find((r) => r.title === 'Medical Scribe')!;
  assert.equal(scribe.outcome, 'Displaced');
  const radiologist = MARKET.find((r) => r.title === 'Radiologist')!;
  assert.equal(radiologist.exposure, 'Moderate');
  assert.equal(radiologist.impact, 'Likely to expand', 'task exposure is not job loss');
  for (const v of views()) assert.ok(v.roles.length > 0, v.name);
  const specs = specializationTitles();
  assert.ok(specs.length > 150, 'remote-friendly roles only');
  assert.ok(!specs.some((x) => x.title === 'Bus Driver'), 'no on-site jobs in pickers');
  assert.ok(!specs.some((x) => MARKET.find((r) => r.title === x.title && r.type === 'Reclassified' && !MARKET.some((o) => o.title === x.title && o.type !== 'Reclassified'))), 'pickers offer only surviving roles');
});

import { setWorking, startMany, spinStart, promoteSeat, promotedVacancies } from '../src/lib/workspace.ts';
import { reviewTable, reviewPro, pendingReviews } from '../src/lib/review.ts';
import { saveTaxInfo, taxInfo } from '../src/lib/tax.ts';
import { blockReason } from '../src/lib/payouts.ts';
import { listTables } from '../src/lib/tables.ts';
import { saveUpload, mayOpenUpload } from '../src/lib/uploads.ts';
import { setAvatar } from '../src/lib/pros.ts';
import { makePng } from './helpers.ts';

test('several people can work at once; the client can spin the bottle and promote open roles', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser('Client');
  const [a, b] = [await makeUser('Ann'), await makeUser('Bo')];
  const r = await createTable(owner, tableInput({ testScope: '', seats: [{ role: 'analyst', rewardCents: 1000 }, { role: 'designer', rewardCents: 1000 }, { role: 'human', rewardCents: 1000 }] }), e, true);
  assert.ok(r.ok);
  await fundForTests(r.id);
  const ids = (await seats(r.id)).map((x) => x.id);
  // nobody seated: the bottle picks an open role and promotes it
  const s0 = await spinStart(owner, r.id, new Date(), () => 0.99);
  assert.ok(s0.ok && s0.kind === 'promoted');
  assert.equal((await promotedVacancies()).length, 1);
  assert.equal((await promoteSeat(a, ids[0], true)).ok, false, 'only the client promotes');
  assert.ok((await claimSeat(a, ids[0], false, new Date(), true)).ok);
  assert.ok((await claimSeat(b, ids[1], false, new Date(), true)).ok);
  assert.ok((await promoteSeat(owner, ids[2], true)).ok);
  assert.equal((await promoteSeat(owner, ids[0], true)).ok, false, 'a filled role is not a vacancy');
  // start both at once
  const m = await startMany(owner, r.id, [ids[0], ids[1], ids[2]]);
  assert.ok(m.ok && m.started === 2, 'the open seat cannot be started');
  let board = (await boardFor(r.id))!;
  assert.deepEqual([...board.workingIds].sort(), [ids[0], ids[1]].sort());
  assert.equal(board.mothName, 'Ann, Bo');
  assert.ok((await setWorking(owner, ids[0], false)).ok);
  board = (await boardFor(r.id))!;
  assert.deepEqual(board.workingIds, [ids[1]]);
  // spin: the only seated person not working is Ann
  const s1 = await spinStart(owner, r.id, new Date(), () => 0);
  assert.ok(s1.ok && s1.kind === 'started' && s1.seatId === ids[0]);
  assert.equal((await spinStart(a, r.id)).ok, false, 'only the client spins');
});

test('admin review gates new tables and professionals; tax info gates payouts', async () => {
  freshDb();
  const e = testEnv({ REVIEW_REQUIRED: 'true', TAX_INFO_REQUIRED: 'true' });
  const owner = await makeUser('Client');
  const pro = await makeUser('Pro');
  const r = await createTable(owner, tableInput({ testScope: '', seats: [{ role: 'analyst', rewardCents: 1000 }, { role: 'designer', rewardCents: 1000 }, { role: 'human', rewardCents: 1000 }] }), e, true);
  assert.ok(r.ok);
  await fundForTests(r.id);
  assert.equal((await listTables({})).length, 0, 'pending tables are not listed');
  assert.equal((await listTables({ ownerId: owner })).length, 1, 'the owner still sees it');
  const ids = (await seats(r.id)).map((x) => x.id);
  assert.deepEqual(await claimSeat(pro, ids[0], false, new Date(), true), { ok: false, error: 'pending_review' });
  assert.ok((await pendingReviews()).some((x) => x.kind === 'table'));
  assert.equal((await reviewTable('admin', r.id, false, 'short')).ok, false, 'rejections need a reason');
  assert.ok((await reviewTable('admin', r.id, true, '')).ok);
  assert.equal((await listTables({})).length, 1);
  // a new professional waits for review before taking seats
  const db = await getDb();
  await db.run("UPDATE users SET pro_review = 'pending' WHERE id = ?", [pro]);
  assert.deepEqual(await claimSeat(pro, ids[0], false, new Date(), true), { ok: false, error: 'profile_pending' });
  assert.ok((await reviewPro('admin', pro, true, '')).ok);
  assert.ok((await claimSeat(pro, ids[0], false, new Date(), true)).ok);
  // payouts wait for a tax form
  await db.run("UPDATE users SET payout_method = 'wise', payout_details = 'x', legal_name = 'Pro Person', country = 'DE' WHERE id = ?", [pro]);
  assert.match((await blockReason(pro)) ?? '', /Tax information/);
  assert.equal((await saveTaxInfo(pro, { country: 'US', name: 'Pro Person', address: '1 Main St, Springfield', taxId: '12-34', certify: true })).ok, false, 'W-9 needs 9 digits');
  assert.equal((await saveTaxInfo(pro, { country: 'DE', name: 'Pro Person', address: 'Hauptstr. 1, Berlin', taxId: 'DE123456789' })).ok, false, 'must certify');
  const ok = await saveTaxInfo(pro, { country: 'DE', name: 'Pro Person', address: 'Hauptstr. 1, Berlin', taxId: 'DE 123 456 789', certify: true });
  assert.ok(ok.ok && ok.form === 'W-8BEN');
  const t = await taxInfo(pro);
  assert.equal(t.last4, '6789');
  const raw = await db.get<{ tax_id_enc: string }>('SELECT tax_id_enc FROM users WHERE id = ?', [pro]);
  assert.ok(raw && !raw.tax_id_enc.includes('123456789'), 'stored encrypted');
  assert.equal(await blockReason(pro), null);
  testEnv();
});

test('chat images are private to the table; profile photos are public', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser('Client');
  const pro = await makeUser('Pro');
  const outsider = await makeUser('Out');
  const r = await createTable(owner, tableInput({ testScope: '', seats: [{ role: 'analyst', rewardCents: 1000 }, { role: 'designer', rewardCents: 1000 }, { role: 'human', rewardCents: 1000 }] }), e, true);
  assert.ok(r.ok);
  await fundForTests(r.id);
  const ids = (await seats(r.id)).map((x) => x.id);
  assert.ok((await claimSeat(pro, ids[0], false, new Date(), true)).ok);
  const up = await saveUpload(pro, makePng(), new Date(), 'chat');
  assert.ok(up.ok);
  if (!up.ok) return;
  assert.equal((await postChat({ id: owner, name: 'Client' }, r.id, false, '', new Date(), up.id)).ok, false, 'only the uploader can attach it');
  const sent = await postChat({ id: pro, name: 'Pro' }, r.id, false, '', new Date(), up.id);
  assert.ok(sent.ok && sent.line.attachmentId === up.id && sent.line.body === 'Shared an image');
  assert.equal((await mayOpenUpload(up.id, { id: owner }, false)).allowed, true);
  assert.equal((await mayOpenUpload(up.id, { id: outsider }, false)).allowed, false);
  assert.equal((await mayOpenUpload(up.id, null, false)).allowed, false);
  const av = await saveUpload(pro, makePng(), new Date(), 'avatar');
  assert.ok(av.ok);
  if (!av.ok) return;
  assert.ok((await setAvatar(pro, av.id)).ok);
  assert.equal((await mayOpenUpload(av.id, null, false)).isPublic, true);
});
