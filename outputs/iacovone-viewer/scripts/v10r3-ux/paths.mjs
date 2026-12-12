// R3 UX: collision probe (src checkPath: 160 samples of the PLANNED path against stands / concourse geometry) for the 14 reference pairs of R1, per profile.
// Usage: node --experimental-websocket scripts/v10r3-ux/paths.mjs [--profiles fast,smooth,cinematic]   ->  docs/v10/r3/ux/paths-<profile>.json
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
import { open } from './lib.mjs';
const args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d), profiles = opt('--profiles', 'fast,smooth,cinematic').split(',');
const here = dirname(fileURLToPath(import.meta.url)), out = resolve(opt('--out', resolve(here, '../../../../docs/v10/r3/ux'))); await mkdir(out, { recursive: true });
const seq = [['explore', `a.go('explore',{instant:true})`, [['sector', {}], ['sector', { sector: 'west' }], ['sector', { sector: 'north' }], ['sector', { sector: 'south' }], ['sector', { sector: 'east' }], ['seats', { sector: 'east', view: 'preview' }], ['seats', { sector: 'north', view: 'preview' }]]],
  ['overview', `a.go('sector',{instant:true})`, [['sector', { sector: 'south' }], ['explore', {}], ['seats', { sector: 'west', view: 'preview' }]]],
  ['focus', `a.go('sector',{sector:'west',instant:true})`, [['seats', { sector: 'west' }], ['seats', { sector: 'west', view: 'preview' }], ['explore', {}], ['sector', {}]]],
  ['drawer', `a.go('seats',{sector:'north',instant:true})`, [['explore', {}], ['seats', { sector: 'north', view: 'preview' }]]],
  ['eye', `a.go('seats',{sector:'north',view:'preview',instant:true})`, [['explore', {}], ['seats', { sector: 'north', view: 'map' }], ['sector', { sector: 'north' }], ['sector', {}]]],
  ['eye', `a.go('seats',{sector:'south',view:'preview',instant:true})`, [['explore', {}]]], ['eye', `a.go('seats',{sector:'east',view:'preview',instant:true})`, [['explore', {}]]], ['eye', `a.go('seats',{sector:'west',view:'preview',instant:true})`, [['explore', {}]]]];
for (const profile of profiles) {
  let session = await open({ profile }), rows = [];
  for (const [from, setup, targets] of seq) for (const [n, o] of targets) {
    let r = null;
    for (let attempt = 0; attempt < 3 && !r; attempt++) {
      r = await session.page.evaluate(`(async () => { const a = window.__iacovone; ${setup}; await new Promise(r => setTimeout(r, 400)); return a.checkPath(${JSON.stringify(n)}, ${JSON.stringify(o)}); })()`);
      if (!r || r.error) { r = null; try { await session.page.close(); } catch {} session = await open({ profile }); }
    }
    rows.push({ from, request: `${n} ${JSON.stringify(o)}`, ...r });
  }
  const hits = rows.filter(r => r.segmentHits?.length), minH = Math.min(...rows.map(r => r.minHeightAboveSurface ?? Infinity));
  console.log(profile.padEnd(10), 'pairs', rows.length, 'with hits', hits.length, 'min height above surface (m)', minH, hits.map(h => `${h.from}->${h.request}: ${h.segmentHits}`));
  await writeFile(resolve(out, `paths-${profile}.json`), JSON.stringify({ ...session.header, profile, pairs: rows.length, withHits: hits.length, rows }, null, 1)); await session.page.close();
}
