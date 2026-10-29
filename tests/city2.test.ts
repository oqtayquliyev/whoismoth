import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, makeUser, testEnv, makeTable } from './helpers.ts';
import { getDb } from '../src/lib/db.ts';
import { checkMessage } from '../src/lib/city/chat-filter.ts';
import { postMessage, listMessages, setLocked, lockedIds } from '../src/lib/city/chat.ts';
import { loadCity, storeDay } from '../src/lib/city/data.ts';
import { cityDay, clampDay, shiftDay, isDay, skyAt, dayLabel, dayRange } from '../src/lib/city/time.ts';
import { claimSeat } from '../src/lib/tables.ts';
import { outfitForRole } from '../src/lib/city/outfits.ts';

test('chat filter blocks links, contacts, off-platform apps, insults, shouting and spam', () => {
  assert.equal(checkMessage('Hello everyone, nice store!').ok, true);
  for (const bad of ['visit www.example.com', 'go to https://x.io', 'mail me at bob@gmail.com', 'call 5551234567', 'pay me on paypal', 'text me on whatsapp', 'you are a b1tch', 'aaaaaaaaaaaa', 'buy buy buy buy buy buy buy', 'hi hi hi hi hi hi']) {
    const r = checkMessage(bad);
    assert.equal(r.ok, false, bad);
  }
  assert.equal(checkMessage('THIS IS ALL SHOUTING TEXT').ok, false);
  assert.equal(checkMessage('x'.repeat(201)).ok, false);
  assert.equal(checkMessage('hey', 'Hey').ok, false);
  assert.equal(checkMessage('I will grab the grape juice').ok, true);
  assert.equal(checkMessage('   ').ok, false);
});

test('city days: shifting, clamping and the sky cycle', () => {
  assert.equal(shiftDay('2026-10-31', 1), '2026-11-01');
  assert.equal(isDay('2026-02-30'), false);
  const now = new Date('2026-10-23T12:00:00Z');
  assert.equal(clampDay('2027-01-01', now), '2026-10-23');
  assert.equal(clampDay('garbage', now), '2026-10-23');
  assert.equal(clampDay('2020-01-01', now), shiftDay('2026-10-23', -90));
  assert.equal(dayLabel('2026-10-23'), 'Fri 23 Oct 2026');
  assert.deepEqual(dayRange('2026-10-23'), { from: '2026-10-23T00:00:00.000Z', to: '2026-10-24T00:00:00.000Z' });
  assert.ok(skyAt(12).daylight > 0.9);
  assert.ok(skyAt(0).night > 0.9);
  assert.ok(skyAt(6.5).daylight > 0 && skyAt(6.5).daylight < 1);
  assert.equal(outfitForRole('designer'), 'designer');
});

test('room chat: members, locks, rate limits and anonymity', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser('Olive Owner');
  const stranger = await makeUser('Sam Stranger');
  const t = await makeTable(owner, e);
  const db = await getDb();
  await db.run("UPDATE products SET status = 'open', funded_at = ?, paid_cents = budget_cents WHERE id = ?", [new Date().toISOString(), t.id]);
  const u = async (id: string) => (await db.get<{ id: string; name: string; handle: string }>('SELECT id, name, handle FROM users WHERE id = ?', [id]))!;
  const o = await u(owner);
  const s = await u(stranger);
  const ch = `room:${t.id}`;
  assert.equal((await postMessage(o, false, ch, 'Welcome to my store')).ok, true);
  assert.equal((await postMessage(s, false, ch, 'Hi there')).ok, true); // public + unlocked
  // lock the door: strangers cannot read or write, the owner still can
  assert.equal((await setLocked(stranger, false, t.id, true)).ok, false);
  assert.equal((await setLocked(owner, false, t.id, true)).ok, true);
  assert.deepEqual(await lockedIds([t.id, 'nope-nope-nope']), [t.id]);
  assert.equal((await postMessage(s, false, ch, 'Anyone home?')).ok, false);
  assert.equal((await listMessages({ kind: 'room', productId: t.id }, stranger, false, null)).ok, false);
  const own = await listMessages({ kind: 'room', productId: t.id }, owner, false, null);
  assert.ok(own.ok && own.messages.length === 2);
  // a seat holder may still come in
  const seat = await db.get<{ id: string }>('SELECT id FROM seats WHERE product_id = ? LIMIT 1', [t.id]);
  const claimed = await claimSeat(stranger, seat!.id, false, new Date(), true);
  if (claimed.ok) assert.equal((await postMessage(s, false, ch, 'I took the seat')).ok, true);
  // unknown channel and bad words
  assert.equal((await postMessage(o, false, 'room:../../x', 'hello there')).ok, false);
  assert.equal((await postMessage(o, false, ch, 'go to www.example.com')).ok, false);
});

test('public chat is limited: bursts, repeated rule breaks and unverified accounts', async () => {
  freshDb();
  testEnv();
  const a = await makeUser('Ann');
  const db = await getDb();
  const ann = (await db.get<{ id: string; name: string; handle: string }>('SELECT id, name, handle FROM users WHERE id = ?', [a]))!;
  const ch = `city:${cityDay()}`;
  const t0 = Math.floor(Date.now() / 3_600_000) * 3_600_000 + 1_000; // aligned, so no rate-limit window boundary falls inside the test
  let blocked = 0;
  for (let i = 0; i < 8; i++) {
    const r = await postMessage(ann, false, ch, `message number ${'abcdefgh'[i]} here`, new Date(t0));
    if (!r.ok) blocked++;
  }
  assert.ok(blocked >= 3, 'burst limit');
  // strikes pause the chat
  const b = await makeUser('Bob');
  const bob = (await db.get<{ id: string; name: string; handle: string }>('SELECT id, name, handle FROM users WHERE id = ?', [b]))!;
  for (let i = 0; i < 5; i++) await postMessage(bob, false, ch, 'see https://spam.example.com', new Date(t0 + i * 20_000));
  const paused = await postMessage(bob, false, ch, 'sorry, normal message now', new Date(t0 + 100_000));
  assert.equal(paused.ok, false);
  // unverified
  const c = await makeUser('Cy');
  await db.run('UPDATE users SET email_verified_at = NULL WHERE id = ?', [c]);
  const cy = (await db.get<{ id: string; name: string; handle: string }>('SELECT id, name, handle FROM users WHERE id = ?', [c]))!;
  assert.equal((await postMessage(cy, false, ch, 'hello world')).ok, false);
});

test('city loads one day at a time and reports locks, logo and membership', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser('Olive Owner');
  const t = await makeTable(owner, e);
  const db = await getDb();
  await db.run("UPDATE products SET status = 'open', funded_at = ?, paid_cents = budget_cents, created_at = ? WHERE id = ?", [new Date().toISOString(), '2026-10-01T10:00:00.000Z', t.id]);
  const old = await loadCity(owner, false, '2026-10-01');
  assert.equal(old.length, 1);
  assert.equal(old[0].mine, true);
  assert.equal(old[0].day, '2026-10-01');
  assert.equal(old[0].locked, false);
  assert.equal((await loadCity(owner, false, '2026-10-02')).length, 0); // other day, no demo stores outside today
  await setLocked(owner, false, t.id, true);
  assert.equal((await loadCity(owner, false, '2026-10-01'))[0].locked, true);
  const slug = (await db.get<{ slug: string }>('SELECT slug FROM products WHERE id = ?', [t.id]))!.slug;
  assert.equal(await storeDay(slug, owner, false), '2026-10-01');
  assert.equal(await storeDay('nope', owner, false), null);
});
