// R2 BT-A: the scoreboard parts must follow the roof (hidden in sector mode, shown in explore) and setContent must redraw ONCE.
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const page = await launch({ port: 9743, width: 1000, height: 700, dpr: 1, mobile: false });
await page.send('Page.navigate', { url: `${process.argv[2]}&intro=0` }); await waitLoaded(page); await sleep(2500);
await page.evaluate('window.__iacovone.skipIntro()');
const q = `(() => { const s = window.__scoreboard, names = ['V10SB_display','V10SB_cabinet','V10SB_structure']; const st = {}; window.__iacovone.scene.traverse(o => { if (names.includes(o.name)) st[o.name] = { visible: o.visible, opacity: o.material.opacity }; }); return JSON.stringify({ api: !!s, st, ei: s && s.mesh.material.emissiveIntensity, redraws: s && s.redrawCount() }); })()`;
const log = [];
for (const step of ['explore', 'sector', 'explore']) {
  await page.evaluate(`window.__iacovone.go(${JSON.stringify(step)}, { instant: true })`); await page.evaluate('window.__iacovone.snap()'); await sleep(700);
  log.push(step + ' ' + await page.evaluate(q));
}
log.push('setContent same  ' + await page.evaluate('window.__scoreboard.setContent({ home: { score: 0 } })'));
log.push('setContent new   ' + await page.evaluate('window.__scoreboard.setContent({ home: { score: 2 }, away: { score: 1 }, clock: "67:12" })'));
log.push('after ' + await page.evaluate(q));
await page.evaluate('window.__iacovone.setTod(1)'); await sleep(300); log.push('night ' + await page.evaluate(q));
console.log(log.join('\n')); await page.close();
