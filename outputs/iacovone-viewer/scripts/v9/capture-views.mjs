// Same-camera captures of a build (live Pages URL or local server) for before/after comparisons.
// Usage: node --experimental-websocket scripts/v9/capture-views.mjs <baseUrl> <outDir> <tag>
//   e.g. https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/  docs/v9/before  live
import { mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { launch, waitLoaded, setCamera, sleep } from './cdp.mjs';

const [base, outArg = 'docs/v9/before', tag = 'live'] = process.argv.slice(2);
const out = resolve(outArg); await mkdir(out, { recursive: true });
const sep = base.includes('?') ? '&' : '?';
// Fixed cameras (world: +x north, +z east, y up). 'junction*' look down at the road network near the stadium; 'hero' is the app's own hero (no override).
const VIEWS = [
  { name: 'hero', hero: true },
  { name: 'junction-ne', position: [260, 95, 210], target: [150, 0, 120], fov: 40 },
  { name: 'junction-sw', position: [-230, 85, -250], target: [-140, 0, -120], fov: 40 },
  { name: 'ground-low-east', position: [60, 28, 260], target: [60, 0, 170], fov: 50 },
  { name: 'street-level', position: [-165, 3.2, 40], target: [-150, 6, 110], fov: 62 },
  { name: 'aerial-wide', position: [-330, 210, -330], target: [0, 0, 0], fov: 38 },
];
const results = {};
for (const [label, w, h, mobile, dpr] of [['desktop-1440x900', 1440, 900, false, 1], ['mobile-390x844', 390, 844, true, 2]]) {
  const page = await launch({ port: 9520 + (mobile ? 1 : 0), width: w, height: h, dpr, mobile });
  const t0 = Date.now();
  await page.send('Page.navigate', { url: `${base}${sep}intro=0&debug=1` });
  const loadMs = await waitLoaded(page); await sleep(2500);
  results[label] = { loadMs, views: {} };
  for (const view of VIEWS) {
    if (mobile && view.name !== 'hero' && view.name !== 'junction-ne') continue;
    if (view.hero) await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.go("explore", { instant: true });');
    else await setCamera(page, view);
    await sleep(1800);
    const d = await page.evaluate('window.__iacovone.diagnostics()');
    results[label].views[view.name] = { draw: d.drawCalls, tri: d.triangles, geometries: d.geometries, textures: d.textures, profile: d.profile, dpr: d.dpr };
    await page.shot(join(out, `${tag}-${label}-${view.name}.jpg`));
    console.log('saved', `${tag}-${label}-${view.name}.jpg`);
  }
  await page.close();
}
console.log('RESULT', JSON.stringify(results));
