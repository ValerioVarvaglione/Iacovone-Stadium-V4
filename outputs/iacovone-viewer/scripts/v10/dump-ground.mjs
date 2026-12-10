// V10 diagnostic: list the ground-like meshes/materials of the loaded scene (name, material, bbox, vertex colours, map sizes) through window.__iacovone.scene.
// Usage: node --experimental-websocket scripts/v10/dump-ground.mjs <url> [out.json]
import { writeFile } from 'node:fs/promises';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const [url, out] = process.argv.slice(2); const page = await launch({ port: 9750, width: 1440, height: 900 });
await page.send('Page.navigate', { url: `${url}${url.includes('?') ? '&' : '?'}intro=0` }); await waitLoaded(page); await sleep(2000);
const r = await page.evaluate(`(() => { const a = window.__iacovone, T = a.THREE, rows = [], box = new T.Box3(); const f = v => +v.toFixed(1);
  a.scene.traverse(o => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; const m = ms[0]; if (!m) return;
    if (!/^(URB_ground|URB_walk|URB_parking|URB_asphalt|URB_sand|URB_field|URB_curb|M_Asphalt|URB_marking|URB_fieldline)/.test(m.name) && !/terrain|ground|plaza|asphalt/i.test(o.name)) return;
    box.setFromObject(o); const g = o.geometry; rows.push({ name: o.name, material: m.name, batched: !!o.isInstancedMesh, verts: g.attributes.position.count, vc: !!g.attributes.color, vertexColors: m.vertexColors, color: m.color.getHexString(), map: m.map ? [m.map.image?.width, m.map.image?.height] : null, repeat: m.map ? m.map.repeat.toArray() : null, rough: m.roughness, metal: m.metalness, bbox: [box.min.x, box.min.z, box.max.x, box.max.z].map(f), y: f(box.max.y) }); });
  const mats = {}; for (const r of rows) (mats[r.material] ??= { count: 0, verts: 0, hex: r.color, map: r.map, vc: r.vc, rough: r.rough, metal: r.metal }), mats[r.material].count++, mats[r.material].verts += r.verts;
  return { rows: rows.slice(0, 80), mats, tone: a.renderer.toneMapping, exposure: a.renderer.toneMappingExposure, envInt: a.scene.environmentIntensity, hasEnv: !!a.scene.environment, fog: a.scene.fog.color.getHexString(), fogDensity: a.scene.fog.density }; })()`);
if (out) await writeFile(out, JSON.stringify(r, null, 1)); console.log(JSON.stringify(r.mats, null, 1)); console.log(JSON.stringify({ tone: r.tone, exposure: r.exposure, envInt: r.envInt, hasEnv: r.hasEnv, fog: r.fog, fogDensity: r.fogDensity }));
console.log(r.rows.filter(x => /terrain|asphalt|ground_|M_Asph/.test(x.name + x.material)).slice(0, 14).map(x => JSON.stringify(x)).join('\n'));
await page.close();
