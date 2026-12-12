// R2 BT-A capture: like scripts/v10/capture-model-views.mjs but releases the orbit constraints first (explore limits would clamp pitch-level / close poses).
// Usage: node --experimental-websocket scripts/v10r2-bta/capture.mjs <url> <outDir> <tag> <posesJson> [night] [pre="js to eval after load"]
import { mkdir, readFile } from 'node:fs/promises'; import { resolve, join } from 'node:path';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const [base, outArg, tag, viewsFile, ...rest] = process.argv.slice(2); const night = rest.includes('night'); const pre = rest.find(a => a.startsWith('pre='))?.slice(4);
const out = resolve(outArg); await mkdir(out, { recursive: true }); const VIEWS = JSON.parse(await readFile(viewsFile, 'utf8'));
const page = await launch({ port: 9741, width: 1440, height: 900, dpr: 1, mobile: false });
await page.send('Page.navigate', { url: `${base}${base.includes('?') ? '&' : '?'}intro=0` });
await waitLoaded(page); await sleep(2500);
await page.evaluate('window.__iacovone.skipIntro()');
await page.evaluate('window.__iacovone.go("explore", { instant: true })'); await sleep(500);
if (night) { await page.evaluate('window.__iacovone.setTod(1)'); await sleep(900); }
if (pre) { await page.evaluate(pre); await sleep(400); }
for (const v of VIEWS) {
  await page.evaluate(`(() => { const a = window.__iacovone; a.director.cancel(); const c = a.controls; c.minDistance = 0.2; c.maxDistance = 5000; c.minPolarAngle = 0; c.maxPolarAngle = Math.PI; c.enableDamping = false;
    a.camera.near = 0.3; a.camera.position.set(${v.position.join(',')}); c.target.set(${v.target.join(',')}); a.camera.fov = ${v.fov || 45}; a.camera.updateProjectionMatrix(); c.update(); a.camera.lookAt(c.target); return true; })()`);
  await sleep(1200);
  await page.shot(join(out, `${tag}-${v.name}.jpg`));
}
console.log('ok', VIEWS.length); await page.close();
