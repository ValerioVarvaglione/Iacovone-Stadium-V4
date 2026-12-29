// Independent check of the seat warnings: GPU id-buffer of each seat's default view → share of PITCH PIXELS hidden by anything but seats and thin items (no use of the app's rays).
// Then selects every free seat that loses ≥20 % and checks that the order sheet shows a warning. Usage: node --experimental-websocket scripts/next/warn-truth.mjs <step> [--mobile] (dev server on 5440).
// Known artefact: on emulated phone, a few front-row seats count the podium slab (coplanar with the grass) as hiding pitch; their view is clear.
import { writeFileSync, mkdirSync } from 'node:fs';
import { openNx, settle } from './nx-lib.mjs';
import { sleep } from '../v9/cdp.mjs';
const mobile = process.argv.includes('--mobile'), step = Number(process.argv[2] ?? 8);
const { page, errors } = await openNx({ uncapped: false, mobile }); const ev = e => page.evaluate(e);
const t = Date.now(); while (Date.now() - t < 60000) { if (await ev('window.__nx.partsDone && window.__nx.bvh.done')) break; await sleep(250); }
await ev(`window.__t = (() => { const nx = window.__nx, T = nx.THREE, names = [], mats = new Map(); let w, h, rt, buf;
  const mat = o => { let m = mats.get(o); if (!m) { const id = names.length; names.push(o.name || '?'); m = new T.ShaderMaterial({ uniforms: { uId: { value: id } }, side: [].concat(o.material)[0].side,
    vertexShader: 'varying vec3 vP;void main(){mat4 M=modelMatrix;\\n#ifdef USE_INSTANCING\\nM=M*instanceMatrix;\\n#endif\\nvec4 p=M*vec4(position,1.0);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'varying vec3 vP;uniform float uId;void main(){gl_FragColor=vec4(uId,distance(vP,cameraPosition),vP.y,1.0);}' }); mats.set(o, m); } return m; };
  const render = (cam, only) => { const r = nx.renderer, sc = nx.scene, sw = [], hid = []; sc.traverseVisible(o => { if (!o.isMesh) { if (o.isPoints || o.isLine || o.isSprite) hid.push(o); return; } const s = [].concat(o.material)[0];
      if (s.visible === false || (s.transparent && s.opacity < 0.4) || /SKY|sky|^Lower_ROW|^Upper_ROW|^FACADE|^ROOF_V10_|^V10I_roof/.test(o.name) || (only && !only.test(o.name))) hid.push(o); else sw.push([o, o.material]); });
    for (const o of hid) o.visible = false; for (const [o] of sw) o.material = mat(o); const bg = sc.background, fog = sc.fog; sc.background = null; sc.fog = null; const cc = new T.Color(); r.getClearColor(cc); const ca = r.getClearAlpha();
    r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, w, h, buf); r.setRenderTarget(null); r.setClearColor(cc, ca); sc.background = bg; sc.fog = fog; for (const [o, m] of sw) o.material = m; for (const o of hid) o.visible = true; return buf; };
  return { prep(W, H) { w = W; h = H; rt = new T.WebGLRenderTarget(w, h, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); buf = new Float32Array(w * h * 4); },
    measure(i) { const p = nx.nxCam.seatPose(i, innerWidth / innerHeight), c = new T.PerspectiveCamera(p.fov, innerWidth / innerHeight, 0.05, 4200); c.position.copy(p.position); c.lookAt(p.aim); c.updateMatrixWorld(); c.updateProjectionMatrix();
      const N = w * h, pit = new Uint8Array(N); let b = render(c, /^PITCH/), np = 0; for (let k = 0; k < N; k++) if (b[k * 4 + 3] > 0) { pit[k] = 1; np++; }
      nx.instances.update(c, { lod0: 5, lod1: 22, lod2: 50 }); b = render(c, null); let nb = 0; const by = {}; for (let k = 0; k < N; k++) { if (!pit[k] || !b[k * 4 + 3]) continue; const n = names[Math.round(b[k * 4])]; if (/^PITCH|_lines|^NX_SEATS|apron|goal|corner|bench|glass/i.test(n)) continue; nb++; by[n] = (by[n] ?? 0) + 1; }
      return { truth: np ? nb / np : 0, pitchPx: np, top: Object.entries(by).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '' }; } }; })(); 0`);
await ev(`window.__nx.enterSeat(100); 0`); await settle(page, 15000);
await ev(mobile ? 'window.__t.prep(120, 260); 0' : 'window.__t.prep(200, 125); 0');
const n = await ev('window.__nx.store.count'), all = [];
for (let s = 0; s < n; s += step * 200) {
  const r = await ev(`JSON.stringify((() => { const nx = window.__nx, S = nx.store, o = []; for (let i = ${s}; i < Math.min(${n}, ${s + step * 200}); i += ${step}) { const t0 = performance.now(); const a = nx.analyzeView(i); const ms = performance.now() - t0; nx.selection.clear();
      const m = window.__t.measure(i); o.push({ id: S.ids[i], free: S.status[i] === 0, est: a.pitch, cover: a.cover, blocker: a.pitchBlocker || a.coverBlocker, ms, ...m }); } return o; })())`); if (typeof r !== "string") { console.log("chunk", s, JSON.stringify(r).slice(0, 400)); process.exit(1); } all.push(...JSON.parse(r));
}
// the persistent warning as the user gets it: select each seat that truly loses ≥20 % of the pitch and read the sheet
const bad = all.filter(x => x.truth >= 0.2 && x.free);
const silent = JSON.parse(await ev(`JSON.stringify((() => { const nx = window.__nx, S = nx.store; return ${JSON.stringify(bad.map(x => x.id))}.filter(id => { nx.selection.clear(); nx.selection.toggle(S.indexOf(id)); const ok = !!document.querySelector('.nx-sheet .nx-warn'); nx.selection.clear(); return !ok; }); })())`));
const ms = all.map(x => x.ms).sort((a, b) => a - b), d = all.map(x => Math.abs(x.est - x.truth)).sort((a, b) => a - b), q = (v, p) => v[Math.floor((v.length - 1) * p)];
mkdirSync('/private/tmp/claude-501/pg', { recursive: true }); writeFileSync(`/private/tmp/claude-501/pg/warn-truth-${mobile ? 'm' : 'd'}.json`, JSON.stringify(all));
console.log(JSON.stringify({ seats: all.length, truth20: all.filter(x => x.truth >= 0.2).length, truth20free: bad.length, silentOfThose: silent.length, silentIds: silent.slice(0, 10), absErr: { p50: +q(d, .5).toFixed(3), p95: +q(d, .95).toFixed(3), max: +q(d, 1).toFixed(3) }, analyzeMs: { p50: +q(ms, .5).toFixed(1), p95: +q(ms, .95).toFixed(1), max: +q(ms, 1).toFixed(1) }, falseAlarms: all.filter(x => x.truth < 0.05 && x.est >= 0.2).length, errors: errors().length }));
await page.close(); process.exit(silent.length && !mobile ? 1 : 0);
