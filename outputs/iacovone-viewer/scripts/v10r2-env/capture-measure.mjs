// R2 environment: capture poses (1440x900 canvas, UI hidden) + cost per pose with the vegetation group ON and OFF on the SAME page (group.visible), + synchronous frame time (render + gl.finish, median of N).
// Usage: node --experimental-websocket scripts/v10r2-env/capture-measure.mjs <url> <outDir> <prefix> <poses.json> <expect V10U|none> [--shots] [--mobile]
// Real Apple M1 GPU through ANGLE/Metal in headless Chrome (string recorded). --mobile = EMULATED 390x844 DPR2 viewport on the desktop GPU, never a phone.
import { mkdir, readFile, writeFile } from 'node:fs/promises'; import { resolve, join } from 'node:path';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const [url, outArg, tag, posesFile, expect, ...rest] = process.argv.slice(2), out = resolve(outArg), mobile = rest.includes('--mobile'); await mkdir(out, { recursive: true });
const VIEWS = JSON.parse(await readFile(posesFile, 'utf8'));
const page = await launch(mobile ? { width: 390, height: 844, dpr: 2, mobile: true } : { width: 1440, height: 900 });
await page.send('Page.navigate', { url: url + (url.includes('?') ? '&' : '?') + 'intro=0' });
await waitLoaded(page); await sleep(2500); await page.evaluate('window.__iacovone.skipIntro()');
const probe = await page.evaluate(`(()=>{let n=0,veg=0;window.__iacovone.scene.traverse(o=>{if(o.isMesh){if(o.name.startsWith('V10U_'))n++;if(o.name.startsWith('V10veg_'))veg++;}});const gl=window.__iacovone.renderer.getContext();const e=gl.getExtension('WEBGL_debug_renderer_info');return {href:location.href,v10u:n,vegMeshes:veg,gpu:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'?'}})()`);
console.log('probe', JSON.stringify(probe));
if ((expect === 'V10U') !== (probe.v10u > 0)) { console.error('WRONG PAGE CONTENT'); await page.close(); process.exit(2); }
const timing = `(()=>{const a=window.__iacovone,r=a.renderer,gl=r.getContext(),px=new Uint8Array(4);const ts=[];for(let k=0;k<60;k++){const t=performance.now();r.render(a.scene,a.camera);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);ts.push(performance.now()-t)}ts.sort((x,y)=>x-y);return ts[ts.length>>1]})()`;
const counts = `(()=>{const a=window.__iacovone,r=a.renderer;r.info.autoReset=false;r.info.reset();r.render(a.scene,a.camera);const i=r.info.render;const res={calls:i.calls,triangles:i.triangles};r.info.autoReset=true;return res})()`;
const setVeg = on => page.evaluate(`if(window.__vegV10)window.__vegV10.group.visible=${on}`);
const med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
async function measureBoth() {                         // 5 alternating rounds (ON, OFF, ON, OFF ...) of 60 synchronous frames (render + 1-pixel readback), median of the medians
  await setVeg(true); const on = await page.evaluate(counts); await setVeg(false); const off = await page.evaluate(counts); const tOn = [], tOff = [];
  for (let k = 0; k < 5; k++) { await setVeg(true); tOn.push(await page.evaluate(timing)); await setVeg(false); tOff.push(await page.evaluate(timing)); }
  await setVeg(true); on.ms_median = +med(tOn).toFixed(2); off.ms_median = +med(tOff).toFixed(2); return { on, off };
}
const results = {};
const healthy = () => page.evaluate("!!(window.__iacovone && window.__iacovone.state && window.__iacovone.state().loaded && document.querySelector('.intro-overlay,#intro')===null || true) && !!window.__iacovone?.state?.().loaded && (location.search.includes('veg=off') || location.search.includes('nc=1') || !!window.__vegV10)");
async function ensure() { for (let k = 0; k < 4; k++) { if (await healthy()) return; console.log('page reloaded (HMR of another agent?), waiting'); try { await waitLoaded(page); await sleep(2500); await page.evaluate('window.__iacovone.skipIntro()'); } catch { /* retry */ } } }
for (const v of VIEWS) {
  await ensure(); await page.evaluate(v.cmd); await sleep(1100); await page.evaluate('window.__iacovone.requestRender?.()'); await sleep(600);
  if (rest.includes('--shots')) await page.shot(join(out, `${tag}-${v.name}.jpg`));
  const veg = await page.evaluate("window.__vegV10 ? window.__vegV10.report().visible : null");
  const { on, off } = await measureBoth();
  if (!(await healthy())) { console.log('reload during', v.name, '- redo'); VIEWS.push(v); continue; }
  results[v.name] = { vegOn: on, vegOff: off, delta: { calls: on.calls - off.calls, triangles: on.triangles - off.triangles, ms: +(on.ms_median - off.ms_median).toFixed(2) }, instancesVisible: veg };
  console.log(v.name, JSON.stringify(results[v.name]));
}
await writeFile(join(out, `${tag}-metrics.json`), JSON.stringify({ probe, url, mobile: mobile ? 'EMULATED 390x844 DPR2' : 'desktop 1440x900 DPR1', results }, null, 1));
await page.close();
