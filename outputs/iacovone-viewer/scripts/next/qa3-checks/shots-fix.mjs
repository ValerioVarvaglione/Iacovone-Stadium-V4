// Visual checks after QA3: white seats vs bloom, soffit of the second ring, scoreboard cover, stale "where" chip.
import { openNx, settle } from '../nx-lib.mjs'; import { sleep } from '../../v9/cdp.mjs'; import { mkdirSync } from 'node:fs';
const OUT = '/private/tmp/claude-501/pg/qa3r/shots'; mkdirSync(OUT, { recursive: true });
const mobile = process.argv.includes('--mobile'); const T = mobile ? 'm' : 'd';
const { page, errors } = await openNx({ uncapped: false, mobile }); const ev = e => page.evaluate(e);
await ev(`window.__nx.focusSeat(window.__nx.store.indexOf('L-10-0030'), ${mobile ? 36 : 30}); 0`); await settle(page, 15000); await sleep(500); await page.shot(`${OUT}/${T}-sector-E.jpg`, 85);
for (const id of ['L-16-0375', 'L-15-0200', 'U-06-0011', 'U-08-0007', 'L-16-0022']) { await ev(`window.__nx.enterSeat(window.__nx.store.indexOf('${id}')); 0`); await settle(page, 15000); await sleep(500); await page.shot(`${OUT}/${T}-seat-${id}.jpg`, 85); await ev(`window.__nx.exitSeat(); 0`); await settle(page); }
await ev(`window.__nx.nxCam.goHome({ instant: true }); 0`); await settle(page); await page.shot(`${OUT}/${T}-hero.jpg`, 85);
console.log('errors', JSON.stringify(errors()).slice(0, 300)); await page.close(); process.exit(0);
