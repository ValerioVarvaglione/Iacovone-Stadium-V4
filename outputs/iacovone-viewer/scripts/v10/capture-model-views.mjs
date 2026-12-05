// V10 audit: render the CURRENT build from cameras that approximate the real reference photos/video frames (same lens class, similar viewpoint).
// Usage: node --experimental-websocket scripts/v10/capture-model-views.mjs <baseUrl> <outDir> <tag> [night] [viewsJson]
import { mkdir, readFile } from 'node:fs/promises'; import { resolve, join } from 'node:path';
import { launch, waitLoaded, setCamera, sleep } from '../v9/cdp.mjs';
const [base, outArg, tag, ...rest] = process.argv.slice(2); const night = rest.includes('night'); const viewsFile = rest.find(a => a.endsWith('.json'));
const out = resolve(outArg); await mkdir(out, { recursive: true });
const VIEWS = viewsFile ? JSON.parse(await readFile(viewsFile, 'utf8')) : [
  { name: 'drone-oblique', position: [-190, 170, -330], target: [0, 10, 0], fov: 40 },
  { name: 'hill-low-long', position: [-430, 95, -260], target: [0, 15, 0], fov: 24 },
  { name: 'facade-close', position: [-120, 40, -150], target: [-30, 22, -40], fov: 40 },
  { name: 'roof-closeup', position: [-150, 70, -170], target: [-40, 28, -50], fov: 22 },
];
const page = await launch({ port: 9740, width: 1440, height: 900, dpr: 1, mobile: false });
await page.send('Page.navigate', { url: `${base}${base.includes('?') ? '&' : '?'}intro=0` });
await waitLoaded(page); await sleep(2500);
await page.evaluate('window.__iacovone.skipIntro()');
if (night) { await page.evaluate('window.__iacovone.setTod(1)'); await sleep(800); }
for (const v of VIEWS) {
  await setCamera(page, v); await sleep(900);
  if (v.eye) await page.evaluate(v.eye);
  await sleep(600);
  await page.shot(join(out, `${tag}-${v.name}.jpg`));
}
console.log('ok', VIEWS.length); await page.close();
