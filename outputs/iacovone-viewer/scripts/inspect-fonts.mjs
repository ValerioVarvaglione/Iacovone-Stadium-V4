// Font + logo evidence from a live page with headless Chrome DevTools Protocol.
//   - CSS.getPlatformFontsForNode  → the fonts Chrome ACTUALLY RENDERED for a node ("Rendered Fonts" in DevTools), not the font-family list
//   - computed font-family / weight / style / variant / letter-spacing / text-transform
//   - Network: every font file requested, plus images/svg whose URL looks like a logo/crest/icon, with MIME type and size
//   - <link rel=icon|apple-touch-icon> and the first images/svg inside header/nav (natural size)
// Usage: node --experimental-websocket scripts/inspect-fonts.mjs <url> <out.json> [--w=1440 --h=900 --mobile] [--sel="h1,h2,.brand h2"] [--after="js to run before measuring"]
import { spawn } from 'node:child_process';
import { writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const flag = (name, d) => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? d;
const [url, outFile] = args.filter(a => !a.startsWith('--'));
const width = +flag('w', 1440), height = +flag('h', 900), mobile = args.includes('--mobile');
const selectors = flag('sel', 'h1,h2,h3,.brand,.nav-link,.btn,.s-btn-primary,button,p,body');
const after = flag('after', '');
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9355, sleep = ms => new Promise(r => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'iacovone-fonts-'));
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
let targets;
for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.length) break; } catch { /* wait */ } await sleep(250); }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map(); const reqs = new Map();
ws.addEventListener('message', ({ data }) => {
  const m = JSON.parse(data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  const p = m.params;
  if (m.method === 'Network.responseReceived') reqs.set(p.requestId, { url: p.response.url, status: p.response.status, mime: p.response.mimeType, type: p.type, bytes: 0 });
  if (m.method === 'Network.loadingFinished' && reqs.has(p.requestId)) reqs.get(p.requestId).bytes = p.encodedDataLength;
});
const send = (method, params = {}) => new Promise(resolve => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const evaluate = async expression => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
for (const d of ['Network', 'Page', 'DOM', 'CSS', 'Runtime']) await send(`${d}.enable`);
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
await send('Page.navigate', { url });
await sleep(7000);
if (after) { await evaluate(after); await sleep(2500); }
await evaluate('document.fonts.ready.then(() => true)');

const doc = (await send('DOM.getDocument', { depth: -1 })).result.root;
const nodes = [];
for (const selector of selectors.split(',')) {
  const { result } = await send('DOM.querySelectorAll', { nodeId: doc.nodeId, selector: selector.trim() });
  for (const nodeId of (result?.nodeIds ?? []).slice(0, 3)) nodes.push({ selector: selector.trim(), nodeId });
}
const report = [];
for (const { selector, nodeId } of nodes) {
  const text = (await send('DOM.getOuterHTML', { nodeId })).result?.outerHTML?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 50) ?? '';
  const fonts = (await send('CSS.getPlatformFontsForNode', { nodeId })).result?.fonts ?? [];
  const value = (await send('Runtime.evaluate', { returnByValue: true, expression: `(() => { const el = document.querySelectorAll(${JSON.stringify(selector)})[${nodes.filter(n => n.selector === selector).findIndex(n => n.nodeId === nodeId)}]; if (!el) return null; const c = getComputedStyle(el); return { visible: el.getBoundingClientRect().width > 0, fontFamily: c.fontFamily, fontWeight: c.fontWeight, fontStyle: c.fontStyle, fontVariant: c.fontVariant, fontStretch: c.fontStretch, letterSpacing: c.letterSpacing, textTransform: c.textTransform, fontSize: c.fontSize, lineHeight: c.lineHeight, color: c.color, backgroundColor: c.backgroundColor, borderRadius: c.borderRadius }; })()` })).result?.result?.value;
  if (!value || !value.visible) continue;
  report.push({ selector, text, computed: value, renderedFonts: fonts.map(f => ({ family: f.familyName, postScriptName: f.postScriptName, isCustomFont: f.isCustomFont, glyphs: f.glyphCount })) });
}
const links = await evaluate(`[...document.querySelectorAll('link[rel*=icon],link[rel=manifest],meta[property="og:image"]')].map(e => ({ rel: e.rel || e.getAttribute('property'), href: e.href || e.content, sizes: e.sizes?.value, type: e.type }))`);
const headerImages = await evaluate(`[...document.querySelectorAll('header img, nav img, .navbar img, .logo img, a[href="/"] img, header svg, nav svg, .navbar svg')].slice(0, 10).map(e => { const r = e.getBoundingClientRect(); return { tag: e.tagName.toLowerCase(), src: e.currentSrc || e.src || null, alt: e.alt || e.getAttribute('aria-label') || null, natural: e.naturalWidth ? [e.naturalWidth, e.naturalHeight] : null, rendered: [Math.round(r.width), Math.round(r.height)], cls: e.className?.baseVal ?? e.className }; })`);
const fontRequests = [...reqs.values()].filter(r => r.type === 'Font' || /\.(woff2?|otf|ttf)(\?|$)/i.test(r.url));
const imageRequests = [...reqs.values()].filter(r => /logo|stemma|crest|icon|favicon|badge|scudo/i.test(r.url) && /image|svg/.test(r.mime));
const fontFaces = await evaluate(`[...document.fonts].map(f => ({ family: f.family, weight: f.weight, style: f.style, status: f.status }))`);
const out = { date: new Date().toISOString(), url, viewport: { width, height, mobile }, nodes: report, links, headerImages, fontRequests, imageRequests, fontFaces };
await writeFile(resolve(outFile), JSON.stringify(out, null, 2));
console.log(JSON.stringify({ fontRequests, imageRequests, links, headerImages, fontFaces }, null, 1));
for (const n of report.slice(0, 14)) console.log(n.selector.padEnd(14), JSON.stringify(n.text).padEnd(54), n.computed.fontFamily.slice(0, 40).padEnd(42), n.computed.fontWeight, n.computed.textTransform, n.computed.letterSpacing, '→ rendered:', n.renderedFonts.map(f => `${f.family}${f.isCustomFont ? '(custom)' : '(system)'}`).join(', '));
ws.close(); proc.kill(); await sleep(500); await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
