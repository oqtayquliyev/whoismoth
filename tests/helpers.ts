import { useTestDb, getDb } from '../src/lib/db.ts';
import { readEnv, setEnvForTests, type AppEnv } from '../src/lib/env.ts';
import { registerWithEmail, verifyEmail } from '../src/lib/auth.ts';
import { createTable as createTableRaw, type TableInput } from '../src/lib/tables.ts';
import { DEFAULT_TABLE } from '../src/lib/roles.ts';

process.env.APP_SECRET = 'test-secret-test-secret-test-secret-0123';

export function freshDb() {
  return useTestDb();
}

export function testEnv(overrides: Record<string, string> = {}): AppEnv {
  const e = readEnv({
    NODE_ENV: 'test',
    APP_URL: 'http://localhost:3000',
    APP_SECRET: process.env.APP_SECRET,
    ADMIN_EMAILS: 'admin@example.com',
    MIN_HOURLY_CENTS: '0',
    // Admin review has its own tests; older tests use tables and profiles straight away.
    REVIEW_REQUIRED: 'false',
    TAX_INFO_REQUIRED: 'false',
    // Older tests check ledger amounts without the professional fee; the fee has its own tests.
    PRO_FEE_PERCENT: '0',
    GOOGLE_CLIENT_ID: 'gid.apps.googleusercontent.com',
    GOOGLE_CLIENT_SECRET: 'gsecret',
    GUMROAD_PRODUCT_URL: 'https://seller.gumroad.com/l/whoismoth-table',
    GUMROAD_PRODUCT_ID: 'prod_123==',
    GUMROAD_WEBHOOK_SECRET: 'webhook-token-0123456789abcdef',
    GUMROAD_ACCESS_TOKEN: 'access-token',
    ...overrides,
  } as NodeJS.ProcessEnv);
  setEnvForTests(e);
  return e;
}

let n = 0;
export async function makeUser(name = 'Test User'): Promise<string> {
  n++;
  const r = await registerWithEmail({ name, email: `user${n}-${Date.now()}@example.com`, password: 'correct horse battery' });
  if (!r.ok || r.kind !== 'created') throw new Error('register failed');
  await verifyEmail(r.verifyToken);
  return r.userId;
}

export function tableInput(over: Partial<TableInput> = {}, rewards: number[] = [0, 0, 0, 0, 0]): TableInput {
  return {
    name: 'Lamp Notes',
    tagline: 'Notes that glow when they matter',
    url: 'lampnotes.app',
    description: 'A note-taking app that resurfaces notes at the moment they are relevant.',
    category: 'Productivity',
    audience: 'Busy freelancers',
    stage: 'beta',
    question: 'Would you switch from your current notes app?',
    testScope: 'The public web app only. Use a fresh test account.',
    seats: DEFAULT_TABLE.map((role, i) => ({ role, rewardCents: rewards[i] })),
    ...over,
  };
}

/** Every table is paid now. Without explicit rewards the table is also funded in full, so it opens straight away. */
export async function makeTable(ownerId: string, e: AppEnv, rewards?: number[]) {
  const r = await createTable(ownerId, tableInput({}, rewards), e, true);
  if (!r.ok) throw new Error(r.error);
  return r;
}

/** Marks a table's whole budget as paid, as a confirmed Gumroad sale would. */
export async function fundForTests(productId: string, cents?: number) {
  const db = await getDb();
  const p = await db.get<{ budget_cents: number }>('SELECT budget_cents FROM products WHERE id = ?', [productId]);
  await db.run("UPDATE products SET paid_cents = ?, status = CASE WHEN status = 'awaiting_funding' THEN 'open' ELSE status END, funded_at = COALESCE(funded_at, ?) WHERE id = ?", [cents ?? p!.budget_cents, new Date().toISOString(), productId]);
}

export function stubFetch(route: (url: string, init?: RequestInit) => [number, unknown]) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    const [status, body] = route(url, init);
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  return { impl, calls };
}

export const goodTake = {
  headline: 'Clear idea, but onboarding hides the best feature',
  works: 'The landing page explains the core idea in one line and the demo video is short.',
  fixes: '1. The resurfacing feature is only visible after 3 days of use; show a sample on day one.\n2. The sign-up form asks for a phone number with no explanation.\n3. Empty state on the notes list has no call to action.',
  suggestion: 'Replace the empty notes list with three example notes that resurface live.',
  score: '7',
  basis: 'tested',
  evidenceUrl: 'https://loom.com/share/abc123',
  coi: 'on',
  observations: 'I opened Lamp Notes and clicked Sign up first. I expected a short form; it asked for a phone number. Then I created two notes and waited for a resurfacing prompt that never came.',
  aiUse: 'none',
  aiNote: '',
};

import zlib from 'node:zlib';

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(body) >>> 0);
  return Buffer.concat([len, body, crc]);
}

/** A real, decodable PNG of the given size. `text` adds a tEXt chunk (metadata the server must strip). */
export function makePng(w = 32, h = 32, text?: string): Uint8Array {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2; // RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3, 200)]);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  const parts = [Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr)];
  if (text) parts.push(chunk('tEXt', Buffer.from(`Comment\0${text}`, 'latin1')));
  parts.push(chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)));
  return new Uint8Array(Buffer.concat(parts));
}

/**
 * Older tests were written when seats could be free. Every seat is paid now ($25 minimum budget), so a $0 seat in a
 * test becomes a $6 seat, and a table whose seats were all free is funded right away (as a free table used to open).
 */
export const LEGACY_FREE_SEAT_CENTS = 600;
export async function createTable(ownerId: string, input: TableInput, e: AppEnv, _paidAllowed = true, now = new Date()) {
  const seats = Array.isArray(input.seats) ? input.seats : [];
  const wasFree = seats.every((s) => !Number(s.rewardCents ?? 0));
  const r = await createTableRaw(ownerId, { ...input, seats: seats.map((s) => ({ ...s, rewardCents: Number(s.rewardCents ?? 0) || LEGACY_FREE_SEAT_CENTS })) }, e, true, now);
  if (r.ok && wasFree) await fundForTests(r.id);
  return r;
}
