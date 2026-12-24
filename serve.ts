// Dev helper: static file server for the game/ directory. Not part of the game itself.
// Uses only Node standard library; runs with `node serve.ts` on Node 22+ (erasable TS).
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = fileURLToPath(new URL('game', import.meta.url));
const port = Number(process.env.PORT) || 8080;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function safePath(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath));
  const full = resolve(join(rootDir, clean));
  // Path traversal guard: the resolved path must stay inside rootDir.
  if (full !== rootDir && !full.startsWith(rootDir + sep)) return null;
  return full;
}

const server = createServer(async (req, res) => {
  try {
    const reqPath = String(req.url).split('?')[0];
    const urlPath = new URL(reqPath, 'http://localhost').pathname;
    let filePath = safePath(urlPath);
    // Re-check against the raw request path in case the URL parser collapsed '..' segments.
    if (filePath && safePath(reqPath) !== filePath) filePath = null;
    if (!filePath) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('Forbidden');
      return;
    }
    // Directory requests: try index.html
    let target = filePath;
    try {
      const st = await stat(filePath);
      if (st.isDirectory()) target = join(filePath, 'index.html');
    } catch {
      target = filePath;
    }
    try {
      const data = await readFile(target);
      const ext = extname(target).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      res.end(data);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
    }
  } catch {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Internal server error');
  }
});

server.listen(port, () => {
  console.log(`Serving ${rootDir} at http://localhost:${port}`);
});
