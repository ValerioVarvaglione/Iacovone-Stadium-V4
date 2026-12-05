// Render-on-demand check: frames actually drawn in 3 s with the camera at rest, per step (after the 7 s hero auto-rotation has ended).
// Usage: node --experimental-websocket scripts/v9/idle-check.mjs <baseUrl> <outJson> [--mobile]
import { writeFile } from 'node:fs/promises'; import { resolve } from 'node:path';
import { launch, waitLoaded, sleep } from './cdp.mjs';
const args = process.argv.slice(2), mobile = args.includes('--mobile'); const [base, outArg] = args; const out = resolve(outArg);
const [w, h, dpr] = mobile ? [390, 844, 2] : [1440, 900, 1];
const page = await launch({ port: 9630 + (mobile ? 1 : 0), width: w, height: h, dpr, mobile });
await page.send('Page.navigate', { url: `${base}${base.includes('?') ? '&' : '?'}intro=0&debug=1` }); await waitLoaded(page); await sleep(2000);
await page.evaluate(`(() => { const a = window.__iacovone, r = a.renderer, o = r.render.bind(r); window.__n = 0; r.render = (s, c) => { window.__n++; o(s, c); }; 0; })()`);
const settle = async () => { for (let i = 0; i < 100; i++) { if (!(await page.evaluate('window.__iacovone.state().travelling'))) break; await sleep(150); } };
const res = {};
const measure = async (name, call, wait) => { await page.evaluate(call); await sleep(300); await settle(); await sleep(wait); await page.evaluate('window.__n = 0; 0'); await sleep(3000); res[name] = await page.evaluate('window.__n'); console.log(name, res[name]); };
await page.evaluate('window.__iacovone.skipIntro(); 0');
await measure('explore (dopo 9 s)', 'window.__iacovone.go("explore", { instant: true }); 0', 9000);
await measure('sector-choice', 'window.__iacovone.go("sector", {}); 0', 1500);
await measure('sector-focus', 'window.__iacovone.go("sector", { sector: "west" }); 0', 1500);
await measure('area-seatmap', 'window.__iacovone.go("seats", { sector: "west", view: "map" }); 0', 1500);
await measure('immersive', 'window.__iacovone.go("seats", { sector: "west", view: "preview" }); 0', 1500);
await writeFile(out, JSON.stringify({ schema: 'iacovone-idle/1', date: new Date().toISOString(), emulated: { viewport: [w, h], dpr, mobile }, framesIn3sAtRest: res }, null, 2));
await page.close();
