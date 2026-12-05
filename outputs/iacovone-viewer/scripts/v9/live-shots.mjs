// Screenshots of a served build after its intro has finished: hero (day) and hero (night). Used to document the published build.
// Usage: node --experimental-websocket scripts/v9/live-shots.mjs <url> <outDir> <tag> [--mobile]
import { mkdir } from 'node:fs/promises'; import { resolve, join } from 'node:path';
import { launch, waitLoaded, sleep } from './cdp.mjs';
const args = process.argv.slice(2), mobile = args.includes('--mobile'); const [url, outArg, tag] = args; const out = resolve(outArg); await mkdir(out, { recursive: true });
const page = await launch({ port: 9700 + (mobile ? 1 : 0), width: mobile ? 390 : 1440, height: mobile ? 844 : 900, dpr: mobile ? 2 : 1, mobile });
await page.send('Page.navigate', { url }); await waitLoaded(page);
for (let i = 0; i < 200; i++) { const s = await page.evaluate('JSON.stringify(window.__iacovone.state())'); if (JSON.parse(s).introDone && !JSON.parse(s).intro) break; await sleep(100); }
await sleep(1500);
const label = mobile ? 'mobile-390x844' : 'desktop-1440x900';
await page.shot(join(out, `${tag}-${label}-hero-day.jpg`));
await page.evaluate('window.__iacovone.setTod(1)'); await sleep(1200);
await page.shot(join(out, `${tag}-${label}-hero-night.jpg`));
console.log('shots ok', label);
await page.close();
