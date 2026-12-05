// Same-camera captures of the small (<150 m2) structures around the stadium. Usage: node --experimental-websocket scripts/v9/capture-small.mjs <baseUrl> <outDir> <tag>
import { mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { launch, waitLoaded, setCamera, sleep } from './cdp.mjs';
const [base, outArg = '../../docs/v9/small', tag = 'now'] = process.argv.slice(2); const out = resolve(outArg); await mkdir(out, { recursive: true });
const VIEWS = [
  { name: 'cluster-sw', position: [-62, 7, 128], target: [-96, 2, 97], fov: 55 },
  { name: 'shed-ne', position: [96, 7, -72], target: [68.5, 2, -96.7], fov: 55 },
  { name: 'shed-e', position: [128, 7, -142], target: [101, 2, -169], fov: 55 },
  { name: 'shed-n', position: [66, 9, -150], target: [38.8, 2, -177], fov: 55 },
  { name: 'aerial-small', position: [60, 60, -40], target: [80, 0, -130], fov: 45 },
  { name: 'hero' },
];
const page = await launch({ port: 9720, width: 1440, height: 900 });
await page.send('Page.navigate', { url: `${base}?intro=0&debug=1` }); await waitLoaded(page); await sleep(2500);
for (const view of VIEWS) {
  if (view.name === 'hero') await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.go("explore", { instant: true }); 0'); else await setCamera(page, view);
  await sleep(1500); const d = await page.evaluate('({ ...window.__iacovone.diagnostics(), pilot: window.__iacovone.pilotLevels?.() })');
  await page.shot(join(out, `${tag}-${view.name}.jpg`)); console.log(view.name, d.drawCalls, d.triangles, JSON.stringify(d.pilot));
}
await page.close();
