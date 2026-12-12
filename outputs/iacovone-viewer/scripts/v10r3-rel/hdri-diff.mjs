// R3: does skipping the 1.2 MB HDRI (release sky B/C has its own dome + IBL) change what is drawn? Captures the same camera poses with ?hdri=on (old behaviour) and the release default (?hdri off by rule) and writes two JPEGs per pose
// into <outDir> (a folder of yours, e.g. the scratchpad), then compare them with scripts/v10r3-rel/image-diff.py. Screenshots are canvas renders of OUR model only.
// Usage: node --experimental-websocket scripts/v10r3-rel/hdri-diff.mjs <baseUrl> <outDir>      e.g. http://127.0.0.1:5199/
import { mkdir } from 'node:fs/promises'; import { join, resolve } from 'node:path';
import { launch, waitLoaded, setCamera, sleep } from '../v9/cdp.mjs';
const [base, outArg] = process.argv.slice(2), out = resolve(outArg); await mkdir(out, { recursive: true });
const POSES = { hero: { position: [-250, 95, 215], target: [0, 8, 0], fov: 36 }, facade: { position: [-95, 22, -120], target: [0, 12, -52], fov: 40 }, horizon: { position: [-140, 6, 150], target: [-400, 30, 380], fov: 60 } };
const page = await launch({ width: 1280, height: 800, dpr: 1 });
for (const variant of ['on', 'default']) {
  await page.send('Page.navigate', { url: `${base}?intro=0&debug=1${variant === 'on' ? '&hdri=on' : ''}` }); await sleep(800); await waitLoaded(page); await sleep(2500);
  await page.evaluate('window.__iacovone.skipIntro && window.__iacovone.skipIntro()'); await page.evaluate('window.__iacovone.setTod(0)');
  const hdri = await page.evaluate(`window.__r3.cfg.hdri`);
  for (const [name, pose] of Object.entries(POSES)) { await setCamera(page, pose); await sleep(1200); await page.shot(join(out, `hdri-${variant}__${name}.jpg`), 92); }
  console.log(variant, 'cfg.hdri =', hdri);
}
await page.close();
