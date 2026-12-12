// R2 / PERF: in-page PROTOTYPE of the proposed night-continuity fix (no src/ edit): the V10 dome never swaps out; the V9 dome stays underneath and the V10 dome fades with
// alpha = w (the same weight the rest of lighting-v10 uses). Sweeps the same views before/after in ONE page and writes the comparison.
// Usage: node --experimental-websocket scripts/v10r2/night-proto.mjs <url> <label> [--out dir]
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../v9/cdp.mjs';
import { TOOLKIT, VIEWS } from './toolkit.mjs';

const args = process.argv.slice(2), [url0, label = 'proto'] = args, opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const here = dirname(fileURLToPath(import.meta.url)), outDir = resolve(opt('--out', resolve(here, '../../../../docs/v10/r2/perf')));
const url = /[?&]intro=/.test(url0) ? url0 : url0 + (url0.includes('?') ? '&' : '?') + 'intro=0';
await mkdir(join(outDir, 'captures'), { recursive: true });
const r2 = x => (x == null || Number.isNaN(x) ? null : +x.toFixed(2)), med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

const CHILD = args.includes('--child');      // variant: V9 dome as CHILD of the V10 dome (the one proposed as a diff); V10 dome stays visible with alpha w
const PROTO = String.raw`(() => {
  const CHILD = ${CHILD};
  const a = window.__iacovone, THREE = a.THREE, scene = a.scene, dome = scene.getObjectByName('SKY_dome');
  a.setTod(1); const v9 = dome.material; a.setTod(0); const v10 = dome.material;           // capture both materials
  if (v9 === v10) return 'dome materials identical: not the V10 lighting build';
  const under = new THREE.Mesh(dome.geometry, v9); under.renderOrder = -11; under.frustumCulled = false; under.name = 'PROTO_dome_v9'; if (CHILD) dome.add(under); else scene.add(under);
  v10.transparent = true; v10.depthWrite = false; v10.uniforms.uOp = { value: 1 };
  v10.fragmentShader = v10.fragmentShader.replace('uniform float uNight;', 'uniform float uNight; uniform float uOp;').replace('gl_FragColor = vec4(c, 1.0);', 'gl_FragColor = vec4(c, uOp);');
  v10.needsUpdate = true;
  const w = t => 1 - THREE.MathUtils.smoothstep(t, 0.05, 0.5);
  scene.onBeforeRender = () => { const t = a.state().tod, k = w(t); dome.material = v10; v10.uniforms.uOp.value = k; dome.visible = CHILD ? true : k > 0.001; if (!CHILD) under.position.copy(dome.position); under.visible = true; };
  return 'ok';
})()`;

const page = await launch({ width: 1440, height: 900, dpr: 1 });
const out = { schema: 'iacovone-night-proto/1', label, url, date: new Date().toISOString(), machine: 'Apple M1 8 GB, Chrome headless, desktop 1440x900 DPR1 (NOT a phone)', views: {} };
try {
  await page.send('Network.enable'); await page.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.send('Page.navigate', { url });
  const t0 = Date.now(); while (Date.now() - t0 < 120000) { if (await page.evaluate('window.__iacovone?.state?.().loaded === true')) break; await sleep(200); }
  await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.seek("explore"); 0'); await sleep(2500);
  out.gpu = await page.evaluate(`(() => { const gl = window.__iacovone.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; })()`);
  await page.evaluate(TOOLKIT);
  const steps = []; for (let t = 0; t <= 1.0001; t += 0.01) steps.push(+t.toFixed(3)); for (let t = 0.46; t <= 0.5401; t += 0.002) steps.push(+t.toFixed(3));
  const sorted = [...new Set(steps)].sort((x, y) => x - y);
  const sweep = async (name, js) => {
    await page.evaluate(js + '; window.__iacovone.setTod(0); 0'); await sleep(1200);
    const rows = await page.evaluate(`(() => { const T = window.__nd, a = window.__iacovone, rows = []; T.resetDiff(); a.setTod(0); T.frame(); T.frame(); T.resetDiff(); for (const t of ${JSON.stringify(sorted)}) { a.setTod(t); const f = T.frame(); rows.push({ t, lum: f.lum, bands: f.bands, mad: f.meanAbsDiff, ms: f.ms }); } a.setTod(0); return rows; })()`);
    const co = rows.filter(r => Math.abs(r.t * 100 - Math.round(r.t * 100)) < 1e-6), st = [];
    for (let i = 1; i < co.length; i++) st.push({ from: co[i - 1].t, to: co[i].t, dLum: co[i].lum - co[i - 1].lum, mad: co[i].mad, bandJump: Math.max(...co[i].bands.map((b, k) => Math.abs(b - co[i - 1].bands[k]))) });
    const fine = rows.filter(r => r.t >= 0.46 && r.t <= 0.54 + 1e-9), fs = []; for (let i = 1; i < fine.length; i++) fs.push({ from: fine[i - 1].t, to: fine[i].t, dLum: fine[i].lum - fine[i - 1].lum, bandJump: Math.max(...fine[i].bands.map((b, k) => Math.abs(b - fine[i - 1].bands[k]))) });
    const worstBand = [...fs].sort((p, q) => q.bandJump - p.bandJump)[0], worstLum = [...fs].sort((p, q) => Math.abs(q.dLum) - Math.abs(p.dLum))[0], medAbs = med(st.map(s => Math.abs(s.dLum)));
    return { fineWorstBandJump: { ...worstBand, bandJump: r2(worstBand.bandJump), dLum: r2(worstBand.dLum) }, fineWorstLumStep: { ...worstLum, dLum: r2(worstLum.dLum), bandJump: r2(worstLum.bandJump) }, coarseMedianAbsDLum: r2(medAbs), coarseWorst: [...st].sort((p, q) => Math.abs(q.dLum) - Math.abs(p.dLum)).slice(0, 2).map(s => ({ ...s, dLum: r2(s.dLum), mad: r2(s.mad), bandJump: r2(s.bandJump) })), msP50: r2(med(rows.map(r => r.ms))) };
  };
  const shotAt = async (file, t) => { await page.evaluate(`window.__iacovone.setTod(${t}); window.__iacovone.renderer.render(window.__iacovone.scene, window.__iacovone.camera); 0`); await sleep(350); await page.shot(file, 82); };
  for (const [name, js] of Object.entries(VIEWS)) out.views[name] = { before: await sweep(name, js) };
  for (const t of [0.48, 0.5]) await page.evaluate('0');
  const pops = async phase => { await page.evaluate(VIEWS.seat + '; 0'); await sleep(900); for (const t of [0.48, 0.49]) await shotAt(join(outDir, 'captures', `pop-${label}${CHILD ? '-child' : ''}-seat-${phase}-tod${String(t).replace('.', '')}.jpg`), t); };
  await pops('before');
  out.protoResult = await page.evaluate(PROTO); console.log('proto', out.protoResult);
  await page.evaluate('window.__iacovone.setTod(0); 0');
  for (const [name, js] of Object.entries(VIEWS)) out.views[name].after = await sweep(name, js);
  await pops('after');
  out.programsAfter = await page.evaluate('window.__iacovone.renderer.info.programs.length');
  for (const [name, v] of Object.entries(out.views)) console.log(name, 'before worst band jump', JSON.stringify(v.before.fineWorstBandJump), '\n   after', JSON.stringify(v.after.fineWorstBandJump), '| worst lum step', v.before.fineWorstLumStep.dLum, '->', v.after.fineWorstLumStep.dLum);
  await writeFile(resolve(outDir, `night-proto-${label}${CHILD ? '-child' : ''}.json`), JSON.stringify(out, null, 1));
} finally { await page.close(); }
