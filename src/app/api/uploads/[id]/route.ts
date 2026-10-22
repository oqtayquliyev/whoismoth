// Serves a screenshot. Public tables: anyone. Private tables: only people allowed to open the table.
// A screenshot not yet attached to a table is visible to its uploader only.
import { currentUser, isAdmin } from '@/lib/session.ts';
import { readUpload } from '@/lib/uploads.ts';
import { getDb } from '@/lib/db.ts';
import { canViewProduct, type ProductRow } from '@/lib/tables.ts';

export const runtime = 'nodejs';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const up = await readUpload(id);
  if (!up) return new Response('Not found', { status: 404 });
  const user = await currentUser();
  const db = await getDb();
  const product = await db.get<ProductRow>('SELECT * FROM products WHERE image_id = ?', [id]);
  let allowed = false;
  if (product) allowed = product.status !== 'hidden' ? await canViewProduct(product, user, await isAdmin(user)) : Boolean(user && (user.id === product.owner_id || (await isAdmin(user))));
  else allowed = Boolean(user && user.id === up.ownerId);
  if (!allowed) return new Response('Not found', { status: 404 });
  const isPublic = product?.visibility === 'public';
  return new Response(new Uint8Array(up.bytes), {
    headers: {
      'Content-Type': up.mime,
      'Content-Disposition': 'inline',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': isPublic ? 'public, max-age=3600' : 'private, no-store',
    },
  });
}
