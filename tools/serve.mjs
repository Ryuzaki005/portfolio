// LOCAL SERVER WITH THE REAL HEADERS: serves dist/ the way Netlify will,
// with the security headers copied from netlify.toml, so a Content Security
// Policy problem shows up in the browser console before any deploy.
//
// Usage: npm run build, then node tools/serve.mjs  (http://localhost:4329)
// tools/check.mjs also starts it for a moment, on a free port, then stops it.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// BLOCK A — Where the built site is, and the port
const ROOT = fileURLToPath(new URL('../dist/', import.meta.url));
const PORT = Number(process.env.PORT ?? 4329);

// BLOCK B — Copy the headers of the "/*" block in netlify.toml.
// "upgrade-insecure-requests" is dropped here only: it would turn every local http request into https.
const toml = await readFile(new URL('../netlify.toml', import.meta.url), 'utf8');
const pageBlock = toml.split('[[headers]]').find((block) => block.includes('for = "/*"')) ?? '';
const headers = Object.fromEntries(
  [...pageBlock.matchAll(/^\s*([A-Za-z-]+)\s*=\s*"(.*)"\s*$/gm)]
    .filter(([, name]) => name !== 'for')
    .map(([, name, value]) => [name, value.replace(/;\s*upgrade-insecure-requests/, '')]),
);

// BLOCK C — The file types the site uses
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
};

// BLOCK D — Answer each request: the file, its folder's index.html, or the 404 page.
// The path is normalised and must stay inside dist/, so "../" cannot escape it.
export function startServer(port = PORT) {
  return createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
    const target = normalize(join(ROOT, path));
    if (!target.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) {
      res.writeHead(400).end('Bad path');
      return;
    }
    const candidates = path.endsWith('/') ? [join(target, 'index.html')] : [target, join(target, 'index.html')];
    for (const file of candidates) {
      try {
        const body = await readFile(file);
        res.writeHead(200, { ...headers, 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
        res.end(body);
        return;
      } catch {
        // try the next candidate
      }
    }
    const notFound = await readFile(join(ROOT, '404.html')).catch(() => Buffer.from('Not found'));
    res.writeHead(404, { ...headers, 'Content-Type': TYPES['.html'] });
    res.end(notFound);
  }).listen(port);
}

// BLOCK E — Run on its own: keep serving until stopped
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  startServer().on('listening', () => console.log(`Serving dist/ with the netlify.toml headers on http://localhost:${PORT}`));
}
