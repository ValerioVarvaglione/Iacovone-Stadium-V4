// R2 UX: persistence of a multiple selection across view changes, day/night, return to Esterno, stepper navigation (also mid-flight), reload; availability and ids never change.
// Usage: node --experimental-websocket scripts/v10/ux-r2-persistence.mjs <outdir> [--mobile] [--quality LOW|MEDIUM]
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const args = process.argv.slice(2), out = resolve(args[0]), mobile = args.includes('--mobile');
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const quality = opt('--quality', 'MEDIUM');
const url = `http://127.0.0.1:5199/?glb=exp-all&clad=P&env=v10&lp=low&int=v10&cam=fast&intro=0&quality=${quality}`;
await mkdir(out, { recursive: true });
const tag = `${mobile ? 'mobile' : 'desktop'}-${quality.toLowerCase()}`;
const page = await launch({ width: mobile ? 390 : 1440, height: mobile ? 844 : 900, dpr: mobile ? 2 : 1, mobile });
await page.send('Page.navigate', { url }); await waitLoaded(page); await sleep(2500);
await page.evaluate('window.__iacovone.skipIntro?.(); 0');
const SNAP = `(() => { const a = window.__iacovone, B = window.__booking, vis = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }, sel = a.scene.getObjectByName('SEAT_selection');
  const chips = [...document.querySelectorAll('#sel-chips [data-remove]')].map(c => c.dataset.remove);
  const all = a.seats().seats; let sum = 0; for (const s of all) sum += B.provider.statusOf(s.id).length;
  const cur = [...document.querySelectorAll('[data-step-btn]')].findIndex(b => b.getAttribute('aria-current') === 'step') + 1, eyebrow = document.querySelector('#sheet-eyebrow').textContent, pv = !document.querySelector('#preview-bar').hidden;
  return { stepperCurrent: cur, panelStep: Number((pv ? document.querySelector('#preview-eyebrow').textContent : eyebrow).match(/Passo ([0-9]) di 4/)?.[1]), progress: Number(document.querySelector('.sheet-progress').dataset.step), eyebrow: pv ? document.querySelector('#preview-eyebrow').textContent : eyebrow, bookingView: B.booking.view, step: a.state().step, view: a.state().view, tod: document.querySelector('#app').dataset.tod, selected: B.selection.ids(), chipsInFooter: chips, selMeshVisible: sel ? vis(sel) : null, selMeshCount: sel?.count ?? null,
    availability: B.provider.summary({}), seatCount: all.length, idsHash: all.length + ':' + all[0].id + ':' + all.at(-1).id + ':' + all[Math.floor(all.length / 2)].id }; })()`;
const t0Origin = await page.evaluate('performance.timeOrigin'); const rows = []; const wait = (js, ms) => page.evaluate(js).then(() => sleep(ms));
async function check(name, js, ms = 2500) {
  await wait(js, ms); let s = await page.evaluate(SNAP); for (let i = 0; i < 3 && (!s || s.error); i++) { console.log('snap error', JSON.stringify(s)?.slice(0, 200)); await waitLoaded(page).catch(() => {}); await sleep(2000); s = await page.evaluate(SNAP); } s.reloadedByDevServer = (await page.evaluate('performance.timeOrigin')) !== t0Origin; rows.push({ name, ...s });
  console.log(name.padEnd(46), s.step, s.view, s.tod, 'step', s.stepperCurrent, s.panelStep, s.bookingView, 'sel', s.selected.length, 'chips', s.chipsInFooter.length, 'mesh', s.selMeshVisible, s.selMeshCount);
}
await check('0 area Curva Nord (mappa)', `(() => { window.__iacovone.go('seats', { sector: 'north', bookingView: 'map' }); return 0; })()`, 3000);
const picked = await page.evaluate(`(() => { const sel = window.__booking.selection, P = window.__booking.provider, all = window.__iacovone.seats().seats, avail = (sec, tier) => all.filter(x => x.sector === sec && x.tier === tier && P.statusOf(x.id) === 'AVAILABLE');
  const n = avail('north', 'L'), w = avail('west', 'L'), e = avail('east', 'U'); const ids = [n[Math.floor(n.length * 0.3)], n[Math.floor(n.length * 0.3) + 1], n[Math.floor(n.length * 0.6)], w[Math.floor(w.length * 0.5)], e[Math.floor(e.length * 0.4)]].map(x => x.id); ids.forEach(id => sel.toggle(id)); return sel.ids(); })()`); await sleep(800);
console.log('selected', JSON.stringify(picked));
const base = await page.evaluate(SNAP); rows.push({ name: '1 selezione di 5 posti (3 settori)', ...base });
await check('2 cambio vista: Settore', `window.__iacovone.go('sector')`);
await check('3 Anello Tribuna Ovest', `window.__iacovone.go('sector', { sector: 'west' })`);
await check('4 notte', `document.querySelector('#tod').click()`, 4500);
await check('5 notte: Area Tribuna Est', `window.__iacovone.go('seats', { sector: 'east', bookingView: 'area' })`);
await check('6 notte: Anteprima di un posto scelto', `(() => { const a = window.__iacovone; a.go('seats', { sector: 'north', view: 'preview', seat: a.seats().byId.get(window.__booking.selection.ids()[0]) }); return 0; })()`, 3500);
await check('7 notte: ritorno alla mappa', `document.querySelector('#preview-back').click()`, 3000);
await check('8 giorno', `document.querySelector('#tod').click()`, 4500);
await check('9 ritorno all’Esterno', `window.__iacovone.go('explore')`, 3000);
// stepper navigation (desktop only: the header stepper is hidden under 900 px) including a click in the middle of a flight
if (!mobile) {
  await check('10 stepper: passo 2', `document.querySelector('[data-step-btn="sector"]').click()`);
  await check('11 stepper: settore Nord poi passo 4 (area già scelta → mappa)', `window.__iacovone.go('sector', { sector: 'north' }); setTimeout(() => document.querySelector('[data-step-btn="seats"]').click(), 1500); 0`, 4500);
  await wait(`document.querySelector('[data-step-btn="explore"]').click()`, 250);               // mid-flight redirect
  await check('12 stepper: passo 3 durante il volo verso Esterno', `document.querySelector('[data-step-btn="sector"]').click(); 0`, 3000);
}
await check('13 Esc: la selezione resta (5 posti)', `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`, 2000);
const ok = {
  selectionUnchanged: rows.slice(1).every(r => JSON.stringify(r.selected) === JSON.stringify(base.selected)),
  availabilityUnchanged: rows.every(r => JSON.stringify(r.availability) === JSON.stringify(rows[0].availability)),
  idsUnchanged: rows.every(r => r.idsHash === rows[0].idsHash),
  indicatorsInMapViews: rows.filter(r => r.view !== 'preview' && !r.name.startsWith('0 ')).every(r => r.selMeshVisible === true && r.selMeshCount === base.selected.length),
  stepperEqualsPanel: rows.every(r => r.stepperCurrent === r.panelStep && r.panelStep === r.progress),
  noIndicatorInPreview: rows.filter(r => r.view === 'preview').every(r => r.selMeshVisible === false),
};
console.log('OK', JSON.stringify(ok));
// reload: a demo without persistence by design (nothing is saved or reserved)
await page.send('Page.navigate', { url }); await waitLoaded(page); await sleep(2000);
const afterReload = await page.evaluate(`(() => ({ selected: window.__booking.selection.ids(), seatCount: window.__iacovone.seats().seats.length, firstId: window.__iacovone.seats().seats[0].id }))()`);
console.log('reload', JSON.stringify(afterReload));
await writeFile(`${out}/persistence-${tag}.json`, JSON.stringify({ ok, base: { selected: base.selected }, rows, afterReload }, null, 1));
await page.shot(`${out}/threejs__persistence-${tag}__fine.jpg`);
await page.close();
