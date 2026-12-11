// Owner's report: after "Visuale" (seat preview) the seats do not load and the chosen seat is not indicated. Sweep several seats; record LOD counts and capture.
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs'; import { resolve } from 'node:path';
const [base, outArg, ...rest] = process.argv.slice(2); const mobile = rest.includes('mobile');
const page = await launch({ width: mobile ? 390 : 1440, height: mobile ? 844 : 900, dpr: mobile ? 2 : 1, mobile });
await page.send('Page.navigate', { url: `${base}${base.includes('?') ? '&' : '?'}intro=0` }); await waitLoaded(page); await sleep(2500);
await page.evaluate('window.__iacovone.skipIntro()');
const picks = await page.evaluate(`(() => { const s = window.__iacovone.seats().seats, out = [];
  const secs = [...new Set(s.map(x => x.sector))], tiers = [...new Set(s.map(x => x.tier))]; console.log(secs, tiers);
  for (const sec of secs) for (const tier of tiers) { const c = s.filter(x => x.sector === sec && x.tier === tier); if (c.length) out.push(c[Math.floor(c.length * 0.37)].id); } return out; })()`);
console.log('picks', picks.join(' '));
for (const id of picks) {
  await page.evaluate(`(() => { const a = window.__iacovone; const seat = a.seats().byId.get(${JSON.stringify(id)}); a.go('seats', { sector: seat.sector, view: 'map' }); })()`); await sleep(3500);
  await page.evaluate(`(() => { const a = window.__iacovone; const seat = a.seats().byId.get(${JSON.stringify(id)}); a.go('seats', { sector: seat.sector, view: 'preview', seat }); })()`); await sleep(5000);
  const r = await page.evaluate(`(() => { const a = window.__iacovone, s = a.seats(); const m = s.marker; const cam = a.camera; let vis = 0; for (const b of s.bodies) if (b.visible && b.count) vis += b.count;
    return { state: a.state().view, levels: s.levelCounts, visibleInstances: vis, marker: m.visible, camY: +cam.position.y.toFixed(1), selVisible: a.scene.getObjectByName('SEAT_selection')?.visible }; })()`);
  console.log(id, JSON.stringify(r)); await page.shot(resolve(`${outArg}-${id}.jpg`));
}
await page.close();
