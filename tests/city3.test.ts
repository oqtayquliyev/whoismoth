import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, makeUser, testEnv, makeTable } from './helpers.ts';
import { getDb } from '../src/lib/db.ts';
import { checkMessage, cityLinks } from '../src/lib/city/chat-filter.ts';
import { claimSeat } from '../src/lib/tables.ts';
import { addTask, updateTask, deleteTask, listTasks, maskTask, setBrand, cleanDue, MAX_TASKS } from '../src/lib/tasks.ts';
import { requestSeat, decideRequest, requestsFor, cancelRequest } from '../src/lib/city/requests.ts';
const PROP = { text: 'I can do this well and finish within the week.' };

async function open(ownerCount = 1) {
  freshDb();
  const e = testEnv();
  const owner = await makeUser('Olive Owner');
  const t = await makeTable(owner, e);
  const db = await getDb();
  await db.run("UPDATE products SET status = 'open', funded_at = ?, paid_cents = budget_cents WHERE id = ?", [new Date().toISOString(), t.id]);
  const seats = await db.all<{ id: string }>('SELECT id FROM seats WHERE product_id = ? ORDER BY position', [t.id]);
  void ownerCount;
  return { e, owner, t, db, seats: seats.map((s) => s.id) };
}

test('chat allows the site’s own city links and nothing else', () => {
  const host = 'whoismoth.com';
  assert.equal(checkMessage('Meet me here https://whoismoth.com/city?day=2026-10-23&at=12.5,-4.2', null, host).ok, true);
  assert.equal(checkMessage('/city?store=lamp-notes&seat=abc123', null, host).ok, true);
  assert.equal(checkMessage('https://evil.example/city?day=2026-10-23', null, host).ok, false);
  assert.equal(checkMessage('https://whoismoth.com/city?evil=1', null, host).ok, false);
  assert.equal(checkMessage('https://whoismoth.com/city?day=2026-10-23 and also https://scam.io', null, host).ok, false);
  assert.equal(checkMessage('pay me on paypal https://whoismoth.com/city?day=2026-10-23', null, host).ok, false);
  assert.equal(checkMessage('see https://whoismoth.com/city?day=2026-10-23 https://whoismoth.com/city?day=2026-10-22 https://whoismoth.com/city?day=2026-10-21', null, host).ok, false);
  assert.equal(cityLinks('go /city?store=a-b&seat=xyz now', host).length, 1);
  assert.equal(cityLinks('foo/city?store=a', host).length, 0);
});

test('the client adds tasks, hands them to a seat and changes the payment later', async () => {
  const { owner, t, db, seats } = await open();
  const other = await makeUser('Sam Stranger');
  assert.equal((await addTask(other, false, t.id, { title: 'Sneaky' })).ok, false);
  assert.equal((await addTask(owner, false, t.id, { title: 'x' })).ok, false, 'title too short');
  assert.equal((await addTask(owner, false, t.id, { title: 'Write the launch email', dueAt: 'tomorrow' })).ok, false);
  assert.equal((await addTask(owner, false, t.id, { title: 'Write the launch email', rewardCents: 9_999_999 })).ok, false);
  assert.equal((await addTask(owner, false, t.id, { title: 'Write the launch email', seatId: 'not-a-seat' })).ok, false);
  const day = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
  const r = await addTask(owner, false, t.id, { title: 'Write the launch email', details: 'Three short paragraphs.', dueAt: day, rewardCents: 0 });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.task.reward_cents, 0, 'payment can be left for later');
  // someone sits at seat 0; the client hands the task to that seat and sets the payment
  const worker = await makeUser('Wren Worker');
  assert.equal((await claimSeat(worker, seats[0], true, new Date(), true)).ok, true);
  const u = await updateTask(owner, false, r.task.id, { seatId: seats[0], rewardCents: 2500 });
  assert.equal(u.ok && u.task.reward_cents, 2500);
  assert.equal(u.ok && u.task.seat_id, seats[0]);
  // the worker may move it forward but not finish it or touch the money
  assert.equal((await updateTask(worker, false, r.task.id, { status: 'doing' })).ok, true);
  assert.equal((await updateTask(worker, false, r.task.id, { status: 'done' })).ok, false);
  const sneaky = await updateTask(worker, false, r.task.id, { rewardCents: 99999, title: 'Mine now' });
  assert.equal(sneaky.ok && sneaky.task.reward_cents, 2500, 'money is the client’s');
  assert.equal(sneaky.ok && sneaky.task.title, 'Write the launch email');
  assert.equal((await updateTask(other, false, r.task.id, { status: 'doing' })).ok, false);
  assert.equal((await updateTask(owner, false, r.task.id, { status: 'done' })).ok, true);
  const notes = await db.all<{ text: string }>('SELECT text FROM notifications WHERE user_id = ?', [worker]);
  assert.ok(notes.some((n) => /task was given to your seat/.test(n.text)));
  assert.ok(notes.some((n) => /planned payment/.test(n.text)));
  // the planned payment is hidden from people who are not on the task
  const [row] = await listTasks(t.id);
  assert.equal(maskTask(row, false).reward_cents, 0);
  assert.equal(maskTask(row, true).reward_cents, 2500);
  assert.equal((await deleteTask(worker, false, r.task.id)).ok, false);
  assert.equal((await deleteTask(owner, false, r.task.id)).ok, true);
  assert.equal((await listTasks(t.id)).length, 0);
  assert.equal(cleanDue('2026-02-30'), undefined);
  for (let i = 0; i < MAX_TASKS; i++) await addTask(owner, false, t.id, { title: `Task number ${i}` });
  assert.equal((await addTask(owner, false, t.id, { title: 'One too many' })).ok, false);
});

test('seat requests go to the client first; approval is required on tables that ask for it', async () => {
  const { owner, t, db, seats } = await open();
  const maya = await makeUser('Maya Mason');
  const noah = await makeUser('Noah Noble');
  assert.equal((await requestSeat(owner, seats[0], PROP)).ok, false, 'not on your own table');
  const r1 = await requestSeat(maya, seats[0], PROP);
  assert.equal(r1.ok && r1.request.status, 'pending');
  const again = await requestSeat(maya, seats[0], PROP);
  assert.equal(again.ok, false, 'a proposal can be sent only once per table');
  const r2 = await requestSeat(noah, seats[0], PROP);
  assert.equal(r2.ok, true);
  // the client sees names; strangers see only that someone asked
  const ownerView = await requestsFor(t.id, owner, false);
  assert.equal(ownerView?.pending.length, 2);
  assert.ok(ownerView?.pending.every((p) => p.name !== 'Someone'));
  const strangerView = await requestsFor(t.id, noah, false);
  assert.equal(strangerView?.pending.find((p) => !p.mine)?.name, 'Someone');
  assert.equal(strangerView?.mine.length, 1);
  // table asks for approval
  await db.run('UPDATE products SET approve_seats = 1 WHERE id = ?', [t.id]);
  assert.deepEqual(await claimSeat(maya, seats[0], false, new Date(), true), { ok: false, error: 'approval_required' });
  assert.equal((await decideRequest(maya, false, r1.ok ? r1.request.id : '', true)).ok, false, 'only the client decides');
  const ok = await decideRequest(owner, false, r1.ok ? r1.request.id : '', true);
  assert.deepEqual(ok, { ok: true, status: 'approved' });
  // approving one closes the others for that seat
  const view = await requestsFor(t.id, owner, false);
  assert.equal(view?.pending.length, 0);
  assert.deepEqual(await claimSeat(noah, seats[0], false, new Date(), true), { ok: false, error: 'approval_required' });
  assert.equal((await claimSeat(maya, seats[0], false, new Date(), true)).ok, true);
  // the spin-the-bottle draw is exempt
  const lou = await makeUser('Lou Lane');
  assert.equal((await claimSeat(lou, seats[1], true, new Date(), true)).ok, true);
  // a declined person waits before asking again; a taken seat cannot be asked for
  assert.equal((await requestSeat(noah, seats[0], PROP)).ok, false);
  const pat = await makeUser('Pat Pine');
  const rp = await requestSeat(pat, seats[2], PROP);
  assert.equal((await decideRequest(owner, false, rp.ok ? rp.request.id : '', false)).ok, true);
  const retry = await requestSeat(pat, seats[2], PROP);
  assert.equal(retry.ok, false);
  const quiet = await makeUser('Quinn Quiet');
  const rq = await requestSeat(quiet, seats[3], PROP);
  assert.equal(await cancelRequest(quiet, rq.ok ? rq.request.id : ''), true);
  const notes = await db.all<{ text: string }>('SELECT text FROM notifications WHERE user_id = ?', [maya]);
  assert.ok(notes.some((n) => /approved your request/.test(n.text)));
});

test('brand: logo and colour are the client’s to set', async () => {
  const { owner, t, db } = await open();
  const other = await makeUser('Sam Stranger');
  assert.equal((await setBrand(other, false, t.id, { color: '#ff5a1f' })).ok, false);
  assert.equal((await setBrand(owner, false, t.id, { color: 'red' })).ok, false);
  assert.equal((await setBrand(owner, false, t.id, { color: '#FF5A1F', approveSeats: true })).ok, true);
  const p = await db.get<{ brand_color: string; approve_seats: number; logo_id: string | null }>('SELECT brand_color, approve_seats, logo_id FROM products WHERE id = ?', [t.id]);
  assert.deepEqual(p, { brand_color: '#ff5a1f', approve_seats: 1, logo_id: null });
  assert.equal((await setBrand(owner, false, t.id, { logoId: 'someone-elses-upload' })).ok, false);
});

test('live presence: people in the same city see each other, other days and stale rows stay hidden', async () => {
  freshDb();
  const ida = await makeUser('Ann Walker');
  const idb = await makeUser('Bob Walker');
  const db = await getDb();
  const a = (await db.get<{ id: string; name: string; handle: string }>('SELECT id, name, handle FROM users WHERE id = ?', [ida]))!;
  const b = (await db.get<{ id: string; name: string; handle: string }>('SELECT id, name, handle FROM users WHERE id = ?', [idb]))!;
  const day = '2026-10-23';
  const at = (x: number) => ({ day, x, z: 2, h: 0, inside: '', look: {} });
  const { updatePresence, cleanPresence } = await import('../src/lib/city/presence.ts');
  const t0 = new Date('2026-10-23T10:00:00Z');
  assert.equal((await updatePresence(a, at(1), t0)).length, 0);
  const seen = await updatePresence(b, at(5), new Date(t0.getTime() + 1000));
  assert.equal(seen.length, 1);
  assert.equal(seen[0].handle, a.handle);
  // a different day is a different city
  const other = await updatePresence(b, { ...at(5), day: '2026-10-22' }, new Date(t0.getTime() + 2000));
  assert.equal(other.length, 0);
  // Ann went quiet for longer than the window
  const late = await updatePresence(b, at(5), new Date(t0.getTime() + 20000));
  assert.equal(late.length, 0);
  assert.equal(cleanPresence({ day: 'nope', x: 1, z: 1 }), null);
});

test('table voice: only the client and seated people can join, and signals reach the right person', async () => {
  const { owner, t, db, seats } = await open();
  const worker = await makeUser('Wendy Worker');
  const outsider = await makeUser('Otto Outsider');
  assert.equal((await claimSeat(worker, seats[0], true, new Date(), true)).ok, true);
  const row = async (id: string) => (await db.get<{ id: string; name: string; handle: string }>('SELECT id, name, handle FROM users WHERE id = ?', [id]))!;
  const [o, w, x] = [await row(owner), await row(worker), await row(outsider)];
  const { exchangeSignals, cleanSignals } = await import('../src/lib/city/voice.ts');
  const t0 = new Date('2026-10-23T10:00:00Z');
  assert.equal(await exchangeSignals(x, t.id, [], '', t0), null, 'outsider refused');
  const a = await exchangeSignals(o, t.id, [{ kind: 'hello', payload: '{"muted":false}' }], '', t0);
  assert.ok(a);
  const b = await exchangeSignals(w, t.id, [{ kind: 'hello', payload: '{"muted":true}' }, { kind: 'offer', to: o.handle, payload: 'sdp' }], '', new Date(t0.getTime() + 1000));
  assert.deepEqual(b!.peers.map((p) => p.handle), [o.handle]);
  const a2 = await exchangeSignals(o, t.id, [], '', new Date(t0.getTime() + 2000));
  assert.equal(a2!.signals.filter((s) => s.kind === 'offer').length, 1);
  assert.equal(a2!.peers[0].muted, true);
  assert.equal(a2!.signals[0].from, w.handle);
  // a signal addressed to somebody else is not delivered to me
  await exchangeSignals(w, t.id, [{ kind: 'ice', to: 'someone-else', payload: 'x' }], '', new Date(t0.getTime() + 3000));
  const a3 = await exchangeSignals(o, t.id, [], '', new Date(t0.getTime() + 3500));
  assert.equal(a3!.signals.filter((s) => s.kind === 'ice').length, 0);
  // a goodbye removes the person from the call list
  await exchangeSignals(w, t.id, [{ kind: 'bye' }], '', new Date(t0.getTime() + 4000));
  const a4 = await exchangeSignals(o, t.id, [], a3!.at, new Date(t0.getTime() + 4500));
  assert.equal(a4!.peers.length, 0);
  assert.deepEqual(cleanSignals([{ kind: 'evil' }, { kind: 'offer', to: 'bad handle!', payload: 'x' }]), [{ kind: 'offer', to: '', payload: 'x' }]);
});

test('status line: friendly text only, a role for talent pools, and clearing', async () => {
  freshDb();
  const id = await makeUser('Sia Status');
  const { setStatus, talentFor, cleanStatus } = await import('../src/lib/city/status.ts');
  assert.equal((await setStatus(id, { kind: 'work', text: 'Open to work, ping me at me@x.com', role: 'designer' })).ok, false, 'no contact details');
  assert.equal((await setStatus(id, { kind: 'work', text: 'x'.repeat(81), role: 'designer' })).ok, false, 'too long');
  const ok = await setStatus(id, { kind: 'work', text: 'Open to work: brand design', role: 'designer' });
  assert.equal(ok.ok, true);
  assert.equal((await talentFor('designer')).length, 1);
  assert.equal((await talentFor('developer')).length, 0);
  assert.equal(cleanStatus({ kind: 'work', text: '  ' }).ok, true);
  await setStatus(id, { kind: 'work', text: '' });
  assert.equal((await talentFor('designer')).length, 0);
});

test('room capacity: default 8, only the client changes it, members always get in', async () => {
  const { owner, t, db, seats } = await open();
  const { setRoomLimit, roomFullFor, cleanLimit } = await import('../src/lib/city/room.ts');
  const { updatePresence } = await import('../src/lib/city/presence.ts');
  const worker = await makeUser('Wendy Worker');
  assert.equal((await claimSeat(worker, seats[0], true, new Date(), true)).ok, true);
  const stranger = await makeUser('Sam Stranger');
  assert.equal((await db.get<{ room_limit: number }>('SELECT room_limit FROM products WHERE id = ?', [t.id]))!.room_limit, 8);
  assert.equal((await setRoomLimit(stranger, false, t.id, 3)).ok, false);
  assert.equal((await setRoomLimit(owner, false, t.id, 1)).ok, false);
  assert.equal(cleanLimit('abc'), null);
  assert.equal((await setRoomLimit(owner, false, t.id, 2)).ok, true);
  const now = new Date();
  for (let i = 0; i < 2; i++) {
    const uid = await makeUser(`Guest ${i}`);
    const u = (await db.get<{ id: string; name: string; handle: string }>('SELECT id, name, handle FROM users WHERE id = ?', [uid]))!;
    await updatePresence(u, { day: '2026-10-23', x: 0, z: 0, h: 0, inside: t.id, look: {} }, now);
  }
  assert.deepEqual(await roomFullFor(stranger, t.id, now), { limit: 2 });
  assert.equal(await roomFullFor(worker, t.id, now), null, 'seated people always get in');
  assert.equal(await roomFullFor(owner, `${t.id}-m`, now), null, 'the client always gets in');
});

test('proposals: one per person per table, length and link limits, safe attachment', async () => {
  const { owner, t, db, seats } = await open();
  const maya = await makeUser('Maya Proposer');
  const { cleanProposalLink, requestsFor } = await import('../src/lib/city/requests.ts');
  assert.equal(cleanProposalLink('http://x.com').ok, false, 'https only');
  assert.equal(cleanProposalLink('https://t.me/someone').ok, false, 'no chat shortcuts');
  assert.equal(cleanProposalLink('https://10.0.0.1/x').ok, false, 'no raw addresses');
  assert.equal(cleanProposalLink('https://user:pw@site.com').ok, false, 'no logins');
  assert.deepEqual(cleanProposalLink('https://mayo.design/work'), { ok: true, link: 'https://mayo.design/work' });
  assert.equal((await requestSeat(maya, seats[0], { text: 'too short' })).ok, false);
  assert.equal((await requestSeat(maya, seats[0], { text: 'x'.repeat(601) })).ok, false);
  assert.equal((await requestSeat(maya, seats[0], { text: 'Email me at a@b.com about this please, thanks' })).ok, false);
  assert.equal((await requestSeat(maya, seats[0], { text: 'I have six years of product design and can start today.', uploadId: 'not-mine-123456' })).ok, false, 'attachment must be yours');
  const ok = await requestSeat(maya, seats[0], { text: 'I have six years of product design and can start today.', link: 'https://mayo.design/work' });
  assert.equal(ok.ok, true);
  assert.equal((await requestSeat(maya, seats[1], { text: 'Second proposal to the same table should be refused.' })).ok, false, 'only once');
  const view = await requestsFor(t.id, owner, false);
  assert.equal(view!.pending[0].note.startsWith('I have six years'), true);
  assert.equal(view!.pending[0].link, 'https://mayo.design/work');
  const other = await requestsFor(t.id, await makeUser('Nosy Nate'), false);
  assert.equal(other!.pending[0].note, '', 'others cannot read it');
  void db;
});

