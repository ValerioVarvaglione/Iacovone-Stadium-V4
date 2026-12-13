// Where does an R3 frame go? Marginal GPU+CPU cost (sync) of every top-level scene object, plus shadow/DPR toggles, at hero / sector / seat views.
// Usage: node --experimental-websocket scripts/next/cost-map.mjs <baseUrl> <out.json> [--mobile]   (all waiting is done on the Node side: in-page timers are throttled in headless)
import { writeFile } from 'node:fs/promises'; import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const [base, out] = process.argv.slice(2), mobile = process.argv.includes('--mobile'); const [w, h, dpr] = mobile ? [414, 896, 2] : [1440, 900, 1];
const page = await launch({ width: w, height: h, dpr, mobile, extraFlags: ['--disable-frame-rate-limit', '--disable-gpu-vsync'] });
await page.send('Page.navigate', { url: `${base}?intro=0&debug=1` }); await waitLoaded(page); await sleep(2500);
await page.evaluate(`(() => { const a = window.__iacovone, r = a.renderer, gl = r.getContext(), px = new Uint8Array(4); a.skipIntro();
  window.__cost = (k = 16) => { for (let i = 0; i < 3; i++) r.render(a.scene, a.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t = []; for (let rep = 0; rep < 5; rep++) { const t0 = performance.now(); for (let i = 0; i < k; i++) r.render(a.scene, a.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push((performance.now() - t0) / k); } t.sort((x, y) => x - y); return +t[2].toFixed(2); };
  window.__tri = o => { let n = 0; o.traverse(c => { if (c.visible && c.geometry) { const g = c.geometry; n += ((g.index ? g.index.count : g.attributes.position.count) / 3) * (c.isInstancedMesh ? c.count : 1); } }); return Math.round(n); }; 0; })()`);
const views = { hero: ['explore', '{}'], sector: ['seats', '{ sector: "west", view: "map" }'], seat: ['seats', '{ sector: "west", view: "preview" }'] }; const result = {};
for (const [name, [step, opts]] of Object.entries(views)) {
  await page.evaluate(`(() => { const a = window.__iacovone; a.go(${JSON.stringify(step)}, Object.assign(${opts}, { instant: true })); a.snap?.(); return 0; })()`); await sleep(1800);
  const info = await page.evaluate('(() => { const a = window.__iacovone; a.renderer.render(a.scene, a.camera); return { draw: a.renderer.info.render.calls, tri: a.renderer.info.render.triangles, n: a.scene.children.length, names: a.scene.children.map(c => c.name || c.type) }; })()');
  const baseMs = await page.evaluate('window.__cost()'); const rows = [];
  for (let k = 0; k < info.n; k++) rows.push(await page.evaluate(`(() => { const a = window.__iacovone, c = a.scene.children[${k}]; if (!c.visible) return null; const tris = window.__tri(c); c.visible = false; const m = window.__cost(8); c.visible = true; return { name: c.name || c.type, type: c.type, children: c.children.length, tris, ms: m }; })()`));
  const noShadow = await page.evaluate('(() => { const r = window.__iacovone.renderer, s = r.shadowMap.enabled; r.shadowMap.enabled = false; const m = window.__cost(8); r.shadowMap.enabled = s; return m; })()');
  const half = await page.evaluate('(() => { const a = window.__iacovone, r = a.renderer, pr = r.getPixelRatio(), s = r.getSize(new a.THREE.Vector2()); r.setPixelRatio(pr / 2); r.setSize(s.x, s.y, false); const m = window.__cost(8); r.setPixelRatio(pr); r.setSize(s.x, s.y, false); return { m, pr }; })()');
  const top = rows.filter(Boolean).map(r => ({ ...r, deltaMs: +(baseMs - r.ms).toFixed(2) })).sort((x, y) => y.deltaMs - x.deltaMs);
  result[name] = { baseMs, draw: info.draw, tri: info.tri, noShadowMs: noShadow, halfPixelRatioMs: half.m, pixelRatio: half.pr, objects: info.n, top: top.slice(0, 14) };
  console.log(name, 'base', baseMs, 'ms | no shadow', noShadow, '| half DPR', half.m, '| draw', info.draw, 'tri', info.tri); for (const r of top.slice(0, 8)) console.log('   ', String(r.deltaMs).padStart(6), 'ms', String(r.tris).padStart(8), 'tri', r.name, `(${r.children})`);
}
await writeFile(out, JSON.stringify({ emulated: { w, h, dpr, mobile }, ...result }, null, 2)); await page.close();
