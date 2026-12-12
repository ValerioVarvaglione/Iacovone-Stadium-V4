// R3 ASSET: A/B captures of the Three.js canvas (1440x900) from fixed poses, waiting for the progressive parts to be adopted and faded in. Output: <outDir>/<tag>__<pose>.jpg (q92).
// Usage: node --experimental-websocket scripts/v10r3-asset/capture-ab.mjs <url> <outDir> <tag> [poses.json] [night]
import { mkdir, readFile } from 'node:fs/promises'; import { resolve, join } from 'node:path';
import { launch, setCamera, sleep } from '../v9/cdp.mjs';
const [base, outArg, tag, ...rest] = process.argv.slice(2), night = rest.includes('night'), posesFile = rest.find(a => a.endsWith('.json')) ?? new URL('./poses-r3.json', import.meta.url).pathname;
const out = resolve(outArg); await mkdir(out, { recursive: true });
const VIEWS = JSON.parse(await readFile(posesFile, 'utf8'));
const page = await launch({ width: 1440, height: 900, dpr: 1 });
await page.send('Page.navigate', { url: `${base}${base.includes('?') ? '&' : '?'}intro=0` });
for (let i = 0; i < 240; i++) { const ok = await page.evaluate('window.__iacovone?.assets?.complete === true && window.__iacovone.state().loaded === true'); if (ok === true) break; await sleep(500); }
await sleep(4000);                       // fade-in (1.4 s) + vegetation start + idle
await page.evaluate('window.__iacovone.skipIntro && window.__iacovone.skipIntro()');
if (night) { await page.evaluate('window.__iacovone.setTod(1)'); await sleep(1200); }
for (const v of VIEWS) {
  if (v.hero) await page.evaluate('window.__iacovone.go("explore", { instant: true })'); else await setCamera(page, v);
  await sleep(1400);
  await page.shot(join(out, `${tag}__${v.name}.jpg`), 92);
}
console.log('ok', VIEWS.length, tag); await page.close(); process.exit(0);
