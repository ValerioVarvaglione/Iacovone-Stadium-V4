// Day/night captures of fixed states. Usage: node --experimental-websocket scripts/v9/capture-night.mjs <baseUrl> <outDir> <tag>
import { mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { launch, waitLoaded, sleep } from './cdp.mjs';
const [base, outArg = '../../docs/v9/night', tag = 'now'] = process.argv.slice(2); const out = resolve(outArg); await mkdir(out, { recursive: true });
for (const [label, w, h, dpr, mobile] of [['desktop', 1440, 900, 1, false], ['mobile', 390, 844, 2, true]]) {
  const page = await launch({ port: 9730 + (mobile ? 1 : 0), width: w, height: h, dpr, mobile });
  await page.send('Page.navigate', { url: `${base}?intro=0` }); await waitLoaded(page); await sleep(2500);
  await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.go("explore", { instant: true }); 0'); await sleep(1500);
  for (const [name, tod, go] of [['hero-day', 0, 'window.__iacovone.go("explore", { instant: true })'], ['hero-night', 1, null], ['hero-dusk', 0.55, null],
    ['sector-night', 1, 'window.__iacovone.go("sector", { sector: "west", instant: true })'], ['immersive-day', 0, 'window.__iacovone.go("seats", { sector: "west", view: "preview", instant: true })'], ['immersive-night', 1, null]]) {
    if (go) await page.evaluate(`${go}; 0`);
    await page.evaluate(`window.__iacovone.setTod(${tod}); 0`); await sleep(2200);
    await page.shot(join(out, `${tag}-${label}-${name}.jpg`)); console.log('saved', `${tag}-${label}-${name}.jpg`);
  }
  await page.close();
}
