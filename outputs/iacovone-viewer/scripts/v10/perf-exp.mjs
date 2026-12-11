// V10 experiment: honest cost of the combined experimental sample versus V9. MEASUREMENT ONLY (no src/ change).
// Usage: node --experimental-websocket scripts/v10/perf-exp.mjs <A|B|C> <series> [--mobile] [--tasks load,poses,flights] [--reps west,north] [--out dir]
//   A = V9 (http://127.0.0.1:5199/)   B = experimental (?glb=exp-all&clad=P&env=v10&lp=low&int=v10&cam=fast)   C = V9 GLB + ?cam=fast only (attribution of the flight change)
// Real Apple M1 GPU through ANGLE/Metal in headless Chrome (the GPU string is recorded). "mobile" = EMULATED 390x844 DPR2 touch viewport on the same desktop GPU: never a phone.
// Dev server (unminified, no compression): load times and bytes are dev-server numbers, not production-build numbers.
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { loadavg } from 'node:os'; import { execSync } from 'node:child_process';
import { launch, sleep } from '../v9/cdp.mjs';

const args = process.argv.slice(2), [variant = 'A', series = '1'] = args, flag = n => args.includes(n), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const here = dirname(fileURLToPath(import.meta.url)), outDir = resolve(opt('--out', resolve(here, '../../../../docs/v10/exp/perf')));
const tasks = opt('--tasks', 'load,poses,flights').split(','), reps = opt('--reps', 'west,north').split(','), mobile = flag('--mobile');
const BASE = opt('--base', 'http://127.0.0.1:5199/');
const QUERY = { A: '', B: 'glb=exp-all&clad=P&env=v10&lp=low&int=v10&cam=fast', C: 'cam=fast' }[variant];
if (QUERY === undefined) throw new Error('variant must be A, B or C');
const url = `${BASE}?${QUERY}${QUERY ? '&' : ''}intro=0`;
const tag = `${variant}-${mobile ? 'mobile' : 'desktop'}-s${series}`;
await mkdir(outDir, { recursive: true });
const POSES = Object.fromEntries(JSON.parse(await readFile(join(here, 'poses-final.json'), 'utf8')).map(p => [p.name, p]));
const SEATS = { 'seat-west': "window.__iacovone.seek('seats', {sector:'west', view:'preview'})", 'seat-north': "window.__iacovone.seek('seats', {sector:'north', view:'preview'})" };
const load1 = () => +loadavg()[0].toFixed(2);
const uptimeLine = () => execSync('uptime').toString().trim();
const loadStart = { uptime: uptimeLine() };
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]; };
const r2 = x => (x == null ? null : +x.toFixed(2));

const page = await launch({ width: mobile ? 390 : 1440, height: mobile ? 844 : 900, dpr: mobile ? 2 : 1, mobile });
const out = { tag, variant, series: Number(series), url, mobile: mobile ? 'EMULATED 390x844 DPR2 touch on desktop M1 GPU (not a phone)' : 'desktop 1440x900 DPR1', date: new Date().toISOString(), loadStart };
try {
  await page.send('Network.enable'); await page.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.send('HeapProfiler.enable');

  /* ───────── (1) cold load ───────── */
  const t0 = Date.now(); await page.send('Page.navigate', { url });
  let loadedMs = null; while (Date.now() - t0 < 120000) { if (await page.evaluate('window.__iacovone?.state?.().loaded === true')) { loadedMs = Date.now() - t0; break; } await sleep(50); }
  if (loadedMs == null) throw new Error('scene did not load');
  const here0 = await page.evaluate('location.href'); if (here0 !== url) throw new Error(`foreign page: ${here0}`);
  const net = () => {
    const reqs = new Map();
    for (const e of page.events) {
      if (e.method === 'Network.requestWillBeSent') reqs.set(e.params.requestId, { url: e.params.request.url, type: e.params.type });
      else if (e.method === 'Network.responseReceived') { const r = reqs.get(e.params.requestId); if (r) { r.type = e.params.type ?? r.type; r.mime = e.params.response.mimeType; } }
      else if (e.method === 'Network.loadingFinished') { const r = reqs.get(e.params.requestId); if (r) r.bytes = e.params.encodedDataLength; }
    }
    const all = [...reqs.values()].filter(r => r.bytes != null), sum = f => all.filter(f).reduce((t, r) => t + r.bytes, 0);
    const isGlb = r => /\.glb(\?|$)/.test(r.url), isTex = r => r.type === 'Image' || /\.(hdr|exr|ktx2?|png|jpe?g|webp|avif|basis)(\?|$)/i.test(r.url);
    return { requests: all.length, totalBytes: sum(() => true), glbBytes: sum(isGlb), separateTextureBytes: sum(r => isTex(r) && !isGlb(r)), jsBytes: sum(r => r.type === 'Script' || /\.m?js(\?|$)/.test(r.url)), otherBytes: sum(r => !isGlb(r) && !isTex(r) && !(r.type === 'Script' || /\.m?js(\?|$)/.test(r.url))),
      glb: all.filter(isGlb).map(r => ({ url: r.url.replace(BASE, '/'), bytes: r.bytes })), textureFiles: all.filter(r => isTex(r) && !isGlb(r)).map(r => ({ url: r.url.replace(BASE, '/'), bytes: r.bytes })) };
  };
  const netAtLoaded = net(); await sleep(3000); const netSettled = net();
  const gpu = await page.evaluate(`(() => { const gl = window.__iacovone.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; })()`);
  await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.go("explore", { instant: true }); window.__iacovone.snap?.(); 0'); await sleep(2500);
  const heapNow = async () => { await page.send('HeapProfiler.collectGarbage'); await sleep(300); return page.evaluate('performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null'); };
  const heapAfterLoadMB = await heapNow();
  out.gpu = gpu; out.load = { loadedMs, netAtLoaded, netSettled, heapAfterLoadMB };
  console.log(tag, 'loaded', loadedMs, 'ms', 'bytes@loaded', netAtLoaded.totalBytes, 'glb', netAtLoaded.glbBytes, 'texfiles', netAtLoaded.separateTextureBytes, 'heap', heapAfterLoadMB, 'load1', load1());

  /* in-page toolkit: still cost, renderer.info, estimated GPU memory */
  await page.evaluate(`window.__perf = {
    still() { const a = window.__iacovone, r = a.renderer, gl = r.getContext(), px = new Uint8Array(4), ts = [];
      for (let i = 0; i < 18; i++) { const t0 = performance.now(); r.render(a.scene, a.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ts.push(performance.now() - t0); }
      ts.splice(0, 3); ts.sort((x, y) => x - y); const i = r.info;
      return { stillMedianMs: +ts[ts.length >> 1].toFixed(2), stillP90Ms: +ts[Math.floor(ts.length * 0.9)].toFixed(2), drawCalls: i.render.calls, triangles: i.render.triangles, points: i.render.points, lines: i.render.lines, programs: i.programs.length, geometries: i.memory.geometries, textures: i.memory.textures,
        heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null }; },
    gpuEstimate() { const a = window.__iacovone, texSeen = new Set(), arrSeen = new Set(); let texBytes = 0, nTex = 0, geoBytes = 0, nArr = 0, unknownTex = 0; const rows = [];
      const bpp = t => (t.type === 1016 ? 8 : t.type === 1015 ? 16 : 4);
      const addTex = t => { if (!t || !t.isTexture || texSeen.has(t.uuid)) return; texSeen.add(t.uuid); const im = t.image; let w = 0, h = 0; const faces = t.isCubeTexture ? 6 : 1;
        if (im) { if (Array.isArray(im)) { w = im[0]?.width ?? 0; h = im[0]?.height ?? 0; } else { w = im.width ?? im.videoWidth ?? 0; h = im.height ?? im.videoHeight ?? 0; } }
        if (!w || !h) { unknownTex++; return; } const mip = (t.generateMipmaps && !t.isRenderTargetTexture) || t.minFilter === 1008 || t.minFilter === 1005 || t.minFilter === 1007 ? 4 / 3 : 1;
        const b = w * h * bpp(t) * faces * mip; texBytes += b; nTex++; rows.push([t.name || t.uuid.slice(0, 6), w, h, Math.round(b)]); };
      const addArr = at => { if (!at) return; const arr = at.isInterleavedBufferAttribute ? at.data?.array : at.array; if (!arr || arrSeen.has(arr)) return; arrSeen.add(arr); geoBytes += arr.byteLength; nArr++; };
      const mats = new Set(); a.scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => mats.add(m));
        const g = o.geometry; if (g) { Object.values(g.attributes).forEach(addArr); addArr(g.index); } if (o.isInstancedMesh) { addArr(o.instanceMatrix); addArr(o.instanceColor); }
        if (o.shadow?.map?.texture) { const m = o.shadow.map; const k = 'sh' + o.uuid; if (!texSeen.has(k)) { texSeen.add(k); texBytes += m.width * m.height * 4; nTex++; rows.push(['shadowmap', m.width, m.height, m.width * m.height * 4]); } } });
      mats.forEach(m => { for (const k in m) { const v = m[k]; if (v && v.isTexture) addTex(v); } if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k]?.value; if (v && v.isTexture) addTex(v); } });
      addTex(a.scene.background); addTex(a.scene.environment);
      rows.sort((x, y) => y[3] - x[3]);
      return { textureCountCounted: nTex, textureBytesMB: +(texBytes / 1048576).toFixed(1), geometryBuffersCounted: nArr, geometryBytesMB: +(geoBytes / 1048576).toFixed(1), texturesWithoutSize: unknownTex, totalEstimateMB: +((texBytes + geoBytes) / 1048576).toFixed(1), top8Textures: rows.slice(0, 8) }; }
  }; 0`);

  /* ───────── (2)+(3)+(4) poses ───────── */
  if (tasks.includes('poses')) {
    const poses = [];
    const names = ['hero-front', 'corner-tele', 'facade-close', 'seat-west', 'seat-north'];
    for (const name of names) {
      await page.evaluate('window.__iacovone.go("explore", { instant: true }); window.__iacovone.snap?.(); 0'); await sleep(900);
      if (SEATS[name]) await page.evaluate(SEATS[name] + '; 0');
      else if (POSES[name].hero) await page.evaluate('window.__iacovone.go("explore", { instant: true }); window.__iacovone.snap?.(); 0');
      else { const v = POSES[name]; await page.evaluate(`(() => { const a = window.__iacovone; a.director.cancel(); a.controls.minDistance = 0; a.controls.minPolarAngle = 0; a.controls.maxPolarAngle = Math.PI; a.camera.near = 0.2; a.camera.position.set(${v.position}); a.controls.target.set(${v.target}); a.camera.fov = ${v.fov ?? 40}; a.camera.updateProjectionMatrix(); a.controls.update(); a.camera.lookAt(a.controls.target); a.snap?.(); })(); 0`); }
      await sleep(1800);
      const r = await page.evaluate('window.__perf.still()'); poses.push({ pose: name, ...r }); console.log(tag, name, r.stillMedianMs, 'ms', r.drawCalls, 'calls', r.triangles, 'tris', 'load1', load1());
    }
    await page.evaluate('window.__iacovone.go("explore", { instant: true }); window.__iacovone.snap?.(); 0'); await sleep(1500);
    out.poses = poses; out.gpuEstimateInPage = await page.evaluate('window.__perf.gpuEstimate()'); out.heapAfterPosesMB = await heapNow();
    out.rendererInfoMemory = await page.evaluate('(() => { const i = window.__iacovone.renderer.info; return { geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs.length, programNames: [...new Set(i.programs.map(p => p.name))].length }; })()');
  }

  /* ───────── (2) flights ───────── */
  if (tasks.includes('flights')) {
    await page.evaluate(`(() => { const A = () => window.__iacovone, sl = ms => new Promise(r => setTimeout(r, ms)); const r = A().renderer;
      if (!r.__rp) { const orig = r.render.bind(r); r.__rp = { ms: [] }; r.render = (...x) => { const t = performance.now(); orig(...x); r.__rp.ms.push(performance.now() - t); }; }
      window.__fl = async (js, maxMs = 9000) => { const a = A(); const rec = { f: [], stop: false }; r.__rp.ms.length = 0; const t0 = performance.now(); let lastMove = t0, prev = a.camera.position.clone(), prevQ = a.camera.quaternion.clone();
        const tick = ts => { const p = a.camera.position, q = a.camera.quaternion, moved = a.director.active || p.distanceTo(prev) > 1e-4 || Math.abs(q.dot(prevQ) - 1) > 1e-9; if (moved) lastMove = ts; prev = p.clone(); prevQ = q.clone(); rec.f.push({ t: ts, act: a.director.active, moved }); if (!rec.stop) requestAnimationFrame(tick); };
        requestAnimationFrame(tick); eval(js); await sl(60);
        while (performance.now() - t0 < maxMs) { const last = rec.f.at(-1); const quiet = performance.now() - lastMove; if (rec.f.length > 3 && last && !last.act && quiet > 260 && performance.now() - t0 > 450) break; await sl(20); }
        rec.stop = true; await sl(40); const end = lastMove, fr = rec.f.filter(x => x.t >= t0 - 2 && x.t <= end + 17), dts = []; fr.forEach((x, i) => { if (i) dts.push(x.t - fr[i - 1].t); });
        return { flightMs: Math.round(end - t0), frames: fr.length, dts, cpuRenderMs: r.__rp.ms.slice(), endState: a.state() }; }; return true; })(); 0`);
    const STEPS = sector => [['Esterno → Settore', `a.go('sector')`], ['Settore → Anello', `a.go('sector',{sector:'${sector}'})`], ['Anello → Area', `a.go('seats',{sector:'${sector}'})`], ['Area → Anteprima dal posto', `a.go('seats',{sector:'${sector}',view:'preview'})`],
      ['Posto → posto adiacente', `a.switchPreviewSeat(a.seats().neighbour(a.seats().byId.get(a.state().seat),1))`], ['Anteprima → Esterno', `a.go('explore')`]];
    const rows = new Map();
    for (const sector of reps) {
      await page.evaluate(`window.__iacovone.go('explore',{instant:true}); 0`); await sleep(700);
      for (const [label, js] of STEPS(sector)) {
        const r = await page.evaluate(`window.__fl(${JSON.stringify('const a = window.__iacovone; ' + js)})`); await sleep(300);
        if (!r || r.error) { console.log('ERR', label, r?.error); continue; }
        const e = rows.get(label) ?? { label, runs: [], dts: [], cpu: [] }; e.runs.push({ sector, flightMs: r.flightMs, frames: r.frames, endView: r.endState.view, endStep: r.endState.step });
        e.dts.push(...r.dts); e.cpu.push(...r.cpuRenderMs); rows.set(label, e);
        console.log(tag, sector, label.padEnd(28), r.flightMs, 'ms', r.frames, 'fr', 'max dt', r2(Math.max(0, ...r.dts)), 'hitch>33', r.dts.filter(d => d > 33.4).length);
      }
    }
    out.flights = [...rows.values()].map(e => ({ label: e.label, n: e.runs.length, runs: e.runs, flightMsMedian: med(e.runs.map(r => r.flightMs)), frames: e.dts.length, frameMeanMs: r2(e.dts.reduce((t, x) => t + x, 0) / Math.max(1, e.dts.length)), frameMedianMs: r2(med(e.dts)), frameP95Ms: r2(pct(e.dts, 0.95)), frameMaxMs: r2(Math.max(0, ...e.dts)),
      hitchOver33ms: e.dts.filter(d => d > 33.4).length, hitchOver50ms: e.dts.filter(d => d > 50).length, cpuRenderMeanMs: r2(e.cpu.reduce((t, x) => t + x, 0) / Math.max(1, e.cpu.length)), cpuRenderP95Ms: r2(pct(e.cpu, 0.95)), cpuRenderMaxMs: r2(Math.max(0, ...e.cpu)) }));
    out.flightsNote = 'frame dt = requestAnimationFrame intervals from the call until the camera stops moving (vsync-capped at ~16.7 ms); cpuRender = JS time inside renderer.render (draw submission), NOT GPU time';
  }
  out.loadEnd = { uptime: uptimeLine(), load1: load1() };
  out.chromeProcessesTotal = Number(execSync("pgrep -f 'remote-debugging-port' | wc -l").toString().trim());
  await writeFile(resolve(outDir, `raw-${tag}.json`), JSON.stringify(out, null, 1)); console.log('written', `raw-${tag}.json`, out.loadEnd.uptime);
} finally { await page.close(); }
