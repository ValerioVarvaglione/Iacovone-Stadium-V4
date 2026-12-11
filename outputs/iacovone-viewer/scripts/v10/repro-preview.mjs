// Reproduce the owner's report: choose a seat on the map, press "Visuale" (preview) and check that the 3D seats load and the chosen seat is marked.
// Usage: node --experimental-websocket scripts/v10/repro-preview.mjs <baseUrl> <outPrefix> [mobile]
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs'; import { resolve } from 'node:path';
const [base, outArg, ...rest] = process.argv.slice(2); const mobile = rest.includes('mobile');
const page = await launch({ width: mobile ? 390 : 1440, height: mobile ? 844 : 900, dpr: mobile ? 2 : 1, mobile });
await page.send('Page.navigate', { url: `${base}${base.includes('?') ? '&' : '?'}intro=0` }); await waitLoaded(page); await sleep(2500);
await page.evaluate('window.__iacovone.skipIntro()');
const info = async () => page.evaluate(`(() => { const a = window.__iacovone, s = a.seats(); const st = a.state(); let near = 0, bodies = 0; try { bodies = s.bodies.length; for (const b of s.bodies) near += b.count ?? 0; } catch (e) {}
  return { step: st.step, view: st.view, seat: st.seat, detail: s.detail, levels: s.levelCounts, bodies, instanceCount: near, keys: Object.keys(s).slice(0, 30) }; })()`);
console.log('start', JSON.stringify(await info()));
await page.evaluate(`window.__iacovone.go('seats', { sector: 'west', view: 'map' })`); await sleep(5000);
console.log('map', JSON.stringify(await info()));
const seatId = await page.evaluate(`(() => { const s = window.__iacovone.seats().seats; const c = s.find(x => x.sector === 'west' && x.tier === 'lower' && x.row === 10) ?? s.find(x => x.sector === 'west'); return c ? c.id : null; })()`);
console.log('seat', seatId);
await page.evaluate(`(() => { const a = window.__iacovone; const seat = a.seats().seats.find(x => x.id === ${JSON.stringify(seatId)}); a.go('seats', { sector: seat.sector, view: 'preview', seat }); })()`); await sleep(6000);
console.log('preview', JSON.stringify(await info()));
await page.shot(resolve(outArg + '-preview.jpg'));
await sleep(4000); await page.shot(resolve(outArg + '-preview-late.jpg')); console.log('late', JSON.stringify(await info()));
await page.close();
