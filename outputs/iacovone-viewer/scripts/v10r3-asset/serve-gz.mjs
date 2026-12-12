// R3 ASSET: tiny static server for cold-load measurements. Serves one or more roots in order (first hit wins), gzip-9 like GitHub Pages (which serves gzip, not brotli: PAYLOAD_PLAN 1.1),
// no-store (every visit is a cold visit), HTTP only on 127.0.0.1. Compressed bodies are cached in memory so CPU time does not pollute the timeline.
import { createServer } from 'node:http'; import { readFile, stat } from 'node:fs/promises'; import { join, extname, normalize } from 'node:path'; import { gzipSync } from 'node:zlib';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon' };
const GZIP = new Set(['.html', '.js', '.css', '.json', '.glb', '.hdr', '.svg']);          // JPEG/PNG/WOFF2 are already compressed: Pages does not gzip them either
export async function serve(roots, { port = 0 } = {}) {
  const cache = new Map(), log = [];
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x'); let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, ''); if (path.endsWith('/')) path += 'index.html';
      let file = null; for (const root of roots) { const candidate = join(root, path); try { if ((await stat(candidate)).isFile()) { file = candidate; break; } } catch { /* next root */ } }
      if (!file) { res.writeHead(404); res.end('not found'); log.push({ path, status: 404 }); return; }
      const ext = extname(file), wantsGzip = GZIP.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
      let entry = cache.get(file + wantsGzip); if (!entry) { const raw = await readFile(file); entry = { body: wantsGzip ? gzipSync(raw, { level: 9 }) : raw, raw: raw.length }; cache.set(file + wantsGzip, entry); }
      const headers = { 'content-type': TYPES[ext] ?? 'application/octet-stream', 'cache-control': 'no-store', 'content-length': entry.body.length };
      if (wantsGzip) headers['content-encoding'] = 'gzip';
      res.writeHead(200, headers); res.end(entry.body); log.push({ path, status: 200, bytes: entry.body.length, raw: entry.raw, gzip: wantsGzip });
    } catch (error) { res.writeHead(500); res.end(String(error)); }
  });
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  return { port: server.address().port, log, close: () => new Promise(resolve => server.close(resolve)) };
}
