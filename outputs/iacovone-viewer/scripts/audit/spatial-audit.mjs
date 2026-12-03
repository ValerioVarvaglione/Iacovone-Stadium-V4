// Spatial integrity audit of the GLB (world-space, XZ plan): which urban objects intersect the stadium or its forecourt.
// Usage: node scripts/audit/spatial-audit.mjs [glb] [--json out.json]
import { writeFileSync } from 'node:fs';
import { loadItems } from './footprints.mjs';
import { convexHull, classifyUrban, isUrbanContext, URBAN_CONFIG } from '../../src/urban-policy.js';
const file = process.argv[2]?.endsWith('.glb') ? process.argv[2] : 'public/iacovone-v5-1-web.glb';
const outIndex = process.argv.indexOf('--json');
const items = await loadItems(file);

const kind = n => /^(FACADE_|ROOF_|TRUSS_|BASE_V51|ARCH_|Lower_ROW|Upper_ROW|STRUCT_|SIGN_)/.test(n) ? 'stadium' : /^URB_building/.test(n) ? 'building' : /^URB_roof/.test(n) ? 'building-roof' : /^URB_(tree|hero_tree)/.test(n) ? 'tree' : /^URB_campoB/.test(n) ? 'campoB' : /^ENV_asphalt_forecourt/.test(n) ? 'forecourt' : /^URB_(road|parking|promenade|bench|brand)/.test(n) ? n.split('_').slice(0,2).join('_') : 'other';
for (const it of items) it.kind = kind(it.name);

const bodyPts = items.filter(i => i.kind === 'stadium' && !/^SIGN_/.test(i.name) && !/Lower_ROW|Upper_ROW/.test(i.name)).flatMap(i => i.pts.map(p => [p[0], p[2]]));
const body = convexHull(bodyPts);
const bb = pts => ({ x0: Math.min(...pts.map(p => p[0])), x1: Math.max(...pts.map(p => p[0])), z0: Math.min(...pts.map(p => p[1])), z1: Math.max(...pts.map(p => p[1])) });
const bodyBox = bb(body);
const fc = items.find(i => i.kind === 'forecourt');
const forecourt = fc ? { x0: fc.min[0], x1: fc.max[0], z0: fc.min[2], z1: fc.max[2] } : null;
const rectOf = it => ({ x0: it.min[0], x1: it.max[0], z0: it.min[2], z1: it.max[2] });
const hits = { 'in-stadium-body': [], 'in-forecourt': [] }, zones = { EXCLUDED: {}, A: {}, B: {}, C: {} };
for (const it of items) {
  if (!isUrbanContext(it.name)) continue;
  const fp = it.pts.map(p => [p[0], p[2]]), r = rectOf(it);
  const { zone, distance } = classifyUrban(it.name, fp, body);
  const k = it.kind; zones[zone][k] = (zones[zone][k] || 0) + 1;
  const entry = { name: it.name, kind: k, zone, dist: +distance.toFixed(1), x: +((r.x0 + r.x1) / 2).toFixed(1), z: +((r.z0 + r.z1) / 2).toFixed(1), w: +(r.x1 - r.x0).toFixed(1), d: +(r.z1 - r.z0).toFixed(1), h: +it.max[1].toFixed(1) };
  if (zone === 'EXCLUDED') hits['in-stadium-body'].push(entry);
  if (forecourt && !['URB_road', 'URB_parking', 'URB_terrain'].includes(k) && fp.some(([x, z]) => x > forecourt.x0 && x < forecourt.x1 && z > forecourt.z0 && z < forecourt.z1)) hits['in-forecourt'].push(entry);
}
// duplicates: identical bbox
const sig = new Map(); const dups = [];
for (const it of items.filter(i => i.kind === 'building')) { const key = [...it.min, ...it.max].map(v => v.toFixed(1)).join(','); if (sig.has(key)) dups.push([sig.get(key), it.name]); else sig.set(key, it.name); }
const counts = {}; for (const it of items) counts[it.kind] = (counts[it.kind] || 0) + 1;
const result = { file, config: URBAN_CONFIG, zones, bodyBox: Object.fromEntries(Object.entries(bodyBox).map(([k, v]) => [k, +v.toFixed(1)])), forecourt, counts, hits, duplicates: dups };
console.log(JSON.stringify({ ...result, hits: Object.fromEntries(Object.entries(hits).map(([k, v]) => [k, v.length])) }, null, 1));
for (const [k, v] of Object.entries(hits)) { console.log('\n' + k); for (const e of v.slice(0, 40)) console.log(' ', JSON.stringify(e)); }
if (outIndex > 0) writeFileSync(process.argv[outIndex + 1], JSON.stringify(result, null, 1));
