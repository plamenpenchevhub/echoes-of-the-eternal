import { createReadStream, existsSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.json': 'application/json', '.webp': 'image/webp', '.mp3': 'audio/mpeg' };
/** Serves the built client, so one process can host the whole game. */
export const serveClient = (root: string) => (req: IncomingMessage, res: ServerResponse) => {
  if (!existsSync(root)) { res.writeHead(200, { 'content-type': 'text/plain' }).end('Echoes server is running. Build the client with "npm run build", or open the Vite dev server.'); return; }
  let path: string; try { path = decodeURIComponent((req.url ?? '/').split('?')[0]); } catch { res.writeHead(400).end(); return; }
  const file = normalize(join(root, path === '/' ? 'index.html' : path));
  if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end('Not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache', 'x-content-type-options': 'nosniff' }); createReadStream(file).pipe(res);
};
