// R2 / PERF: GPU-inclusive cost (render + readPixels 1 px, median of 15, x3 alternating) of the proposed dome fade (V9 dome underneath + V10 dome with alpha w) versus the current dome swap.
// Toggled IN-PAGE (no src/ edit). Usage: node --experimental-websocket scripts/v10r2/night-proto-cost.mjs <url> <label>
import { writeFile } from 'node:fs/promises'; import { resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../v9/cdp.mjs'; import { VIEWS } from './toolkit.mjs';
const [url0, label = 'cost'] = process.argv.slice(2), here = dirname(fileURLToPath(import.meta.url)), outDir = resolve(here, '../../../../docs/v10/r2/perf');
const url = url0 + (url0.includes('?') ? '&' : '?') + 'intro=0';
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
const page = await launch({ width: 1440, height: 900, dpr: 1 });
try {
  await page.send('Page.navigate', { url }); const t0 = Date.now(); while (Date.now() - t0 < 120000) { if (await page.evaluate('window.__iacovone?.state?.().loaded === true')) break; await sleep(200); }
  await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.seek("explore"); 0'); await sleep(2500);
  await page.evaluate(String.raw`(() => { const a = window.__iacovone, THREE = a.THREE, scene = a.scene, dome = scene.getObjectByName('SKY_dome');
    a.setTod(1); const v9 = dome.material; a.setTod(0); const v10 = dome.material; const under = new THREE.Mesh(dome.geometry, v9); under.renderOrder = -11; under.frustumCulled = false; scene.add(under);
    v10.uniforms.uOp = { value: 1 }; v10.fragmentShader = v10.fragmentShader.replace('uniform float uNight;', 'uniform float uNight; uniform float uOp;').replace('gl_FragColor = vec4(c, 1.0);', 'gl_FragColor = vec4(c, uOp);'); v10.needsUpdate = true;
    window.__on = false; const w = t => 1 - THREE.MathUtils.smoothstep(t, 0.05, 0.5);
    scene.onBeforeRender = () => { const t = a.state().tod, k = w(t); under.position.copy(dome.position); if (window.__on) { const fading = k < 0.999; v10.transparent = fading; dome.material = v10; v10.uniforms.uOp.value = fading ? k : 1; dome.visible = k > 0.002; under.visible = k < 0.999; } else { v10.transparent = false; v10.uniforms.uOp.value = 1; dome.material = k > 0.002 ? v10 : v9; dome.visible = true; under.visible = false; } };
    window.__still = () => { const r = a.renderer, gl = r.getContext(), px = new Uint8Array(4), ts = []; for (let i = 0; i < 18; i++) { const t = performance.now(); r.render(a.scene, a.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ts.push(performance.now() - t); } return ts.slice(3); }; })(); 0`);
  const res = {};
  for (const [name, js] of Object.entries(VIEWS)) for (const tod of [0, 0.3, 1]) {
    await page.evaluate(js + `; window.__iacovone.setTod(${tod}); 0`); await sleep(1200);
    const rows = { current: [], proposed: [] };
    for (let k = 0; k < 6; k++) { const on = k % 2 === 1; await page.evaluate(`window.__on = ${on}; window.__iacovone.setTod(${tod}); 0`); await page.evaluate('window.__still()'); rows[on ? 'proposed' : 'current'].push(med(await page.evaluate('window.__still()'))); }
    res[`${name}@tod${tod}`] = { currentMs: +med(rows.current).toFixed(2), proposedMs: +med(rows.proposed).toFixed(2), current: rows.current.map(x => +x.toFixed(1)), proposed: rows.proposed.map(x => +x.toFixed(1)) };
    console.log(name, tod, JSON.stringify(res[`${name}@tod${tod}`]));
  }
  await writeFile(resolve(outDir, `night-proto-cost-${label}.json`), JSON.stringify({ schema: 'iacovone-night-proto-cost/1', url, date: new Date().toISOString(), machine: 'Apple M1, headless Chrome, desktop 1440x900 DPR1 (not a phone)', res }, null, 1));
} finally { await page.close(); }
