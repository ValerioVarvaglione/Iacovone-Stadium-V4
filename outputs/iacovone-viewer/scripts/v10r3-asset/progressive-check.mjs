// R3 ASSET: functional check of the progressive loading in headless Chrome (dev server or a preview build). Prints the asset state, console errors and takes one hero capture when everything is adopted.
// Usage: node --experimental-websocket scripts/v10r3-asset/progressive-check.mjs <url> [out.jpg] [--mobile]
import { launch, sleep } from '../v9/cdp.mjs';
const [url, shot] = process.argv.slice(2).filter(a => !a.startsWith('--')), mobile = process.argv.includes('--mobile');
const page = await launch(mobile ? { width: 390, height: 844, dpr: 2, mobile: true } : { width: 1440, height: 900, dpr: 1 });
const errors = [];
await page.send('Runtime.enable'); await page.send('Log.enable');
await page.send('Page.navigate', { url });
const t0 = Date.now(); let last = null;
for (let i = 0; i < 240; i++) {
  await sleep(500);
  const s = await page.evaluate('JSON.stringify(window.__iacovone ? { loaded: window.__iacovone.state().loaded, intro: window.__iacovone.state().introDone, a: window.__iacovone.assets } : null)');
  last = s && !s.error ? JSON.parse(s) : null;
  if (last?.a?.complete) break;
}
await sleep(2500);
for (const e of page.events) { if (e.method === 'Runtime.exceptionThrown') errors.push(e.params.exceptionDetails.exception?.description?.slice(0, 300)); if (e.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(e.params.type)) errors.push(`${e.params.type}: ${e.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 240)}`); }
const info = await page.evaluate(`JSON.stringify((() => { const a = window.__iacovone; const r = a.renderer; return { meshes: (() => { let n = 0; a.scene.traverse(o => { if (o.isMesh) n++; }); return n; })(), programs: r.info.programs.length, textures: r.info.memory.textures, geometries: r.info.memory.geometries, calls: r.info.render.calls, tris: r.info.render.triangles, urban: window.__urban ? { dropped: window.__urban.dropped, zones: window.__urban.report.zones } : null, pilot: a.pilotLevels(), revealing: a.scene.children.length }; })())`);
if (shot) { await page.evaluate('window.__iacovone.go("explore", { instant: true })'); await sleep(1500); await page.shot(shot); }
console.log(JSON.stringify({ seconds: Math.round((Date.now() - t0) / 1000), assets: last?.a, info: info && !info.error ? JSON.parse(info) : info, errors: [...new Set(errors)].slice(0, 12) }, null, 1));
await page.close(); process.exit(0);
