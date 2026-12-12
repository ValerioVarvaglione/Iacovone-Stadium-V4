// R3 / PERF: static server that behaves like GitHub Pages for measurement purposes: gzip for text, Cache-Control: public, max-age=600, correct MIME. Read-only, 127.0.0.1 only.
// Usage: node scripts/v10r3/serve-static.mjs <folder> [port=5290]   (stop it with the pid you started)
import { createServer } from 'node:http'; import { readFile, stat } from 'node:fs/promises'; import { join, resolve, extname, normalize } from 'node:path'; import { gzipSync } from 'node:zlib';
const root = resolve(process.argv[2] ?? '.'), port = Number(process.argv[3] ?? 5290);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const GZ = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg']); const cache = new Map();
createServer(async (req, res) => {
  try {
    let p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)); if (p.endsWith('/')) p += 'index.html';
    const file = join(root, p); if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
    const st = await stat(file); const ext = extname(file); const headers = { 'Content-Type': MIME[ext] ?? 'application/octet-stream', 'Cache-Control': 'public, max-age=600', 'Last-Modified': st.mtime.toUTCString(), 'ETag': `W/"${st.size}-${st.mtimeMs}"` };
    if (req.headers['if-none-match'] === headers.ETag) { res.writeHead(304, headers).end(); return; }
    let body = await readFile(file);
    if (GZ.has(ext) && /gzip/.test(req.headers['accept-encoding'] ?? '')) { let z = cache.get(file); if (!z) cache.set(file, z = gzipSync(body, { level: 6 })); body = z; headers['Content-Encoding'] = 'gzip'; }
    headers['Content-Length'] = body.length; res.writeHead(200, headers).end(body);
  } catch { res.writeHead(404).end('not found'); }
}).listen(port, '127.0.0.1', () => console.log(`serving ${root} on http://127.0.0.1:${port}/`));
