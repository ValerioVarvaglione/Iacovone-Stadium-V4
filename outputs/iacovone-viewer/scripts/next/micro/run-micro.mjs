// Usage: node --experimental-websocket scripts/next/micro/run-micro.mjs <out.json> [--mobile] [--mult 4]   (needs serve.mjs on the viewer root, port 5430)
import { writeFile } from 'node:fs/promises'; import { launch, sleep } from '../../v9/cdp.mjs';
const a = process.argv.slice(2), out = a[0], mobile = a.includes('--mobile'), mult = a.includes('--mult') ? a[a.indexOf('--mult') + 1] : 1;
const [w, h, dpr] = mobile ? [414, 896, 2] : [1440, 900, 1];
const page = await launch({ width: w, height: h, dpr: 1, mobile: false, extraFlags: ['--disable-frame-rate-limit', '--disable-gpu-vsync'] });
await page.send('Page.navigate', { url: `http://127.0.0.1:5430/scripts/next/micro/micro.html?w=${w}&h=${h}&dpr=${dpr}&mult=${mult}` });
for (let i = 0; i < 240; i++) { if (await page.evaluate('document.title === "done"')) break; await sleep(500); }
const res = await page.evaluate('window.__micro'); if (!res) { console.error('no result'); process.exit(1); }
await writeFile(out, JSON.stringify(res, null, 2)); console.log(JSON.stringify(res.results, null, 0)); await page.close();
