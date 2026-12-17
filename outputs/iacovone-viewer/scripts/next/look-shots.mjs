// Same four views for a look variant: node look-shots.mjs <variant> <outDir> [--mobile]. Variant is passed to the viewer as ?look=<variant>.
import { openNx, settle } from './nx-lib.mjs'; import { mkdirSync } from 'node:fs';
const [variant = 'a', outDir = '/private/tmp/claude-501/pg/look'] = process.argv.slice(2); const mobile = process.argv.includes('--mobile'); mkdirSync(outDir, { recursive: true });
const { page, errors } = await openNx({ uncapped: false, mobile, query: `look=${variant}` }); const ev = e => page.evaluate(e); const pre = (mobile ? 'm' : 'd') + '-' + variant;
const shots = [['hero', `window.__nx.nxCam.goHome({ instant: true })`], ['bowl', `(() => { const T = window.__nx.THREE; window.__nx.nxCam.fly({ position: new T.Vector3(55, 38, 88), target: new T.Vector3(-5, 6, -12), fov: 58 }, { duration: 0.05 }); })()`], ['sector', `window.__nx.focusSeat(window.__nx.store.indexOf('L-10-0030'), 30)`], ['seatview', `window.__nx.enterSeat(window.__nx.store.indexOf('L-10-0030'))`], ['seatview-upper', `window.__nx.enterSeat(window.__nx.store.indexOf('U-06-0120'))`]];
for (const [n, js] of shots) { await ev(js + '; 0'); await settle(page, 20000); await page.shot(`${outDir}/${pre}-${n}.jpg`); }
console.log(variant, 'errors', JSON.stringify(errors()).slice(0, 200)); await page.close();
