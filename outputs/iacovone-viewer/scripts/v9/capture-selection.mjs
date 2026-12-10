// V10 · selection contours: captures, with the default sector cameras, the ring outline (sector step) and the area outline (area step) of every stand and ring.
// Usage: node --experimental-websocket scripts/v9/capture-selection.mjs <baseUrl> <outDir> <prefix>   (1440x900, ?intro=0, port 9760, one Chrome)
// Writes <prefix>-<sector>-<L|U>-ring.jpg, <prefix>-<sector>-<L|U>-area.jpg and <prefix>-overlay.json (SVG polygon points as drawn).
import { launch, waitLoaded, sleep } from './cdp.mjs';
import { writeFile, mkdir } from 'node:fs/promises';
const [base, out, prefix] = process.argv.slice(2);
await mkdir(out, { recursive: true });
const page = await launch({ port: 9760, width: 1440, height: 900 });
const report = {};
try {
  await page.send('Page.navigate', { url: `${base}?intro=0` }); await waitLoaded(page); await sleep(1500);
  for (const sector of ['north', 'south', 'west', 'east']) for (const tier of ['L', 'U']) {
    await page.evaluate(`window.__iacovone.go('sector', { sector: '${sector}', instant: true }); document.querySelector('[data-ring="${tier}"]').click(); 0`); await sleep(2200);
    const ring = await page.evaluate(`document.querySelector('#sector-overlay polygon.ring')?.getAttribute('points')`);
    await page.shot(`${out}/${prefix}-${sector}-${tier}-ring.jpg`, 80);
    await page.evaluate(`window.__iacovone.go('seats', { sector: '${sector}', view: 'area', instant: true }); 0`); await sleep(2200);
    await page.evaluate(`(() => { const t = document.querySelector('[data-tier="${tier}"]'); if (t.getAttribute('aria-pressed') !== 'true') t.click(); document.querySelector('.area-card[data-area="1"]').click(); return 0; })()`); await sleep(2000);
    const area = await page.evaluate(`document.querySelector('#sector-overlay polygon.area')?.getAttribute('points')`);
    await page.shot(`${out}/${prefix}-${sector}-${tier}-area.jpg`, 80);
    report[`${sector}/${tier}`] = { ring, area };
    await page.evaluate(`window.__iacovone.go('explore', { instant: true }); 0`); await sleep(800);
  }
  await writeFile(`${out}/${prefix}-overlay.json`, JSON.stringify(report, null, 1));
  console.log('done', Object.keys(report).length);
} finally { await page.close(); }
