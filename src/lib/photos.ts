// Server-only: does public/people have a photo for this person? Keeps the page
// from requesting files that do not exist.
import fs from 'node:fs';
import path from 'node:path';
import { photoFor } from '../components/Portrait.tsx';

export function hasPhoto(name: string): boolean {
  return fs.existsSync(path.join(process.cwd(), 'public', photoFor(name)));
}

/** Optional real screenshot for a landing-page product: public/products/<id>.jpg */
export function productPhoto(id: string): string | undefined {
  const rel = `/products/${id}.jpg`;
  return fs.existsSync(path.join(process.cwd(), 'public', rel)) ? rel : undefined;
}
