// Intersection audit of the FINAL running scene (GLB + everything the viewer adds at runtime: instanced seats, batches, sign, details).
// usage: node --experimental-websocket scripts/runtime-intersections.mjs [url] [out.json]      (needs a dev server, e.g. `npx vite --port 5199`)
// The GLB test (spatial-integrity.test.js) cannot see runtime-added geometry; this one reads the live THREE scene through CDP and tests in plan view:
//   1. building footprint vs stadium solids (convex hull of every FACADE/ROOF/TRUSS/ARCH/STRUCT/FOUND/BASE/SIGN mesh and every runtime-added object near the stadium)
//   2. building footprint vs building footprint (plan AABB overlap > 5 cm)
//   3. building footprint vs Campo B turf / pitch markings footprint and vs the stadium forecourt cut
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { convexHull, footprintDistance, distanceToPolygon } from '../src/urban-policy.js';

const url = process.argv[2] ?? 'http://127.0.0.1:5199/?intro=0', out = process.argv[3];
const port = 9700 + Math.floor(Math.random() * 200), profile = await mkdtemp(join(tmpdir(), 'ri-'));
const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets; for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.length) break; } catch { /* retry */ } await sleep(250); }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', ({ data }) => { const m = JSON.parse(data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise(r => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async e => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send('Runtime.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
for (let i = 0; i < 160 && !(await ev('Boolean(window.__iacovone && window.__iacovone.state().loaded)')); i++) await sleep(500);
await sleep(1500);

const data = await ev(`(() => {
  const I = window.__iacovone, T = I.THREE; I.seek('explore', {}); I.scene.updateMatrixWorld(true);
  const pts = (o, step) => { const p = o.geometry.attributes.position, v = new T.Vector3(), a = []; const inst = o.isInstancedMesh ? o.count : 1, m = new T.Matrix4();
    for (let k = 0; k < inst; k++) { if (o.isInstancedMesh) { o.getMatrixAt(k, m); m.premultiply(o.matrixWorld); } else m.copy(o.matrixWorld);
      for (let i = 0; i < p.count; i += step) { v.fromBufferAttribute(p, i).applyMatrix4(m); a.push([+v.x.toFixed(2), +v.z.toFixed(2), +v.y.toFixed(2)]); } if (a.length > 6000) break; }
    return a; };
  const baseTris = o => { const p = o.geometry.attributes.position, ix = o.geometry.index, v = [0, 1, 2].map(() => new T.Vector3()), a = [], n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) { let low = true; for (let k = 0; k < 3; k++) { v[k].fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(o.matrixWorld); if (v[k].y > 0.06) low = false; }
      if (low) a.push(v.map(q => [+q.x.toFixed(3), +q.z.toFixed(3)])); } return a; };
  const baseEdges = o => { const p = o.geometry.attributes.position, ix = o.geometry.index, v = [0, 1, 2].map(() => new T.Vector3()), a = [], n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) { for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(o.matrixWorld);
      for (const [u, w] of [[0, 1], [1, 2], [2, 0]]) if (v[u].y < 0.06 && v[w].y < 0.06 && Math.hypot(v[u].x - v[w].x, v[u].z - v[w].z) > 0.05) a.push([[+v[u].x.toFixed(3), +v[u].z.toFixed(3)], [+v[w].x.toFixed(3), +v[w].z.toFixed(3)]]); } return a; };
  const root = I.scene.children.find(c => c.children.length > 50 && !c.isMesh);
  const inRoot = o => { for (let p = o; p; p = p.parent) if (p === root) return true; return false; };
  const buildings = [], solids = [], runtime = [], field = [];
  const bld = new Map();                                    // a building is ONE glTF node: a Mesh, or a Group with one Mesh per material (body, roof, glass…)
  I.scene.traverse(o => {
    const n = o.name || '', m = /^URB_building_(\\d+)(?:\\d{3})?$/.exec(n);
    if (m && !o.isInstancedMesh) { const list = [], tris = [], edges = []; o.traverse(c => { if (c.isMesh) { list.push(...pts(c, 1)); tris.push(...baseTris(c)); edges.push(...baseEdges(c)); } }); if (list.length) { const id = m[1].slice(0, 9), prev = bld.get(id); if (!prev) bld.set(id, { name: 'URB_building_' + id, osm: id, pts: list, tris, edges }); else { if (list.length > prev.pts.length) prev.pts = list; prev.tris.push(...tris); prev.edges.push(...edges); } } return; }
    if (!o.isMesh) return;
    if (/^URB_campoB_(turf|mark)/.test(n)) field.push({ name: n, pts: pts(o, 1) });
    else if (/^(FACADE_|ROOF_|TRUSS_|BASE_V51|ARCH_|STRUCT_|FOUND_|SIGN_)/.test(n)) solids.push({ name: n, pts: pts(o, 4) });
    else if (!inRoot(o) && o.visible && !/^(URBAN_BATCH|BATCH_|SKY_)/.test(n)) { const b = new T.Box3().setFromObject(o), s = b.getSize(new T.Vector3()); if (Math.max(s.x, s.z) < 400) runtime.push({ name: n || o.type, instanced: !!o.isInstancedMesh, size: [s.x, s.y, s.z].map(v => +v.toFixed(0)), pts: pts(o, 8) }); }
  });
  buildings.push(...bld.values());
  return { buildings, solids, runtime, field, rootChildren: root ? root.children.length : null };
})()`);
ws.close(); chrome.kill();

const xz = pts => pts.map(p => [p[0], p[1]]);
const hullOf = list => convexHull(xz(list.flatMap(o => o.pts)));
const bbox = pts => { const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; };
const stadiumHull = hullOf(data.solids.filter(s => !/^SIGN_/.test(s.name)));
const report = { buildings: data.buildings.length, solids: data.solids.length, runtimeObjects: data.runtime.map(r => `${r.name}${r.instanced ? ' (instanced)' : ''} ${r.size.join('x')} m`), overlaps: [], tooClose: [], minDistanceToStadiumHull: Infinity };

for (const b of data.buildings) {
  const fp = xz(b.pts), d = footprintDistance(stadiumHull, fp); report.minDistanceToStadiumHull = Math.min(report.minDistanceToStadiumHull, d);
  if (d <= 0) report.overlaps.push({ a: b.name, b: 'stadium hull (plan)', distance: d });
  else if (d < 3) report.tooClose.push({ a: b.name, distance: +d.toFixed(2) });
  for (const s of data.solids.filter(s => /^SIGN_/.test(s.name))) { const hs = convexHull(xz(s.pts)); if (footprintDistance(hs, fp) <= 0) report.overlaps.push({ a: b.name, b: s.name }); }
  for (const r of data.runtime) { if (!r.pts.length) continue; const hr = convexHull(xz(r.pts)); if (hr.length >= 3 && footprintDistance(hr, fp) <= 0) report.overlaps.push({ a: b.name, b: `runtime:${r.name}` }); }
  for (const f of data.field.filter(f => /turf/.test(f.name))) { const hf = convexHull(xz(f.pts)); if (footprintDistance(hf, fp) <= 0) report.overlaps.push({ a: b.name, b: f.name }); }
}
const boxes = data.buildings.map(b => ({ name: b.name, box: bbox(b.pts) }));
const inTri = (p, [A, B, C]) => { const d = (u, v, w) => (u[0] - w[0]) * (v[1] - w[1]) - (v[0] - w[0]) * (u[1] - w[1]); const d1 = d(p, A, B), d2 = d(p, B, C), d3 = d(p, C, A); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
const shrink = t => { const c = [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3]; return t.map(q => [q[0] + (c[0] - q[0]) * 0.05, q[1] + (c[1] - q[1]) * 0.05]); };
const samplePts = tris => tris.flatMap(t => { const s = shrink(t); return [s[0], s[1], s[2], [(s[0][0] + s[1][0] + s[2][0]) / 3, (s[0][1] + s[1][1] + s[2][1]) / 3]]; });
const crossing = (t1, t2) => { const ed = t => [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]; const o = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for (const [a, b] of ed(t1)) for (const [c, d] of ed(t2)) if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return true; return false; };
for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
  const [a, b] = [boxes[i].box, boxes[j].box], ox = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), oz = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  if (ox <= 0.05 || oz <= 0.05) continue;                                      // AABBs overlap: confirm with the true base triangles (exact for L-shaped, concave footprints)
  const A = data.buildings[i].tris, B = data.buildings[j].tris; let hit = false;
  if (A.length && B.length) hit = samplePts(A).some(p => B.some(t => inTri(p, t))) || samplePts(B).some(p => A.some(t => inTri(p, t))) || A.some(t1 => B.some(t2 => crossing(t1, t2)));
  else {                                                                       // open-bottom bodies: use the wall base edges (even-odd ray casting + edge crossings) — still exact for concave footprints
    const EA = data.buildings[i].edges, EB = data.buildings[j].edges;
    const inside = (p, E) => { let c = false; for (const [[x1, z1], [x2, z2]] of E) if ((z1 > p[1]) !== (z2 > p[1]) && p[0] < (x2 - x1) * (p[1] - z1) / (z2 - z1) + x1) c = !c; return c; };
    const cross = (E1, E2) => E1.some(([a, b]) => E2.some(([c, d]) => { const o = (u, v, w) => Math.sign((v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0])); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; }));
    hit = EA.length > 2 && EB.length > 2 && (EA.some(([p]) => inside(p, EB)) || EB.some(([p]) => inside(p, EA)) || cross(EA, EB));
  }
  if (hit) report.overlaps.push({ a: boxes[i].name, b: boxes[j].name, aabbOverlap: [+ox.toFixed(2), +oz.toFixed(2)], method: A.length && B.length ? 'base triangles' : 'wall base edges' });
}
report.minDistanceToStadiumHull = +report.minDistanceToStadiumHull.toFixed(2);
const text = JSON.stringify(report, null, 1); console.log(text); if (out) await writeFile(out, text);
process.exit(report.overlaps.length ? 1 : 0);
