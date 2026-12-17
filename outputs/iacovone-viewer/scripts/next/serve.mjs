// Static server that mimics GitHub Pages for measurement: gzip for text types (not for .glb/.wasm/images), ETag, Cache-Control max-age=600.
// Usage: node scripts/next/serve.mjs <dir> <port>
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
const [dir = '.', port = 5420] = process.argv.slice(2); const ROOT_FALLBACK = 'index-next.html';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.hdr': 'application/octet-stream', '.webp': 'image/webp', '.ktx2': 'image/ktx2' };
const GZ = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg']);
createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (path.endsWith('/')) path += process.env.DEFAULT_PAGE ?? 'index.html';
    const file = join(dir, normalize(path).replace(/^(\.\.[/\\])+/, '')); const s = await stat(file); let body = await readFile(file); const ext = extname(file).toLowerCase();
    const etag = `"${createHash('md5').update(body).digest('hex').slice(0, 16)}"`;
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, { ETag: etag }); return res.end(); }
    const headers = { 'Content-Type': MIME[ext] ?? 'application/octet-stream', ETag: etag, 'Cache-Control': 'max-age=600', 'Last-Modified': s.mtime.toUTCString() };
    if (GZ.has(ext) && /gzip/.test(req.headers['accept-encoding'] ?? '')) { body = gzipSync(body, { level: 6 }); headers['Content-Encoding'] = 'gzip'; headers.Vary = 'Accept-Encoding'; }
    headers['Content-Length'] = body.length; res.writeHead(200, headers); res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
}).listen(Number(port), process.env.HOST ?? '127.0.0.1', async () => {
  console.log(`serving ${dir} on ${port}`);
  if ((process.env.HOST ?? '') === '0.0.0.0') { const { networkInterfaces } = await import('node:os'); for (const list of Object.values(networkInterfaces())) for (const n of list ?? []) if (n.family === 'IPv4' && !n.internal) console.log(`  iPhone / altro dispositivo sulla stessa rete Wi-Fi: http://${n.address}:${port}/`); }
});
