// R2 / PERF: reusable bench. Five fixed poses -> draw calls, triangles, programs, geometries, textures, ms/frame (median over 2 series), payload KB, JS heap.
// Usage: node --experimental-websocket scripts/v10r2/bench-r2.mjs <url> <label> [--out file.json] [--mobile] [--quality LOW|MEDIUM|HIGH] [--series 2] [--cpu N] [--poses extra.json]
//   <url>        published: https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/?nc=1   dev: http://127.0.0.1:5199/?glb=r2-all&clad=P&env=v10&lp=low&int=v10&cam=fast
//   --mobile     EMULATED 390x844 DPR2 touch viewport on the desktop M1 GPU: never a phone. --cpu N adds an EMULATED CPU slowdown (GPU unchanged).
//   --quality    forces the quality profile (?quality=): LOW / MEDIUM / HIGH (AUTO otherwise; the governor may then change profile by itself: the profile read after each pose is recorded).
// ms/frame = median of render() + readPixels(1px) over --series series of 15 renders (shadow map NOT re-rendered: steady-state cost, shadow already built by the first app frame).
// Real Apple M1 GPU through ANGLE/Metal in headless Chrome (string recorded). Dev server numbers are not production numbers (see "payload").
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
import { loadavg } from 'node:os'; import { execSync } from 'node:child_process';
import { launch, sleep } from '../v9/cdp.mjs';

const args = process.argv.slice(2), [url0, label = 'run'] = args, opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d), flag = n => args.includes(n);
if (!url0) throw new Error('usage: bench-r2.mjs <url> <label> [--out file] [--mobile] [--quality Q]');
const here = dirname(fileURLToPath(import.meta.url)), mobile = flag('--mobile'), quality = opt('--quality', null), SERIES = Number(opt('--series', 2)), cpu = Number(opt('--cpu', 1));
const out0 = resolve(opt('--out', resolve(here, `../../../../docs/v10/r2/perf/bench-${label}.json`)));
let url = url0; const add = kv => { url += (url.includes('?') ? '&' : '?') + kv; };
if (!/[?&]intro=/.test(url)) add('intro=0'); if (quality) add(`quality=${quality}`);
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
const r2 = x => (x == null || Number.isNaN(x) ? null : +x.toFixed(2));

const POSES = [
  { name: 'hero', desc: 'hero (explore) framing as the app solves it', js: 'a.seek("explore"); a.snap?.();' },
  { name: 'facade-close', desc: 'close view of the west facade (fixed camera)', cam: { position: [-125, 16, -120], target: [-86, 18, -60], fov: 40 } },
  { name: 'tabellone', desc: 'scoreboard / sign screen: camera 45 m in front of the SIGN_screen_body bounding box (PLACEHOLDER pose: the model and the position of the scoreboard are being reworked by BT-A; override with --poses)', scoreboard: true },
  { name: 'seat', desc: 'seat preview, west sector (a.seek seats/preview)', js: 'a.seek("seats",{sector:"west",view:"preview"}); a.snap?.();' },
  { name: 'sky-horizon', desc: 'low camera looking at the horizon away from the stadium (sky dome, fog, ground edge)', cam: { position: [-330, 14, -300], target: [-900, 22, -820], fov: 40 } },
];
if (opt('--poses', null)) for (const p of JSON.parse(await readFile(resolve(opt('--poses')), 'utf8'))) { const i = POSES.findIndex(q => q.name === p.name); if (i >= 0) POSES[i] = p; else POSES.push(p); }

const page = await launch({ width: mobile ? 390 : 1440, height: mobile ? 844 : 900, dpr: mobile ? 2 : 1, mobile });
const result = { schema: 'iacovone-bench-r2/1', label, url, date: new Date().toISOString(), mode: mobile ? 'EMULATED mobile 390x844 DPR2 touch on the desktop M1 GPU (not a phone)' : 'desktop 1440x900 DPR1', quality: quality ?? 'AUTO', series: SERIES, cpuThrottleEmulated: cpu, loadStart: loadavg()[0].toFixed(2) };
try {
  await page.send('Network.enable'); await page.send('Network.setCacheDisabled', { cacheDisabled: true }); await page.send('HeapProfiler.enable');
  if (cpu > 1) await page.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await page.send('Page.navigate', { url });
  const t0 = Date.now(); let loadedMs = null;
  while (Date.now() - t0 < 120000) { if (await page.evaluate('window.__iacovone?.state?.().loaded === true')) { loadedMs = Date.now() - t0; break; } await sleep(50); }
  if (loadedMs == null) throw new Error('scene did not load');
  const net = () => {
    const reqs = new Map();
    for (const e of page.events) {
      if (e.method === 'Network.requestWillBeSent') reqs.set(e.params.requestId, { url: e.params.request.url, type: e.params.type });
      else if (e.method === 'Network.responseReceived') { const r = reqs.get(e.params.requestId); if (r) r.type = e.params.type ?? r.type; }
      else if (e.method === 'Network.loadingFinished') { const r = reqs.get(e.params.requestId); if (r) r.bytes = e.params.encodedDataLength; }
    }
    const all = [...reqs.values()].filter(r => r.bytes != null), sum = f => all.filter(f).reduce((t, r) => t + r.bytes, 0), isGlb = r => /\.glb(\?|$)/.test(r.url);
    return { requests: all.length, totalKB: r2(sum(() => true) / 1024), glbKB: r2(sum(isGlb) / 1024), jsKB: r2(sum(r => r.type === 'Script' || /\.m?js(\?|$)/.test(r.url)) / 1024), textureAndOtherKB: r2(sum(r => !isGlb(r) && !(r.type === 'Script' || /\.m?js(\?|$)/.test(r.url))) / 1024) };
  };
  result.payloadAtLoaded = net(); result.loadedMs = loadedMs;
  await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.seek("explore"); window.__iacovone.snap?.(); 0'); await sleep(3000);
  result.payloadSettled = net();
  result.gpu = await page.evaluate(`(() => { const gl = window.__iacovone.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; })()`);
  result.ua = await page.evaluate('navigator.userAgent'); result.href = await page.evaluate('location.href');
  result.viewport = await page.evaluate('({ innerWidth, innerHeight, devicePixelRatio, canvas: [__iacovone.renderer.domElement.width, __iacovone.renderer.domElement.height], pixelRatio: __iacovone.renderer.getPixelRatio() })');
  await page.evaluate(String.raw`window.__b = {
    still() { const a = window.__iacovone, r = a.renderer, gl = r.getContext(), px = new Uint8Array(4), ts = []; for (let i = 0; i < 18; i++) { const t = performance.now(); r.render(a.scene, a.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ts.push(performance.now() - t); } ts.splice(0, 3); return ts; },
    info() { const a = window.__iacovone, i = a.renderer.info; return { drawCalls: i.render.calls, triangles: i.render.triangles, lines: i.render.lines, points: i.render.points, programs: i.programs.length, geometries: i.memory.geometries, textures: i.memory.textures }; },
    scoreboardCam() { const a = window.__iacovone, T = a.THREE; let box = null; a.scene.traverse(o => { if (o.name === 'SIGN_screen_body') { box = new T.Box3().setFromObject(o); } }); if (!box) return null; const c = box.getCenter(new T.Vector3()), d = new T.Vector3(c.x, 0, c.z).normalize(); const p = c.clone().addScaledVector(d, 45).add(new T.Vector3(0, 6, 0)); return { position: p.toArray(), target: c.toArray(), fov: 36, box: [box.min.toArray(), box.max.toArray()] }; },
    place(c) { const a = window.__iacovone; a.director.cancel(); a.controls.minDistance = 0; a.controls.minPolarAngle = 0; a.controls.maxPolarAngle = Math.PI; a.camera.near = 0.2; a.camera.far = 2400; a.camera.position.set(...c.position); a.controls.target.set(...c.target); a.camera.fov = c.fov ?? 40; a.camera.updateProjectionMatrix(); a.controls.update(); a.camera.lookAt(a.controls.target); a.snap?.(); }
  }; 0`);
  const heapNow = async () => { await page.send('HeapProfiler.collectGarbage'); await sleep(300); return page.evaluate('performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null'); };
  result.poses = [];
  for (const P of POSES) {
    await page.evaluate('window.__iacovone.seek("explore"); window.__iacovone.snap?.(); 0'); await sleep(900);
    let note = null;
    if (P.js) await page.evaluate(`(() => { const a = window.__iacovone; ${P.js} })(); 0`);
    else { let c = P.cam; if (P.scoreboard) { c = await page.evaluate('window.__b.scoreboardCam()'); if (!c) { c = { position: [-100, 14, -110], target: [0, 18, -53], fov: 40 }; note = 'SIGN_screen_body not found: fallback fixed camera'; } else note = `SIGN_screen_body box ${JSON.stringify(c.box)}`; } await page.evaluate(`window.__b.place(${JSON.stringify(c)}); 0`); }
    await sleep(1800);
    const series = []; for (let s = 0; s < SERIES; s++) { series.push(await page.evaluate('window.__b.still()')); await sleep(250); }
    const info = await page.evaluate('window.__b.info()'), prof = await page.evaluate('(() => { const d = window.__iacovone.diagnostics(); return { profile: d.profile, dpr: d.dpr }; })()');
    const all = series.flat();
    result.poses.push({ pose: P.name, desc: P.desc, note, ...info, msPerFrameMedian: r2(med(all)), msPerFrameSeriesMedians: series.map(s => r2(med(s))), msP90: r2([...all].sort((x, y) => x - y)[Math.floor(all.length * 0.9)]), profileAfter: prof.profile, dprAfter: prof.dpr, heapMB: await page.evaluate('performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null') });
    const q = result.poses.at(-1); console.log(label, P.name.padEnd(13), q.msPerFrameMedian, 'ms', q.drawCalls, 'calls', q.triangles, 'tri', q.programs, 'prog', q.geometries, 'geo', q.textures, 'tex', q.profileAfter, 'dpr', q.dprAfter);
  }
  result.heapAfterGcMB = await heapNow();
  result.programsFinal = await page.evaluate('window.__b.info().programs');
  result.loadEnd = loadavg()[0].toFixed(2); result.chromeProcesses = Number(execSync("pgrep -f 'remote-debugging-port' | wc -l").toString().trim());
  await mkdir(dirname(out0), { recursive: true }); await writeFile(out0, JSON.stringify(result, null, 1)); console.log('written', out0, 'loaded', loadedMs, 'ms', 'payload KB', result.payloadSettled.totalKB, 'heap', result.heapAfterGcMB);
} finally { await page.close(); }
