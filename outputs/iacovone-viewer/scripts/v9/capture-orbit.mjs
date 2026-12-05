// Full 360° orbit around the stadium at the hero distance (12 azimuths, two elevations) to check for floating geometry and overlaps with the stadium.
// Usage: node --experimental-websocket scripts/v9/capture-orbit.mjs <baseUrl> <outDir> <tag>
import { mkdir } from 'node:fs/promises'; import { resolve, join } from 'node:path';
import { launch, waitLoaded, setCamera, sleep } from './cdp.mjs';
const [base, outArg, tag = 'v9'] = process.argv.slice(2); const out = resolve(outArg); await mkdir(out, { recursive: true });
const page = await launch({ port: 9670, width: 1280, height: 800, dpr: 1 });
await page.send('Page.navigate', { url: `${base}?intro=0` }); await waitLoaded(page); await sleep(2000);
await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.go("explore", { instant: true }); 0'); await sleep(800);
for (const [el, dist] of [[30, 330], [58, 300]]) for (let i = 0; i < 12; i++) {
  const az = i * Math.PI / 6, h = Math.cos(el * Math.PI / 180) * dist;
  await setCamera(page, { position: [+(Math.cos(az) * h).toFixed(1), +(Math.sin(el * Math.PI / 180) * dist).toFixed(1), +(Math.sin(az) * h).toFixed(1)], target: [0, 8, 0], fov: 38 });
  await sleep(450); await page.shot(join(out, `${tag}-orbit-el${el}-${String(i * 30).padStart(3, '0')}.jpg`), 80);
}
await page.close(); console.log('orbit done');
