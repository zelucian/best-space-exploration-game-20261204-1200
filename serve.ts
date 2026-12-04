// Starlight Survey — a tiny static server for local playtesting only.
// Serves game/ at http://localhost:8080 (and screenshots/ beside it for reference).
// Run: node serve.ts — then open http://localhost:8080 in desktop Chrome.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, 'game');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    if (path === '/') path = '/index.html';
    // /screenshots/... is served from the repository's screenshots/ for a local look
    // at the shots beside the game; everything else comes from game/.
    const base = path.startsWith('/screenshots/') ? here : root;
    const file = await readFile(join(base, path));
    res.writeHead(200, { 'content-type': MIME[extname(path)] ?? 'application/octet-stream' });
    res.end(file);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('not found\n');
  }
});

server.listen(8080, () => {
  console.log('Starlight Survey at http://localhost:8080');
});
