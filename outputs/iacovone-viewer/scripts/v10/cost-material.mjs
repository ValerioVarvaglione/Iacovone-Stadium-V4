// V10 cost of material/lighting variants: still-frame cost (render + readPixels barrier, median/p90 of 15 after 3 warm-ups) per pose, draw calls, triangles, programs, textures, JS heap.
// Usage: node --experimental-websocket scripts/v10/cost-material.mjs <out.json> <tag>=<query> ... [--poses=hero,d30,d5,seat-west] [--json=poses.json] [--base=http://127.0.0.1:5199/]
// Real Apple M1 GPU through ANGLE/Metal in headless Chrome; 1440x900 DPR 1. NOT a phone: mobile is never claimed.
import { writeFile, readFile } from 'node:fs/promises'; import { resolve, join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const args = process.argv.slice(2), flag = (n, d) => args.find(a => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=') ?? d;
const pos = args.filter(a => !a.startsWith('--')), [outArg, ...variants] = pos; const here = dirname(fileURLToPath(import.meta.url));
const POSES = JSON.parse(await readFile(resolve(flag('json', join(here, 'poses-material-exp.json'))), 'utf8')); const names = flag('poses', 'hero,d30,d5,seat-west').split(','); const base = flag('base', 'http://127.0.0.1:5199/');
const page = await launch({ width: 1440, height: 900 }); const results = [];
for (const variant of variants) {
  const tag = variant.slice(0, variant.indexOf('=')), query = variant.slice(variant.indexOf('=') + 1);
  await page.send('Page.navigate', { url: `${base}?${query}${query ? '&' : ''}intro=0` }); await sleep(1500); await waitLoaded(page); await sleep(2500);
  await page.evaluate('window.__iacovone.skipIntro()');
  const gpu = await page.evaluate(`(() => { const gl = window.__iacovone.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; })()`);
  for (const name of names) {
    const v = POSES[name];
    if (v.cmd) await page.evaluate(v.cmd); else if (v.hero) await page.evaluate('window.__iacovone.go("explore", { instant: true }); window.__iacovone.snap()');
    else await page.evaluate(`(() => { const a = window.__iacovone; a.director.cancel(); a.controls.minDistance = 0; a.controls.minPolarAngle = 0; a.controls.maxPolarAngle = Math.PI; a.camera.near = 0.2; a.camera.position.set(${v.position}); a.controls.target.set(${v.target}); a.camera.fov = ${v.fov ?? 40}; a.camera.updateProjectionMatrix(); a.controls.update(); a.camera.lookAt(a.controls.target); a.snap?.(); })()`);
    await sleep(1500);
    const r = await page.evaluate(`(() => { const a = window.__iacovone, r = a.renderer, gl = r.getContext(), px = new Uint8Array(4), ts = [];
      for (let i = 0; i < 18; i++) { const t0 = performance.now(); r.render(a.scene, a.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ts.push(performance.now() - t0); }
      ts.splice(0, 3); ts.sort((x, y) => x - y); const i = r.info; return { stillMedianMs: +ts[ts.length >> 1].toFixed(2), stillP90Ms: +ts[Math.floor(ts.length * 0.9)].toFixed(2), drawCalls: i.render.calls, triangles: i.render.triangles, programs: i.programs.length, textures: i.memory.textures, heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null }; })()`);
    results.push({ tag, query, pose: name, gpu, ...r }); console.log(tag, name, r.stillMedianMs, 'ms', r.drawCalls, 'calls');
  }
}
await writeFile(resolve(outArg), JSON.stringify({ note: 'real Apple M1 via ANGLE/Metal (headless Chrome), 1440x900 DPR1, desktop only', results }, null, 1)); await page.close();
