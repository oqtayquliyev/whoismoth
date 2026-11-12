import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, testEnv, makeUser, makePng } from './helpers.ts';
import { saveUpload, readUpload, setStorageFetch } from '../src/lib/uploads.ts';
import { getDb } from '../src/lib/db.ts';

const PNG = makePng(64, 64);

test('a missing storage bucket is created on first upload, then the upload goes through', async () => {
  freshDb();
  const calls: string[] = [];
  let bucket = false;
  setStorageFetch((async (url: string, init?: RequestInit) => {
    const u = String(url);
    calls.push(`${init?.method ?? 'GET'} ${u.replace('https://proj.supabase.co', '')}`);
    if (u.endsWith('/storage/v1/bucket')) {
      bucket = true;
      return new Response('{"name":"uploads"}', { status: 200 });
    }
    if (!bucket) return new Response('{"statusCode":"404","error":"Bucket not found","message":"Bucket not found"}', { status: 400 });
    return new Response('{}', { status: 200 });
  }) as unknown as typeof fetch);
  testEnv({ SUPABASE_URL: 'https://proj.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k', SUPABASE_STORAGE_BUCKET: 'uploads' });
  const u = await makeUser();
  const r = await saveUpload(u, PNG, new Date(), 'avatar');
  assert.ok(r.ok, 'upload succeeded');
  assert.deepEqual(calls.map((c) => c.split(' ')[0] + ' ' + c.split(' ')[1].split('/').slice(0, 4).join('/')), ['POST /storage/v1/object', 'POST /storage/v1/bucket', 'POST /storage/v1/object']);
  const row = await (await getDb()).get<{ storage_path: string | null }>('SELECT storage_path FROM uploads WHERE id = ?', [r.ok ? r.id : '']);
  assert.ok(row?.storage_path, 'stored in the bucket');
  setStorageFetch(null);
  testEnv();
});

test('when storage keeps refusing, the image is kept in the database and still works', async () => {
  freshDb();
  setStorageFetch((async () => new Response('{"error":"Invalid JWT"}', { status: 403 })) as unknown as typeof fetch);
  testEnv({ SUPABASE_URL: 'https://proj2.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'bad', SUPABASE_STORAGE_BUCKET: 'uploads' });
  const u = await makeUser();
  const r = await saveUpload(u, PNG, new Date(), 'avatar');
  assert.ok(r.ok, 'upload still succeeds');
  const row = await (await getDb()).get<{ storage_path: string | null; data_b64: string }>('SELECT storage_path, data_b64 FROM uploads WHERE id = ?', [r.ok ? r.id : '']);
  assert.equal(row?.storage_path, null);
  assert.ok(row?.data_b64.length, 'bytes kept in the database');
  const back = await readUpload(r.ok ? r.id : '');
  assert.ok(back && back.bytes.length > 0, 'and it can be read back');
  setStorageFetch(null);
  testEnv();
});
