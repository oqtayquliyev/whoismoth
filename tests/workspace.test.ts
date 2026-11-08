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
  assert.equal((await addSeat(owner, r.id, { label: 'Too late', rewardCents: 1500 })).ok, false, 'roles are fixed after payment');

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
  // client milestone is active straight away; a professional's is a proposal
  assert.ok((await addMilestone(owner, r.id, { title: 'Wireframes', seatId: ids[1], amountCents: 5000 })).ok);
  assert.ok((await addMilestone(pro, r.id, { title: 'Usability test with 5 users' })).ok);
  assert.equal((await addMilestone(outsider, r.id, { title: 'Nope' })).ok, false);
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
  assert.ok(specs.length > 300);
  assert.ok(!specs.some((x) => MARKET.find((r) => r.title === x.title && r.type === 'Reclassified' && !MARKET.some((o) => o.title === x.title && o.type !== 'Reclassified'))), 'pickers offer only surviving roles');
});
