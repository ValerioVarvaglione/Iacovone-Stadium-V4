// Smoke test of a served build (local /subpath copy or the live GitHub Pages URL): no failed requests, no console errors, the GLB actually loaded, bytes transferred,
// crest source, intro completed, and the ?debug=1 diagnostics (panel text + report JSON) with renderer, backend, profile, fps, frame time, draw calls, triangles, DPR, memory.
// Usage: node --experimental-websocket scripts/v9/pages-smoke.mjs <url> <outJson> [--mobile]
import { writeFile } from 'node:fs/promises'; import { resolve } from 'node:path';
import { launch, sleep } from './cdp.mjs';
const args = process.argv.slice(2), mobile = args.includes('--mobile'); const [url, outArg] = args; const out = resolve(outArg);
const page = await launch({ port: 9690 + (mobile ? 1 : 0), width: mobile ? 390 : 1440, height: mobile ? 844 : 900, dpr: mobile ? 2 : 1, mobile, extraFlags: process.env.MAP_HOST ? [`--host-resolver-rules=MAP ${process.env.MAP_HOST} 127.0.0.1`] : [] });
await page.send('Network.enable'); await page.send('Network.setCacheDisabled', { cacheDisabled: true });
const bad = [], reqs = new Map(), consoleErrors = [];
const pump = setInterval(() => { for (const m of page.events.splice(0)) {
  if (m.method === 'Network.requestWillBeSent') reqs.set(m.params.requestId, { url: m.params.request.url });
  if (m.method === 'Network.responseReceived') { const r = reqs.get(m.params.requestId); if (r) { r.status = m.params.response.status; r.mime = m.params.response.mimeType; } if (m.params.response.status >= 400) bad.push({ url: m.params.response.url, status: m.params.response.status }); }
  if (m.method === 'Network.loadingFinished') { const r = reqs.get(m.params.requestId); if (r) r.bytes = m.params.encodedDataLength; }
  if (m.method === 'Network.loadingFailed') bad.push({ url: reqs.get(m.params.requestId)?.url, error: m.params.errorText });
  if (m.method === 'Runtime.exceptionThrown' || (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')) consoleErrors.push(JSON.stringify(m.params).slice(0, 300)); } }, 20);
await page.send('Page.navigate', { url });
let loaded = false; for (let i = 0; i < 600 && !loaded; i++) { await sleep(100); loaded = await page.evaluate('window.__iacovone && window.__iacovone.state().loaded'); }
for (let i = 0; i < 200; i++) { const s = await page.evaluate('window.__iacovone && JSON.stringify(window.__iacovone.state())'); if (s && !JSON.parse(s).intro && JSON.parse(s).introDone) break; await sleep(100); }
await sleep(2500); clearInterval(pump);
const info = await page.evaluate(`(() => { const a = window.__iacovone, panel = document.getElementById('debug-metrics'), img = document.querySelector('.appbar img, .brand img, header img, .crest img, img.crest'), svg = document.querySelector('.appbar svg.crest, .crest svg, .appbar [data-crest]');
  return { loaded: a.state().loaded, introReport: a.introReport(), panelHidden: document.getElementById('debug-panel').hidden, panelText: panel.textContent, report: a.report(), crestImg: img ? img.currentSrc || img.src : null, crestImgVisible: img ? img.getBoundingClientRect().width > 0 && getComputedStyle(img).display !== 'none' : null,
    glbEntries: performance.getEntriesByType('resource').filter(r => /\\.glb/.test(r.name)).map(r => ({ url: r.name, transfer: r.transferSize, decoded: r.decodedBodySize })), title: document.title, version: document.querySelector('meta[name=generator]')?.content ?? null }; })()`);
const res = [...reqs.values()].filter(r => r.bytes != null); const total = res.reduce((t, r) => t + r.bytes, 0);
const result = { url, date: new Date().toISOString(), emulated: { mobile }, loaded, failedRequests: bad, consoleErrors, requests: res.length, transferredBytes: total, crestRequests: [...reqs.values()].filter(r => /crest|private/i.test(r.url)).map(r => ({ url: r.url, status: r.status })), ...info };
await writeFile(out, JSON.stringify(result, null, 2));
const r = info.report; console.log(JSON.stringify({ loaded, failed: bad.length, consoleErrors: consoleErrors.length, requests: res.length, transferredMB: +(total / 1048576).toFixed(2), glb: info.glbEntries, crestRequests: result.crestRequests, crestImg: info.crestImg, intro: info.introReport, panel: info.panelText,
  reportKeys: { renderer: r.renderer && { backend: r.renderer.backend, active: r.renderer.active, gpu: r.renderer.gpu }, quality: r.quality?.profile, dpr: r.quality?.dpr, frame: r.frame, draw: r.scene?.drawCalls, tri: r.scene?.triangles, memory: r.memory } }, null, 1));
await page.close();
