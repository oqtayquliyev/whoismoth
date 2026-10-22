// Screenshot uploads for a table. Images only, 5 MB at most, checked by file signature
// (never by file name), rate limited per person, and unattached files are purged after a day.
import { getDb, nowIso } from './db.ts';
import { randomId } from './crypto.ts';
import { hitRateLimit } from './ratelimit.ts';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_UPLOADS_PER_DAY = 15;
export const MAX_UNATTACHED = 5;

export type ImageMime = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';

/** Identify an image from its first bytes. Anything else (SVG, HTML, scripts, executables) is refused. */
export function sniffImage(b: Uint8Array): ImageMime | null {
  if (b.length < 12) return null;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'image/gif';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  return null;
}

export async function saveUpload(ownerId: string, bytes: Uint8Array, now = new Date()): Promise<{ ok: true; id: string } | { ok: false; error: string; status: number }> {
  if (!bytes.length) return { ok: false, error: 'That file is empty.', status: 400 };
  if (bytes.length > MAX_UPLOAD_BYTES) return { ok: false, error: 'Screenshots can be 5 MB at most.', status: 413 };
  const mime = sniffImage(bytes);
  if (!mime) return { ok: false, error: 'Upload a PNG, JPG, WebP or GIF image.', status: 415 };
  if (!(await hitRateLimit(`upload:${ownerId}`, MAX_UPLOADS_PER_DAY, 86_400, now.getTime())).allowed) {
    return { ok: false, error: 'You have uploaded a lot today. Try again tomorrow.', status: 429 };
  }
  const db = await getDb();
  const pending = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM uploads WHERE owner_id = ? AND attached = 0', [ownerId]);
  if (Number(pending?.n ?? 0) >= MAX_UNATTACHED) return { ok: false, error: 'Finish or publish your earlier table first: you have screenshots waiting.', status: 429 };
  const id = randomId(18);
  await db.run('INSERT INTO uploads (id, owner_id, mime, size_bytes, data_b64, attached, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)', [
    id,
    ownerId,
    mime,
    bytes.length,
    Buffer.from(bytes).toString('base64'),
    nowIso(now),
  ]);
  return { ok: true, id };
}

export async function readUpload(id: string): Promise<{ mime: ImageMime; bytes: Buffer; ownerId: string } | null> {
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{10,40}$/.test(id)) return null;
  const db = await getDb();
  const r = await db.get<{ mime: ImageMime; data_b64: string; owner_id: string }>('SELECT mime, data_b64, owner_id FROM uploads WHERE id = ?', [id]);
  return r ? { mime: r.mime, bytes: Buffer.from(r.data_b64, 'base64'), ownerId: r.owner_id } : null;
}

export async function purgeStaleUploads(now = new Date()): Promise<number> {
  const db = await getDb();
  return db.run('DELETE FROM uploads WHERE attached = 0 AND created_at < ?', [nowIso(new Date(now.getTime() - 86_400_000))]);
}
