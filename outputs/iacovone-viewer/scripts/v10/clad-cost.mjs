// Cost of a cladding variant at the hero pose: still-frame cost (render + readPixels barrier, median of 15), draw calls, triangles, shader programs, textures, JS heap.
// Usage: node --experimental-websocket scripts/v10/clad-cost.mjs <baseUrl-with-?clad=X or none> <out.json> [--mobile]
import { writeFile } from 'node:fs/promises'; import { resolve } from 'node:path';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const args = process.argv.slice(2), mobile = args.includes('--mobile'); const [url, outArg] = args;
const page = await launch({ port: 9760, width: mobile ? 390 : 1440, height: mobile ? 844 : 900, dpr: mobile ? 2 : 1, mobile });
await page.send('Page.navigate', { url: `${url}${url.includes('?') ? '&' : '?'}intro=0` }); await waitLoaded(page); await sleep(2500);
await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.go("explore", { instant: true });'); await sleep(1500);
const r = await page.evaluate(`(() => { const a = window.__iacovone, r = a.renderer, gl = r.getContext(), px = new Uint8Array(4), ts = [];
  for (let i = 0; i < 18; i++) { const t0 = performance.now(); r.render(a.scene, a.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ts.push(performance.now() - t0); }
  ts.splice(0, 3); ts.sort((x, y) => x - y); const info = r.info;
  return { stillMedianMs: +ts[ts.length >> 1].toFixed(2), stillP90Ms: +ts[Math.floor(ts.length * 0.9)].toFixed(2), drawCalls: info.render.calls, triangles: info.render.triangles, programs: info.programs.length, geometries: info.memory.geometries, textures: info.memory.textures, heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null }; })()`);
const out = { url, mobile, gpu: 'real Apple M1 via ANGLE/Metal (headless Chrome); mobile = emulated viewport/DPR', ...r };
await writeFile(resolve(outArg), JSON.stringify(out, null, 1)); console.log(JSON.stringify(out));
await page.close();
