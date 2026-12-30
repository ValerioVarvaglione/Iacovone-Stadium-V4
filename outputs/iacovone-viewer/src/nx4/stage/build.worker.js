// NX-4 · Builds the geometry of variant E away from the page, so the buttons never wait. Same functions as the laboratory (src/lab/e), same vertex order as the baked light; the page only uploads the arrays.
import * as THREE from 'three';
import { buildStadiumE } from '../../lab/e/stadium-e.js';
import { mergeSolids, solidMeshes } from '../../lab/e/solids.js';
import * as SITE from '../../lab/e/site-e.js';
const pack = g => ({ a: Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, [a.array, a.itemSize, a.normalized]])), i: g.index?.array ?? null, ends: g.userData.ends }), arrays = (o, out = new Set()) => { for (const v of Object.values(o)) { if (ArrayBuffer.isView(v)) out.add(v.buffer); else if (v && typeof v === 'object') arrays(v, out); } return out; };
/* two messages: «go» = start with the shapes that need no file · data = site, light.json and the light of now (sun or night, the other stays at zero until it is asked for) */
let files, give; files = new Promise(r => { give = r; });
self.onmessage = async ({ data: { small, ...got } }) => {
  if (got.site) { give(got); return; }
  try {
    const { root } = buildStadiumE(), panels = SITE.addPrecinct(root), list = solidMeshes(root), part = n => pack(root.children.find(o => o.name === n).geometry), { site, meta, sun, night } = await files, bg = SITE.buildingsGeometry(site.buildings), nv = meta.vertices, ns = nv - bg.attributes.position.count;
    if (list.reduce((a, o) => a + o.geometry.attributes.position.count, 0) !== ns) throw new Error('luce precalcolata non allineata alla geometria');
    const S = sun ?? new Uint8Array(night.length), N = night ?? new Uint8Array(sun.length), solids = mergeSolids(list, S.subarray(0, nv * 3), N.subarray(0, nv * 3)); bg.setAttribute('aDay', new THREE.BufferAttribute(S.slice(ns * 3, nv * 3), 3, true)); bg.setAttribute('aNight', new THREE.BufferAttribute(N.slice(ns * 3, nv * 3), 3, true));
    const trees = [...site.trees, ...SITE.tufts(site, small ? 900 : 2200)].sort((a, b) => Math.hypot(a[1], a[2]) - Math.hypot(b[1], b[2])), kinds = {}; for (const k of ['hatch', 'saloon', 'van']) for (const l of [0, 1]) kinds[`${k}_${l}`] = pack(SITE.carGeometry(k, l));
    const seats = new Uint8Array(meta.seats * 2); seats.set(S.subarray(nv * 3, nv * 3 + meta.seats)); seats.set(N.subarray(nv * 3, nv * 3 + meta.seats), meta.seats);
    const out = { meta, ns, nv, trees, seats, near: site.near[0], cars: site.cars, lamps: site.lamps, solids: pack(solids), buildings: pack(bg), skin: part('FACADE_V10_skin'), roof: part('ROOF_V10_membrane'), glass: part('D_glass'), canopy: part('D_bench_canopy'), screen: part('V10SB_display'), wire: pack(panels), ground: pack(SITE.groundGeometry()), paint: pack(SITE.roadPaint(site)), lamp: pack(SITE.lampGeometry()), kinds };
    self.postMessage({ ok: out }, [...arrays(out)]); } catch (e) { self.postMessage({ error: String(e?.message ?? e) }); }
};
