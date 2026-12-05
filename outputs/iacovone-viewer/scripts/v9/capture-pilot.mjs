// Same-camera captures of the building pilot (OSM way 397710526, world centre x=42, z=-157) on any build.
// Usage: node --experimental-websocket scripts/v9/capture-pilot.mjs <baseUrl> <outDir> <tag>
import { mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { launch, waitLoaded, setCamera, sleep } from './cdp.mjs';
const [base, outArg = 'docs/v9/pilot', tag = 'now'] = process.argv.slice(2); const out = resolve(outArg); await mkdir(out, { recursive: true });
const VIEWS = [
  { name: 'hero' },
  { name: 'aerial-near', position: [-60, 90, -330], target: [42, 5, -157], fov: 40 },
  { name: 'street-facade', position: [-20, 14, -215], target: [42, 5, -157], fov: 50 },
  { name: 'street-close', position: [20, 7, -196], target: [48, 5, -168], fov: 55 },
  { name: 'roof-oblique', position: [110, 38, -120], target: [42, 8, -157], fov: 45 },
  { name: 'far-lod2', position: [-120, 140, -520], target: [42, 5, -157], fov: 40 },
];
const page = await launch({ port: 9570, width: 1440, height: 900 });
await page.send('Page.navigate', { url: `${base}?intro=0&debug=1` }); await waitLoaded(page); await sleep(2500);
const result = {};
for (const view of VIEWS) {
  if (view.name === 'hero') await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.go("explore", { instant: true }); 0'); else await setCamera(page, view);
  await sleep(1800);
  const d = await page.evaluate('({ ...window.__iacovone.diagnostics(), pilot: window.__iacovone.pilotLevels?.() })');
  result[view.name] = { draw: d.drawCalls, tri: d.triangles, pilot: d.pilot };
  await page.shot(join(out, `${tag}-${view.name}.jpg`)); console.log('saved', `${tag}-${view.name}.jpg`, JSON.stringify(result[view.name]));
}
await page.close();
