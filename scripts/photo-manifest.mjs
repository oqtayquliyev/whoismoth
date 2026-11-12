// Lists the photos in public/people and public/products so the server can tell which exist without a file system
// (Cloudflare Workers have none). Runs before every build; the output is committed so typecheck/tests work too.
import fs from 'node:fs';
const list = (d) => (fs.existsSync(`public/${d}`) ? fs.readdirSync(`public/${d}`).filter((f) => !f.startsWith('.')).map((f) => `/${d}/${f}`) : []);
const files = [...list('people'), ...list('products')].sort();
fs.writeFileSync('src/lib/photo-manifest.json', JSON.stringify(files, null, 0) + '\n');
console.log(`photo-manifest: ${files.length} files`);
