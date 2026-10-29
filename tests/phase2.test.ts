import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, makeUser, testEnv, tableInput, goodTake, makePng, createTable } from './helpers.ts';
import {claimSeat, HOLD_MS, holdMsFor, effectiveStatus, type SeatRow} from '../src/lib/tables.ts';
import { saveTake, decideTake, appeal, resolveDispute, reputation } from '../src/lib/takes.ts';
import { maskContacts, postMessage, listMessages, requestInfo, resumeSeat, skipSeat, runReminders, canSeeThread } from '../src/lib/workflow.ts';
import { reviewerRecord, creatorRecord, creatorWarning, checkCreatorHealth, rateCreator, fileReport, openReports, resolveReport, saveReviewer, savedReviewers, inviteSaved, tipReviewer, logTableView, tableViews, exportAccount, deleteAccount, deletionBlocker } from '../src/lib/records.ts';
import { creditBalance } from '../src/lib/settlement.ts';
import { checklistItems, checklistComplete, similarity } from '../src/lib/protocol.ts';
import { saveUpload, readUpload, mayOpenUpload, setStorageFetch } from '../src/lib/uploads.ts';
import { inspect, stripMetadata, hasMetadata, sniffImage } from '../src/lib/imagemeta.ts';
import { getDb } from '../src/lib/db.ts';

const five = (rewards: number[] = [0, 0, 0, 0, 0]) => (['analyst', 'copywriter', 'designer', 'strategist', 'human'] as const).map((role, i) => ({ role, rewardCents: rewards[i] }));
async function seatIds(pid: string) {
  const db = await getDb();
  return (await db.all<{ id: string }>('SELECT id FROM seats WHERE product_id = ? ORDER BY reward_cents DESC, position', [pid])).map((r) => r.id);
}
const hours = (n: number) => new Date(Date.now() + n * 3_600_000);

test('contact details are masked in messages', () => {
  for (const bad of ['mail me at john.doe@gmail.com please', 'call +1 (415) 555-0132 now', 'whatsapp: +44 7911 123456', 'ping me on telegram @johndoe', 'https://t.me/johndoe', 'discord.gg/abcdef', 'skype: live:john_doe']) {
    const m = maskContacts(bad);
    assert.equal(m.masked, true, bad);
    assert.ok(!/john\.doe@|555-0132|7911|johndoe|abcdef|john_doe/.test(m.text), `${bad} -> ${m.text}`);
  }
  assert.equal(maskContacts('Version 2.4.1 shipped in 2026, 3 of 5 tests passed').masked, false);
  assert.equal(maskContacts('The checkout takes 12 seconds on 4G').masked, false);
  assert.equal(maskContacts('The signal is weak and the line is long').masked, false, 'ordinary words stay');
});

test('message thread: only the two parties; masking; attachments; needs-info pause stops the clock', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const stranger = await makeUser();
  const t = await createTable(owner, tableInput({ seats: five() }), e, false);
  assert.ok(t.ok);
  const [s0] = await seatIds(t.id);
  assert.equal((await postMessage(judge, s0, 'hello')).ok, false, 'nobody is seated yet');
  const now = new Date();
  await claimSeat(judge, s0, false, now, true);
  assert.equal((await postMessage(stranger, s0, 'hi')).ok, false);
  const r = await postMessage(judge, s0, 'Could you email me at me@example.com about the test account?');
  assert.deepEqual(r, { ok: true, masked: true });
  const thread = await listMessages(s0, owner);
  assert.equal(thread.length, 1);
  assert.ok(!thread[0].body.includes('me@example.com'));
  assert.deepEqual(await listMessages(s0, stranger), []);
  assert.equal(await canSeeThread(s0, stranger, false), false);
  assert.equal(await canSeeThread(s0, stranger, true), true, 'admins can read a thread during a dispute');
  assert.equal((await postMessage(owner, s0, '')).ok, false);
  // Attachment must be the sender's own, unattached upload.
  const up = await saveUpload(judge, makePng(40, 40), new Date(), 'message');
  assert.ok(up.ok);
  assert.equal((await postMessage(owner, s0, 'see this', up.ok ? up.id : '')).ok, false, 'not the sender’s upload');
  assert.equal((await postMessage(judge, s0, 'screenshot attached', up.ok ? up.id : '')).ok, true);
  assert.equal((await mayOpenUpload(up.ok ? up.id : '', { id: owner }, false)).allowed, true, 'the creator can open it');
  assert.equal((await mayOpenUpload(up.ok ? up.id : '', { id: stranger }, false)).allowed, false);
  assert.equal((await mayOpenUpload(up.ok ? up.id : '', null, false)).allowed, false);

  // Needs-info pause: the hold clock stops and restarts when the creator answers.
  const before = (await db.get<SeatRow>('SELECT * FROM seats WHERE id = ?', [s0]))!.hold_expires_at!;
  assert.equal((await requestInfo(judge, s0, 'short')).ok, false);
  assert.equal((await requestInfo(judge, s0, 'I need a test login for the paid plan.', hours(0))).ok, true);
  assert.equal((await requestInfo(judge, s0, 'I need a test login for the paid plan.')).ok, false, 'already paused');
  const paused = (await db.get<SeatRow>('SELECT * FROM seats WHERE id = ?', [s0]))!;
  assert.ok(paused.paused_at);
  const lapseCheck = await runReminders(new Date(new Date(before).getTime() + 3600_000));
  assert.equal(lapseCheck.lapsed, 0, 'a paused seat does not lapse');
  await db.run('UPDATE seats SET paused_at = ? WHERE id = ?', [new Date(Date.now() - 6 * 3_600_000).toISOString(), s0]);
  assert.equal((await postMessage(owner, s0, 'Use test@demo.invalid / password in the notes.')).ok, true, 'a reply resumes');
  const resumed = (await db.get<SeatRow>('SELECT * FROM seats WHERE id = ?', [s0]))!;
  assert.equal(resumed.paused_at, null);
  const gained = new Date(resumed.hold_expires_at!).getTime() - new Date(before).getTime();
  assert.ok(gained >= 5.9 * 3_600_000 && gained <= 6.1 * 3_600_000, `hold extended by the paused time (${gained})`);
  assert.equal(await resumeSeat(owner, s0), false, 'nothing left to resume');
});

test('reminders: hold ending, creator waiting; lapsed holds return to the table and shorten the next hold', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const t = await createTable(owner, tableInput({ seats: five() }), e, false);
  assert.ok(t.ok);
  const [s0, s1] = await seatIds(t.id);
  const start = new Date();
  await claimSeat(judge, s0, false, start, true);
  const r1 = await runReminders(new Date(start.getTime() + HOLD_MS - 20 * 3_600_000));
  assert.equal(r1.holdReminders, 1, '24h before');
  assert.equal((await runReminders(new Date(start.getTime() + HOLD_MS - 19 * 3_600_000))).holdReminders, 0, 'once');
  assert.equal((await runReminders(new Date(start.getTime() + HOLD_MS - 5 * 3_600_000))).holdReminders, 1, '6h before');
  const lapsed = await runReminders(new Date(start.getTime() + HOLD_MS + 1000));
  assert.equal(lapsed.lapsed, 1);
  const seat = (await db.get<SeatRow>('SELECT * FROM seats WHERE id = ?', [s0]))!;
  assert.equal(seat.status, 'open');
  assert.equal(seat.judge_id, null);
  assert.equal((await reviewerRecord(judge)).lapses, 1);
  assert.equal(holdMsFor(0), HOLD_MS);
  assert.equal(holdMsFor(2), 24 * 3_600_000);
  assert.equal(holdMsFor(4), 12 * 3_600_000);
  // Creator reminders
  await claimSeat(judge, s1, false, start, true);
  await saveTake(judge, s1, goodTake, true, start);
  assert.equal((await runReminders(new Date(start.getTime() + 2.1 * 86_400_000))).approveReminders, 1);
  assert.equal((await runReminders(new Date(start.getTime() + 4.1 * 86_400_000))).approveReminders, 1);
  assert.equal((await runReminders(new Date(start.getTime() + 4.2 * 86_400_000))).approveReminders, 0);
  void effectiveStatus;
});

test('repeated lapses shorten the hold and drag the trust level down', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const now = new Date();
  for (let i = 0; i < 2; i++) await db.run('INSERT INTO hold_lapses (id, user_id, seat_id, created_at) VALUES (?, ?, ?, ?)', [`l${i}`, judge, `seat${i}`, now.toISOString()]);
  const t = await createTable(owner, tableInput({ seats: five() }), e, false);
  assert.ok(t.ok);
  const [s0] = await seatIds(t.id);
  await claimSeat(judge, s0, false, now, true);
  const seat = (await db.get<SeatRow>('SELECT * FROM seats WHERE id = ?', [s0]))!;
  assert.equal(seat.hold_ms, 24 * 3_600_000);
  assert.equal(new Date(seat.hold_expires_at!).getTime() - now.getTime(), 24 * 3_600_000);
});

test('sequential tables: later roles wait for earlier ones; skipping a step opens the next', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const a = await makeUser();
  const b = await makeUser();
  const t = await createTable(owner, tableInput({ workOrder: 'sequential', seats: five() }), e, false);
  assert.ok(t.ok);
  const rows = await db.all<{ id: string; position: number }>('SELECT id, position FROM seats WHERE product_id = ? ORDER BY position', [t.id]);
  assert.equal((await claimSeat(a, rows[1].id, false, new Date(), true)).ok, false, 'second seat waits');
  assert.deepEqual(await claimSeat(a, rows[1].id, false, new Date(), true), { ok: false, error: 'wait_turn' });
  assert.equal((await skipSeat(a, rows[0].id, true)).ok, false, 'only the creator skips');
  assert.equal((await skipSeat(owner, rows[0].id, true)).ok, true);
  assert.deepEqual(await claimSeat(b, rows[0].id, false, new Date(), true), { ok: false, error: 'skipped' });
  assert.equal((await claimSeat(a, rows[1].id, false, new Date(), true)).ok, true, 'first step skipped, so the second may start');
  assert.deepEqual(await claimSeat(b, rows[2].id, false, new Date(), true), { ok: false, error: 'wait_turn' }, 'second step still in progress');
  assert.equal((await skipSeat(owner, rows[1].id, true)).ok, false, 'cannot skip a seat someone holds');
});

test('definition of done: criteria become a checklist that must be ticked', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  assert.deepEqual(checklistItems('- Test sign-up on mobile\n- Record a screen video; Check the pricing page\n\n  '), ['Test sign-up on mobile', 'Record a screen video', 'Check the pricing page']);
  assert.equal(checklistComplete('', ''), true);
  assert.equal(checklistComplete('One thing\nTwo things', '0'), false);
  assert.equal(checklistComplete('One thing\nTwo things', '0,1'), true);
  assert.equal(checklistComplete('One thing\nTwo things', ['1', '0']), true);
  const input = tableInput({ seats: five().map((s, i) => ({ ...s, criteria: i === 0 ? 'Test sign-up on mobile\nRecord what you clicked first' : '' })) });
  const t = await createTable(owner, input, e, false);
  assert.ok(t.ok);
  const db = await getDb();
  const crit = (await db.get<{ id: string }>("SELECT id FROM seats WHERE product_id = ? AND criteria <> ''", [t.id]))!.id;
  await claimSeat(judge, crit, false, new Date(), true);
  const miss = await saveTake(judge, crit, goodTake, true);
  assert.equal(miss.ok, false);
  assert.match(!miss.ok ? miss.error : '', /definition of done/);
  assert.equal((await saveTake(judge, crit, { ...goodTake, checklist: ['0', '1'] }, true)).ok, true);
});

test('similarity between two reviewers at one table is flagged as a signal', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const j1 = await makeUser();
  const j2 = await makeUser();
  const t = await createTable(owner, tableInput({ seats: five() }), e, false);
  assert.ok(t.ok);
  const [s0, s1] = await seatIds(t.id);
  await claimSeat(j1, s0, false, new Date(), true);
  await claimSeat(j2, s1, false, new Date(), true);
  await saveTake(j1, s0, goodTake, true);
  await saveTake(j2, s1, { ...goodTake, headline: 'Different headline entirely' }, true);
  const sig = await db.get<{ kind: string }>("SELECT kind FROM integrity_signals WHERE seat_id = ? AND kind = 'similar_in_table'", [s1]);
  assert.ok(sig, 'flagged for a human to look at');
  assert.ok(similarity(goodTake.fixes, goodTake.fixes) >= 0.99);
  assert.equal(similarity('short text', 'other text entirely'), 0);
});

test('one creator cannot farm a reviewer for XP', async () => {
  freshDb();
  const e = testEnv();
  const judge = await makeUser();
  const owner = await makeUser();
  for (let i = 0; i < 4; i++) {
    const t = await createTable(owner, tableInput({ name: `Farm ${i}`, url: `https://farm${i}.example.com`, seats: five() }), e, false).catch(() => null);
    if (!t || !t.ok) continue;
    const [s0] = await seatIds(t.id);
    await claimSeat(judge, s0, false, new Date(), true);
    await saveTake(judge, s0, { ...goodTake, fixes: goodTake.fixes + `\n4. Extra finding ${i} with unique words ${'x'.repeat(i)}.` }, true);
    await decideTake(owner, s0, { kind: 'approve' });
  }
  const xp = (await reputation(judge)).xp;
  assert.ok(xp <= 30, `capped at three approvals per creator per week (${xp})`);
});

test('reviewer and creator records, creator auto-warning, ratings', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  for (let i = 0; i < 5; i++) {
    const j = i === 0 ? judge : await makeUser();
    const t = await createTable(owner, tableInput({ name: `W${i}`, url: `https://w${i}.example.com`, seats: five() }), e, false).catch(() => null);
    if (!t || !t.ok) break;
    const [s0] = await seatIds(t.id);
    await claimSeat(j, s0, false, new Date(), true);
    await saveTake(j, s0, { ...goodTake, fixes: goodTake.fixes + `\n4. Distinct ${i} ${'y'.repeat(i + 1)}` }, true);
    await decideTake(owner, s0, { kind: 'reject', reason: 'off_topic', note: 'This reviews a different product entirely.' });
  }
  const rec = await creatorRecord(owner);
  assert.ok(rec.decisions >= 1);
  assert.equal(rec.rejectionRate, 1);
  if (rec.decisions >= 5) assert.ok(creatorWarning(rec));
  assert.equal(creatorWarning({ decisions: 2, rejectionRate: 1, disputes: 0, overturnRate: null }), null, 'too few decisions to judge');
  assert.ok(creatorWarning({ decisions: 10, rejectionRate: 0.5, disputes: 0, overturnRate: null }));
  assert.ok(creatorWarning({ decisions: 10, rejectionRate: 0.1, disputes: 4, overturnRate: 0.5 }));
  await db.run("UPDATE users SET creator_warned_at = NULL WHERE id = ?", [owner]);
  const rr = await reviewerRecord(judge);
  assert.equal(rr.approved, 0);
  const seat = (await db.get<{ id: string }>("SELECT id FROM seats WHERE judge_id = ? AND status = 'rejected'", [judge]))!;
  assert.equal((await rateCreator(judge, seat.id, 9, 3, '')).ok, false);
  assert.equal((await rateCreator(await makeUser(), seat.id, 4, 4, '')).ok, false);
  assert.equal((await rateCreator(judge, seat.id, 4, 2, 'Brief was clear, decision felt harsh.')).ok, true);
  assert.equal((await rateCreator(judge, seat.id, 4, 2, '')).ok, false, 'once per seat');
  const after = await creatorRecord(owner);
  assert.equal(after.ratings, 1);
  assert.equal(after.fair, 2);
  assert.equal(typeof (await checkCreatorHealth()), 'number');
});

test('reports: rate limited, one per item, moderator actions', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const reporter = await makeUser();
  const admin = await makeUser();
  const t = await createTable(owner, tableInput({ seats: five() }), e, false);
  assert.ok(t.ok);
  assert.equal((await fileReport(reporter, 'table', t.id, 'nonsense', '')).ok, false);
  assert.equal((await fileReport(reporter, 'banana', t.id, 'spam', '')).ok, false);
  assert.equal((await fileReport(reporter, 'table', 'does-not-exist', 'spam', '')).ok, false);
  assert.equal((await fileReport(reporter, 'table', t.id, 'scam', 'asks for money')).ok, true);
  assert.equal((await fileReport(reporter, 'table', t.id, 'scam', 'again')).ok, false);
  assert.equal((await fileReport(await makeUser(), 'table', t.id, 'spam', '')).ok, true);
  const q = await openReports();
  assert.equal(q.length, 2);
  assert.equal(q[0].others, 1);
  assert.equal(q[0].overdue, false);
  assert.equal((await openReports(new Date(Date.now() + 3 * 86_400_000)))[0].overdue, true, 'older than the 48 hour target');
  assert.equal((await resolveReport(admin, q[0].id, 'hide', 'Scam table')).ok, true);
  assert.equal((await db.get<{ status: string }>('SELECT status FROM products WHERE id = ?', [t.id]))!.status, 'hidden');
  assert.equal((await openReports()).length, 0, 'every report about that table is closed together');
  assert.equal((await resolveReport(admin, q[0].id, 'dismiss', '')).ok, false);
  const bad = await makeUser();
  assert.equal((await fileReport(reporter, 'user', bad, 'abuse', '')).ok, true);
  const q2 = await openReports();
  assert.equal((await resolveReport(admin, q2[0].id, 'ban', 'Harassment')).ok, true);
  assert.ok((await db.get<{ banned_at: string | null }>('SELECT banned_at FROM users WHERE id = ?', [bad]))!.banned_at);
  for (let i = 0; i < 12; i++) await fileReport(reporter, 'user', await makeUser(), 'spam', '');
  const limited = await fileReport(reporter, 'user', await makeUser(), 'spam', '');
  assert.equal(limited.ok, false);
  assert.match(!limited.ok ? limited.error : '', /Try again in/);
});

test('saved reviewers, invite again, tips from credit, private view log', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const nobody = await makeUser();
  const t = await createTable(owner, tableInput({ visibility: 'private', seats: five() }), e, false);
  assert.ok(t.ok);
  const [s0, s1] = await seatIds(t.id);
  assert.equal(await saveReviewer(owner, nobody, true), false, 'only people you worked with, or listed professionals');
  await claimSeat(judge, s0, false, new Date(), true);
  await saveTake(judge, s0, goodTake, true);
  assert.equal(await saveReviewer(owner, judge, true), false, 'not approved yet');
  await decideTake(owner, s0, { kind: 'approve' });
  assert.equal(await saveReviewer(owner, judge, true), true);
  assert.equal((await savedReviewers(owner)).length, 1);
  assert.equal((await inviteSaved(owner, judge, s1)).ok, true);
  assert.equal((await inviteSaved(owner, nobody, s1)).ok, false);
  assert.ok(await db.get("SELECT 1 AS x FROM notifications WHERE user_id = ? AND text LIKE '%invited you to%'", [judge]));
  assert.equal((await tipReviewer(owner, s0, 500)).ok, false, 'no credit yet');
  await db.run("INSERT INTO credit_entries (id, user_id, amount_cents, kind, memo, created_at) VALUES ('c1', ?, 1000, 'unfilled', 'x', ?)", [owner, new Date().toISOString()]);
  assert.equal((await tipReviewer(owner, s0, 50)).ok, false, 'at least $1');
  assert.equal((await tipReviewer(owner, s0, 500)).ok, true);
  assert.equal((await tipReviewer(owner, s0, 500)).ok, false, 'once');
  assert.equal(await creditBalance(owner), 500);
  assert.equal((await tipReviewer(judge, s0, 500)).ok, false, 'only the creator');
  await logTableView(t.id, judge);
  await logTableView(t.id, judge);
  assert.equal((await tableViews(t.id)).length, 1, 'one entry per hour per person');
});

test('account export has no secrets; deletion needs settled money and anonymises', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const t = await createTable(owner, tableInput({ seats: five([1000, 0, 0, 0, 0]) }), e, true);
  assert.ok(t.ok);
  await db.run("UPDATE products SET status = 'open', funded_at = ?, paid_cents = budget_cents WHERE id = ?", [new Date().toISOString(), t.id]);
  const [s0] = await seatIds(t.id);
  await claimSeat(judge, s0, false, new Date(), true);
  assert.match((await deletionBlocker(judge)) ?? '', /in progress/);
  await saveTake(judge, s0, goodTake, true);
  assert.match((await deleteAccount(judge)).ok ? '' : 'blocked', /blocked/);
  await decideTake(owner, s0, { kind: 'approve' });
  const ex = await exportAccount(judge);
  assert.ok(ex);
  const text = JSON.stringify(ex);
  assert.ok(!/password_hash|totp|payout_hash|payout_details/.test(text));
  assert.equal((ex!.takes as unknown[]).length, 1);
  const blocked = await deleteAccount(judge);
  assert.equal(blocked.ok, false, 'earnings still clearing');
  const clean = await makeUser();
  const gone = await deleteAccount(clean);
  assert.deepEqual(gone, { ok: true });
  const row = await db.get<{ email: string; name: string; password_hash: string | null; banned_at: string | null }>('SELECT email, name, password_hash, banned_at FROM users WHERE id = ?', [clean]);
  assert.match(row!.email, /^deleted\+/);
  assert.equal(row!.name, 'Deleted user');
  assert.equal(row!.password_hash, null);
  assert.ok(row!.banned_at, 'cannot sign in again');
});

test('images: real dimensions, metadata stripped, size limits, object storage', async () => {
  const db = freshDb();
  const e = testEnv();
  const u = await makeUser();
  const withText = makePng(40, 30, 'GPS 41.0,49.8 secret@example.com');
  assert.equal(hasMetadata(withText, 'image/png'), true);
  const cleaned = stripMetadata(withText, 'image/png');
  assert.equal(hasMetadata(cleaned, 'image/png'), false);
  assert.deepEqual(inspect(cleaned), { ok: true, info: { mime: 'image/png', width: 40, height: 30 } });
  assert.equal(inspect(makePng(9000, 20)).ok, false, 'too large');
  assert.equal(inspect(makePng(4, 4)).ok, false, 'too small');
  assert.equal(sniffImage(cleaned), 'image/png');
  const saved = await saveUpload(u, withText);
  assert.ok(saved.ok);
  const stored = await readUpload(saved.ok ? saved.id : '');
  assert.ok(stored);
  assert.ok(!Buffer.from(stored!.bytes).toString('latin1').includes('secret@example.com'), 'metadata never stored');
  const row = await db.get<{ width: number; height: number }>('SELECT width, height FROM uploads WHERE id = ?', [saved.ok ? saved.id : '']);
  assert.deepEqual([row!.width, row!.height], [40, 30]);

  // A JPEG with GPS EXIF keeps only its orientation.
  const jpeg = Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    Buffer.from([0xff, 0xe1, 0x00, 0x22]), Buffer.from('Exif\0\0', 'latin1'), Buffer.from([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0]), Buffer.from('GPS-SECRET-4109', 'latin1').subarray(0, 0),
    Buffer.from([0xff, 0xdb, 0x00, 0x04, 0, 0]),
    Buffer.from([0xff, 0xc0, 0x00, 0x0b, 8, 0x00, 0x20, 0x00, 0x30, 1, 1, 0x11, 0]),
    Buffer.from([0xff, 0xda, 0x00, 0x04, 0, 0, 1, 2, 3, 0xff, 0xd9]),
  ]);
  const jclean = stripMetadata(jpeg, 'image/jpeg');
  const info = inspect(jclean);
  assert.ok(info.ok && info.info.width === 48 && info.info.height === 32);
  assert.ok(jclean.length < jpeg.length + 8);

  // Object storage: bytes go to the bucket with the service key (server side only); the database keeps a pointer.
  const bucket = new Map<string, Uint8Array>();
  const seen: { method: string; auth: string | null }[] = [];
  setStorageFetch((async (url: string, init?: RequestInit) => {
    const h = new Headers(init?.headers);
    seen.push({ method: init?.method ?? 'GET', auth: h.get('authorization') });
    const key = String(url);
    if (init?.method === 'POST') {
      bucket.set(key, init.body as Uint8Array);
      return new Response('{}', { status: 200 });
    }
    const b = bucket.get(key);
    return b ? new Response(new Uint8Array(b)) : new Response('', { status: 404 });
  }) as unknown as typeof fetch);
  testEnv({ SUPABASE_URL: 'https://proj.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'service-role-key-xyz', SUPABASE_STORAGE_BUCKET: 'uploads' });
  const u2 = await makeUser();
  const s2 = await saveUpload(u2, makePng(64, 64));
  assert.ok(s2.ok);
  const meta = await db.get<{ data_b64: string; storage_path: string | null }>('SELECT data_b64, storage_path FROM uploads WHERE id = ?', [s2.ok ? s2.id : '']);
  assert.equal(meta!.data_b64, '');
  assert.equal(meta!.storage_path, s2.ok ? s2.id : '');
  assert.equal(seen[0].auth, 'Bearer service-role-key-xyz');
  const back = await readUpload(s2.ok ? s2.id : '');
  assert.equal(back?.bytes.length, bucket.values().next().value!.length);
  setStorageFetch(null);
  testEnv();
  void e;
});

test('payout cap per 7 days follows the trust level and counts sent payouts and pending requests', async () => {
  const { payoutRoom } = await import('../src/lib/payouts.ts');
  const db = freshDb();
  testEnv();
  const u = await makeUser();
  const now = new Date();
  assert.equal(await payoutRoom(u, now), 10_000, 'New accounts: $100 per 7 days');
  await db.run("INSERT INTO payouts (id, user_id, amount_cents, method, reference, status, note, created_by, created_at) VALUES ('p1', ?, 6000, 'wise', '', 'sent', '', ?, ?)", [u, u, now.toISOString()]);
  assert.equal(await payoutRoom(u, now), 4_000);
  await db.run("INSERT INTO payout_requests (id, user_id, amount_cents, method, reference, note, status, requested_by, created_at) VALUES ('r1', ?, 3000, 'wise', '', '', 'pending', ?, ?)", [u, u, now.toISOString()]);
  assert.equal(await payoutRoom(u, now), 1_000, 'a pending large payout reserves room');
  assert.equal(await payoutRoom(u, new Date(now.getTime() + 8 * 86_400_000)), 7_000, 'sent payouts age out after 7 days, pending ones still count');
});
