// Triangles actually submitted per category for a pose (frustum-visible meshes), reconciled with renderer.info. Output JSON + table.
import { openNx, settle } from './nx-lib.mjs'; import { writeFileSync } from 'node:fs';
const mobile = process.argv.includes('--mobile'); const out = process.argv.find(a => a.endsWith('.json'));
const { page } = await openNx({ uncapped: false, mobile }); const ev = e => page.evaluate(e);
const CATS = [['sedute', /^$/], ['copertura', /ROOF|Roof|ROOF_|roof/], ['reticolari', /truss|TRUSS/], ['gradinate', /ARCH_|STRUCT_|terrace|TERR|FOUND|rake|stand/i], ['campo', /PITCH|pitch|GRASS|turf/i], ['ambiente urbano', /^(URB_|V10U_)|road|asphalt|GROUND|ground|VEG|tree/i], ['facciata', /FACADE|facade|clad|CLAD|skin/i]];
const poses = { hero: `window.__nx.nxCam.goHome({ instant: true })`, settore: `window.__nx.focusSeat(window.__nx.store.indexOf('L-10-0030'), 30)`, vista_posto: `window.__nx.enterSeat(window.__nx.store.indexOf('L-10-0030'))`, vista_posto_alta: `window.__nx.enterSeat(window.__nx.store.indexOf('U-06-0120'))` };
const res = {};
for (const [name, js] of Object.entries(poses)) {
  await ev(js + '; 0'); await settle(page, 20000);
  res[name] = JSON.parse(await ev(`(() => { const nx = window.__nx, T = nx.THREE, cam = nx.camera, scene = nx.scene; cam.updateMatrixWorld(); const fr = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const cats = ${JSON.stringify(CATS.map(c => [c[0], c[1].source]))}; const cat = {}; const other = {}; const bump = (k, t, d) => { cat[k] ??= { tris: 0, meshes: 0, draws: 0 }; cat[k].tris += t; cat[k].meshes++; cat[k].draws += d; };
    const sp = new T.Sphere(); scene.traverseVisible(o => { if (!o.isMesh && !o.isLine && !o.isPoints) return; const g = o.geometry; if (!g) return; if (o.frustumCulled !== false) { if (!g.boundingSphere) g.computeBoundingSphere(); sp.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); if (!fr.intersectsSphere(sp)) return; }
      const idx = g.index ? g.index.count : g.attributes.position.count; let t = idx / 3; if (o.isInstancedMesh) t *= o.count; else if (g.isInstancedBufferGeometry) t *= g.instanceCount; const mats = Array.isArray(o.material) ? o.material.length : 1;
      // seat chunks are instanced geometries/meshes living under the seat group
      let p = o, isSeat = false; while (p) { if (p === nx.instances.group) { isSeat = true; break; } p = p.parent; }
      let k = isSeat ? 'sedute' : null; if (!k) for (const [n, re] of cats.slice(1)) if (new RegExp(re).test(o.name)) { k = n; break; } if (!k) { k = 'altri'; other[o.name] = (other[o.name] ?? 0) + t; } bump(k, Math.round(t), 1); });
    const top = Object.entries(other).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([n, t]) => n + ':' + Math.round(t)); const i = nx.info(); return JSON.stringify({ cat, top, rendererTris: i.tri, draws: i.draw }); })()`));
  console.log(name, JSON.stringify(Object.fromEntries(Object.entries(res[name].cat).map(([k, v]) => [k, v.tris]))), 'renderer', res[name].rendererTris, 'draws', res[name].draws, 'other:', res[name].top.slice(0, 4).join(' '));
}
if (out) writeFileSync(out, JSON.stringify(res, null, 1)); await page.close();
