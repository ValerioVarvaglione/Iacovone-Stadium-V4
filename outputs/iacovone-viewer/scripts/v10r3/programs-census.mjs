// R3 / PERF: census of the shader programs (renderer.info.programs): which materials use each one, which cacheKey parameters make two programs of the same family differ, when each one was linked (boot / which flight), at what cost.
// Usage: node --experimental-websocket scripts/v10r3/programs-census.mjs --label before [--url <url>] [--no-path] [--out docs/v10/r3/perf]
// Writes <out>/programs-census-<label>.json and .md. The link wait times are load-dependent (compile happens in the GPU process): use only counts and relative sizes from a loaded machine.
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
import { open, waitScene, runPath, clearSelection, readStats, sleep, machineLoad, gpuString } from './lib.mjs';

const args = process.argv.slice(2), flag = n => args.includes(n), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const here = dirname(fileURLToPath(import.meta.url)), outDir = resolve(opt('--out', resolve(here, '../../../../docs/v10/r3/perf'))), label = opt('--label', 'census');
const url = opt('--url', 'http://127.0.0.1:5199/?glb=r2-all&clad=P&env=v10&lp=low&int=v10&cam=fast&sb=v10&sky=B&night=r2&intro=0');
await mkdir(outDir, { recursive: true });

/* ───── decode three's program cacheKey with the parameter names taken from the installed three source ───── */
const src = await readFile(resolve(here, '../../node_modules/three/src/renderers/webgl/WebGLPrograms.js'), 'utf8');
const names = [...src.slice(src.indexOf('function getProgramCacheKeyParameters'), src.indexOf('function getProgramCacheKeyBooleans')).matchAll(/array\.push\( parameters\.(\w+) \)/g)].map(m => m[1]);
const boolBody = src.slice(src.indexOf('function getProgramCacheKeyBooleans')); const [b1, b2] = boolBody.split(/array\.push\( _programLayers\.mask \)/);
const bitNames = body => { const o = {}; for (const m of (body ?? '').matchAll(/if \( parameters\.(\w+) \)\s*_programLayers\.enable\( (\d+) \)/g)) o[+m[2]] = m[1]; return o; };
const bits1 = bitNames(b1), bits2 = bitNames(b2);
function decodeKey(key) {
  const t = key.split(','); const pi = t.findIndex(x => ['highp', 'mediump', 'lowp'].includes(x)); if (pi < 0) return { raw: true, head: t.slice(0, 2).join(',') };
  const head = t.slice(0, pi), params = {}; names.forEach((n, i) => { params[n] = t[pi + i]; });
  const m1 = +t[pi + names.length], m2 = +t[pi + names.length + 1]; const on = (m, bits) => Object.entries(bits).filter(([b]) => (m >> +b) & 1).map(([, n]) => n);
  return { head: head.join(','), params, flags: [...on(m1, bits1), ...on(m2, bits2)], tail: t.slice(pi + names.length + 2) };
}

const load0 = machineLoad();
const { page } = await open({ url });
let census;
try {
  const loadMs = await waitScene(page); await page.evaluate('window.__iacovone.skipIntro?.(); 0'); await sleep(2500);
  const gpu = await gpuString(page);
  const MAP = String.raw`(() => { const a = window.__iacovone, r = a.renderer, S = window.__st; const out = { programs: [], materials: 0, uniqueSignatures: 0, dupSignatures: [] };
    const byProg = new Map(), matSig = new Map(), seen = new Set();
    const tex = t => (t ? t.uuid.slice(0, 6) : 0);
    a.scene.traverse(o => { if (!o.material) return; for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      const pr = r.properties.get(m)?.currentProgram; const mi = { name: m.name || '(unnamed)', type: m.type, tr: m.transparent, op: +(m.opacity ?? 1).toFixed(2), side: m.side, vc: !!m.vertexColors, fog: m.fog, dw: m.depthWrite, at: m.alphaTest || 0, map: !!m.map, nrm: !!m.normalMap, orm: !!(m.roughnessMap || m.metalnessMap), env: !!m.envMap || m.envMapIntensity !== undefined, ao: !!m.aoMap, em: !!m.emissiveMap, bm: m.blending, cpck: m.customProgramCacheKey ? String(m.customProgramCacheKey()) : '', obc: m.onBeforeCompile && m.onBeforeCompile.toString().length > 40 ? 'custom' : '', mesh: o.isInstancedMesh ? 'inst' : o.isPoints ? 'points' : o.isLine ? 'line' : 'mesh', cs: !!o.castShadow, rs: !!o.receiveShadow, vis: o.visible };
      if (pr) { const e = byProg.get(pr.id) ?? byProg.set(pr.id, new Map()).get(pr.id); const k = JSON.stringify(mi); const cur = e.get(k) ?? { mi, n: 0 }; cur.n++; e.set(k, cur); }
      if (!seen.has(m.uuid)) { seen.add(m.uuid); const sig = JSON.stringify([m.type, m.color?.getHex(), m.emissive?.getHex(), m.roughness, m.metalness, tex(m.map), tex(m.normalMap), tex(m.roughnessMap), tex(m.aoMap), tex(m.envMap), m.opacity, m.transparent, m.side, m.vertexColors, m.fog, m.depthWrite, m.alphaTest, m.name]); const l = matSig.get(sig) ?? []; l.push(m.name); matSig.set(sig, l); } } });
    out.materials = seen.size; out.uniqueSignatures = matSig.size; out.dupSignatures = [...matSig.values()].filter(l => l.length > 1).map(l => ({ name: l[0], copies: l.length })).sort((x, y) => y.copies - x.copies).slice(0, 40);
    for (const p of r.info.programs) { const lid = S.progId(p.program); out.programs.push({ id: p.id, name: p.name, key: p.cacheKey, usedTimes: p.usedTimes, linkId: lid, materials: [...(byProg.get(p.id)?.values() ?? [])].map(x => ({ ...x.mi, meshes: x.n })).slice(0, 12), materialCount: byProg.get(p.id)?.size ?? 0 }); }
    return out; })()`;
  const boot = await page.evaluate(MAP);
  const bootLinks = await readStats(page);
  census = { boot, bootStats: { links: bootLinks.links.length } };
  let day = null;
  if (!flag('--no-path')) {
    await runPath(page, { sector: 'west', tag: 'day1' }); await clearSelection(page); await runPath(page, { sector: 'east', tag: 'day-east1' });
    await page.evaluate('window.__st.mark("night:transition"); window.__iacovone.setTodTarget(1); 0'); await sleep(2600); await clearSelection(page); await runPath(page, { sector: 'west', tag: 'night1' });
    day = await page.evaluate(MAP);
  }
  const stats = await readStats(page);
  const final = day ?? boot;
  const linkById = new Map(stats.links.map(l => [l.id, l]));
  const rows = final.programs.map(p => { const l = linkById.get(p.linkId); const d = decodeKey(p.key); return { id: p.id, name: p.name, linkPhase: l?.phase ?? '?', linkedInRaf: l?.inRaf ?? null, linkMs: l ? +(l.callMs + l.waitMs).toFixed(1) : null, usedTimes: p.usedTimes, materialCount: p.materialCount, materials: p.materials, decoded: d, fs: l?.fsLen ?? null, vs: l?.vsLen ?? null, defs: l?.defs ?? null }; });
  // families and what differs inside each
  const fam = new Map(); for (const r of rows) (fam.get(r.name) ?? fam.set(r.name, []).get(r.name)).push(r);
  const families = [...fam].map(([name, list]) => {
    const diff = {}; const keys = new Set(); for (const r of list) { Object.entries(r.decoded.params ?? {}).forEach(([k, v]) => { (diff[k] ??= new Set()).add(v); }); (r.decoded.flags ?? []).forEach(f => keys.add(f)); (diff[`head`] ??= new Set()).add(r.decoded.head); (diff['tail'] ??= new Set()).add((r.decoded.tail ?? []).join('|')); }
    const varying = Object.fromEntries(Object.entries(diff).filter(([, v]) => v.size > 1).map(([k, v]) => [k, [...v].slice(0, 8)]));
    const flagCount = {}; for (const r of list) for (const f of r.decoded.flags ?? []) flagCount[f] = (flagCount[f] ?? 0) + 1;
    const varyingFlags = Object.fromEntries(Object.entries(flagCount).filter(([, n]) => n < list.length));
    const boot = list.filter(r => /boot/.test(r.linkPhase)).length;
    return { name, programs: list.length, atBoot: boot, afterBoot: list.length - boot, linkMsTotal: +list.reduce((s, r) => s + (r.linkMs ?? 0), 0).toFixed(0), varyingParams: varying, varyingFlags, ids: list.map(r => r.id) };
  }).sort((a, b) => b.programs - a.programs);
  const lateByPhase = {}; for (const r of rows) if (!/boot/.test(r.linkPhase)) (lateByPhase[r.linkPhase] ??= []).push(`${r.name}#${r.id}`);
  const result = { schema: 'iacovone-r3-programs-census/1', label, url, date: new Date().toISOString(), gpu, loadMs, load: load0, bootPrograms: boot.programs.length, finalPrograms: final.programs.length, materials: final.materials, uniqueMaterialSignatures: final.uniqueSignatures, dupMaterialSignatures: final.dupSignatures,
    totalLinkLoggedMs: +stats.links.reduce((s, l) => s + l.callMs + l.waitMs, 0).toFixed(0), linksTotal: stats.links.length, linksBoot: stats.links.filter(l => /^boot|settle0/.test(l.phase)).length, families, lateByPhase, programs: rows };
  await writeFile(resolve(outDir, `programs-census-${label}.json`), JSON.stringify(result, null, 1));
  const L = [`# Program census (${label})`, '', `GPU ${gpu}; url ${url}`, `Programs at load+2.5 s: ${boot.programs.length}; after the day/night path: ${final.programs.length}; link calls logged: ${result.linksTotal} (boot ${result.linksBoot}); materials in scene ${final.materials}, distinct signatures ${final.uniqueSignatures}.`, '',
    '| family (program name) | programs | at boot | after boot | link+wait ms | what varies inside the family |', '|---|---|---|---|---|---|'];
  for (const f of families) L.push(`| ${f.name} | ${f.programs} | ${f.atBoot} | ${f.afterBoot} | ${f.linkMsTotal} | ${[...Object.entries(f.varyingParams).filter(([k]) => k !== 'head' && k !== 'tail').map(([k, v]) => `${k}: ${v.join('/')}`), ...Object.entries(f.varyingFlags).map(([k, n]) => `${k} in ${n}`), f.varyingParams.tail ? `customKey: ${f.varyingParams.tail.join(' | ').slice(0, 80)}` : '', f.varyingParams.head ? `head: ${f.varyingParams.head.length} variants` : ''].filter(Boolean).join('; ').slice(0, 420)} |`);
  L.push('', '## Programs created after boot (during flights/transitions)', ''); for (const [k, v] of Object.entries(lateByPhase)) L.push(`- ${k}: ${v.length} (${v.slice(0, 8).join(', ')}${v.length > 8 ? ', …' : ''})`);
  await writeFile(resolve(outDir, `programs-census-${label}.md`), L.join('\n') + '\n');
  console.log(L.join('\n').slice(0, 6000));
} finally { await page.close(); }
