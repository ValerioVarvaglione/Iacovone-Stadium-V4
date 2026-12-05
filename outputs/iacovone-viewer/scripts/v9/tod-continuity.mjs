// Day/night continuity: mean canvas luminance (UI excluded) at fine tod steps in three camera states; reports the largest step between neighbours.
// Usage: node --experimental-websocket scripts/v9/tod-continuity.mjs <baseUrl> <outJson> [--calibrate]   (--calibrate scans ENV_SWAP.night for the smallest step at tod 0.5)
import { writeFile } from 'node:fs/promises'; import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { launch, waitLoaded, sleep } from './cdp.mjs';
const args = process.argv.slice(2); const [base, outArg] = args, calibrate = args.includes('--calibrate'); const out = resolve(outArg);
const page = await launch({ port: 9703, width: 1280, height: 800, dpr: 1 });
await page.send('Page.navigate', { url: `${base}?intro=0` }); await waitLoaded(page); await sleep(2500);
await page.evaluate('window.__iacovone.skipIntro(); 0');
const lum = async file => { await page.shot(file, 95); return Number(execFileSync('python3', ['-c', `from PIL import Image;import sys\nim=Image.open(sys.argv[1]).convert('L').crop((470,60,1270,700));px=im.tobytes();print(sum(px)/len(px))`, file]).toString()); };
const at = async t => { await page.evaluate(`window.__iacovone.setTod(${t}); 0`); await sleep(260); return lum('/tmp/tod-c.jpg'); };
const views = { explore: 'window.__iacovone.seek("explore"); 0', sector: 'window.__iacovone.seek("sector", { sector: "west" }); 0', immersive: 'window.__iacovone.seek("seats", { sector: "west", view: "preview" }); 0' };
if (calibrate) {
  for (const [day, night] of [[0.62, 1], [0.4, 1], [0.25, 1], [0.12, 1], [0.05, 1], [0, 1], [0.12, 2]]) { await page.evaluate(`window.__iacovone.envSwap.day = ${day}; window.__iacovone.envSwap.night = ${night}; 0`); const row = {};
    for (const [name, js] of Object.entries(views)) { await page.evaluate(js); await sleep(700); const a = await at(0.499), b = await at(0.501); row[name] = +(b - a).toFixed(1); }
    console.log('day', day, 'night', night, JSON.stringify(row)); }
  await page.close(); process.exit(0);
}
const result = { schema: 'iacovone-tod-continuity/1', date: new Date().toISOString(), envSwap: await page.evaluate('JSON.stringify(window.__iacovone.envSwap ?? null)').then(JSON.parse), views: {} };
for (const [name, js] of Object.entries(views)) { await page.evaluate(js); await sleep(700); const rows = []; for (let t = 0; t <= 1.0001; t += 0.02) rows.push([+t.toFixed(2), +(await at(t)).toFixed(1)]);
  const steps = rows.slice(1).map((r, i) => ({ at: r[0], step: +(r[1] - rows[i][1]).toFixed(1) })), total = rows.at(-1)[1] - rows[0][1];
  const worst = steps.reduce((m, s) => (Math.abs(s.step) > Math.abs(m.step) ? s : m)), mean = Math.abs(total) / steps.length;
  result.views[name] = { start: rows[0][1], end: rows.at(-1)[1], meanStepPerTick: +mean.toFixed(2), worstStep: worst, worstOverMean: +(Math.abs(worst.step) / mean).toFixed(1), monotonic: steps.every(s => s.step <= 0.5), curve: rows };
  console.log(name, 'start', rows[0][1], 'end', rows.at(-1)[1], 'worst step', JSON.stringify(worst), 'mean', mean.toFixed(2), 'worst/mean', result.views[name].worstOverMean, 'monotonic', result.views[name].monotonic); }
await writeFile(out, JSON.stringify(result, null, 2)); await page.close();
