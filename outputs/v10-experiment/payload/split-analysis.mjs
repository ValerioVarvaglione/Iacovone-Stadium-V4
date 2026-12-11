// Usage: node split-analysis.mjs <file.glb> [out.json]  -- bytes of geometry (compressed bufferViews, exact) and of textures by semantic group of nodes (name prefix),
// to size a split "skeleton -> details" of the GLB. Textures are listed per group that references them (shared ones are counted once in "sharedTextures").
import {parseGlb} from './glb-raw.mjs';
import {writeFileSync} from 'node:fs';
const {json} = parseGlb(process.argv[2]);
const bvB = i => json.bufferViews[i].extensions?.EXT_meshopt_compression?.byteLength ?? json.bufferViews[i].byteLength;
const group = n => /^URB_pilot_/.test(n) ? 'urb_pilot_buildings(LOD0/1/2)' : /^URB_(ground|terrain|backdrop|asphalt|walk|kerb|curb|field|marking|sand|rail)/.test(n) ? 'urb_ground_backdrop' : /^URB_/.test(n) ? 'urb_buildings_other' : /^(ROOF|FACADE|TRUSS|BASE)_V5|^(ROOF|TRUSS)_V6/.test(n) ? 'envelope_roof_truss_facade' : /^SIGN_|^V4_sign|SIGNAGE/.test(n) ? 'signage' : /^(TUN|INT|CONC|STAIR|SEAT|AISLE|RAIL|Lower_|Upper_|ARCH_|DETAIL_)/.test(n) ? 'interiors_seat_rows_arch_details' : /^LIGHT_/.test(n) ? 'lights_facade_strips' : /^(STRUCT|FOUND|GRAND|TERR)/.test(n) ? 'structure_foundation_stands' : /^(PITCH|FIELD|GOAL)/.test(n) ? 'pitch' : 'other:' + n.replace(/[_.0-9].*/, '');
const gp = {}, gseen = new Set(), texOf = new Map(), matTex = m => { const x = json.materials?.[m] ?? {}, p = x.pbrMetallicRoughness ?? {}; return [p.baseColorTexture, p.metallicRoughnessTexture, x.normalTexture, x.occlusionTexture, x.emissiveTexture].filter(Boolean).map(t => json.textures[t.index].source); };
const nodeOfMesh = new Map(); json.nodes.forEach(n => { if (n.mesh != null) (nodeOfMesh.get(n.mesh) ?? nodeOfMesh.set(n.mesh, []).get(n.mesh)).push(n.name); });
json.meshes.forEach((m, mi) => { const nm = (nodeOfMesh.get(mi) ?? [m.name])[0], g = group(nm), o = gp[g] ??= {meshes: 0, tris: 0, geoBytes: 0, textures: new Set(), examples: []};
  o.meshes++; if (o.examples.length < 3) o.examples.push(nm);
  const seen = gseen;
  for (const p of m.primitives) { const vs = [...Object.values(p.attributes).map(a => json.accessors[a].bufferView), p.indices != null ? json.accessors[p.indices].bufferView : null].filter(v => v != null); for (const v of vs) if (!seen.has(v)) { seen.add(v); o.geoBytes += bvB(v); } o.tris += (p.indices != null ? json.accessors[p.indices].count : json.accessors[p.attributes.POSITION].count) / 3; for (const t of matTex(p.material)) { o.textures.add(t); (texOf.get(t) ?? texOf.set(t, new Set()).get(t)).add(g); } } });
const imgB = i => bvB(json.images[i].bufferView);
const rows = Object.entries(gp).map(([g, o]) => { const exclusive = [...o.textures].filter(t => texOf.get(t).size === 1); return {group: g, meshes: o.meshes, tris: Math.round(o.tris), geoBytes: o.geoBytes, texBytesExclusive: exclusive.reduce((s, t) => s + imgB(t), 0), nTexExclusive: exclusive.length, examples: o.examples}; }).sort((a, b) => (b.geoBytes + b.texBytesExclusive) - (a.geoBytes + a.texBytesExclusive));
const shared = [...texOf].filter(([, s]) => s.size > 1).map(([t, s]) => ({tex: json.images[t].name, bytes: imgB(t), groups: [...s]}));
const out = {rows, sharedTextures: shared, sharedBytes: shared.reduce((s, x) => s + x.bytes, 0), jsonBytes: 0}; if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify(out, null, 1));
for (const r of rows) console.log(r.group.padEnd(34), String(r.meshes).padStart(4), String(r.tris).padStart(7), String(r.geoBytes).padStart(9), String(r.texBytesExclusive).padStart(9), r.examples.join(' '));
console.log('shared textures', out.sharedBytes, shared.map(s => s.tex + '(' + s.groups.length + ')').join(' '));
