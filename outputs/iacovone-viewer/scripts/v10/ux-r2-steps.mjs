// R2 UX: stepper (header) versus panel in every phase Esterno → Settore → Anello → Area → Posti → Anteprima. Desktop 1440x900 and emulated mobile 390x844.
// Usage: node --experimental-websocket scripts/v10/ux-r2-steps.mjs <outdir> [--mobile] [--quality LOW|MEDIUM] [--url base]
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const args = process.argv.slice(2), out = resolve(args[0]), mobile = args.includes('--mobile');
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const base = opt('--url', 'http://127.0.0.1:5199/'), quality = opt('--quality', 'MEDIUM');
const url = `${base}?glb=exp-all&clad=P&env=v10&lp=low&int=v10&cam=fast&intro=0&quality=${quality}`;
await mkdir(out, { recursive: true });
const tag = mobile ? 'mobile' : 'desktop';
const page = await launch({ width: mobile ? 390 : 1440, height: mobile ? 844 : 900, dpr: mobile ? 2 : 1, mobile });
await page.send('Page.navigate', { url }); await waitLoaded(page); await sleep(2500);
await page.evaluate('window.__iacovone.skipIntro?.(); 0');
const DOM = `(() => { const q = s => document.querySelector(s), vis = e => e && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0;
  const stepper = [...document.querySelectorAll('[data-step-btn]')].map(b => ({ key: b.dataset.stepBtn, n: b.querySelector('b')?.textContent, label: b.querySelector('span')?.textContent, current: b.getAttribute('aria-current'), done: b.dataset.done ?? null, visible: vis(b) }));
  const progress = q('.sheet-progress');
  const pv = q('#preview-bar');
  return { app: { step: q('#app').dataset.step, view: q('#app').dataset.view }, stepper, eyebrow: q('#sheet-eyebrow').textContent, title: q('#sheet-title').textContent, sheetHidden: q('#sheet').hidden || getComputedStyle(q('#sheet')).display === 'none' || q('#sheet').hasAttribute('data-hidden'),
    progressStep: progress?.dataset.step, progressFilled: [...progress.children].filter(i => getComputedStyle(i).backgroundColor === getComputedStyle(document.documentElement).getPropertyValue('--color-identity')).length, pane: [...document.querySelectorAll('#sheet [data-pane]')].filter(p => !p.hidden).map(p => p.dataset.pane),
    previewBar: pv && !pv.hidden ? { eyebrow: q('#preview-eyebrow')?.textContent ?? null, id: q('#preview-id').textContent, meta: q('#preview-meta').textContent } : null,
    state: window.__iacovone.state() }; })()`;
const rows = [];
async function phase(name, js, wait = 2200) {
  if (js) await page.evaluate(js); await sleep(wait);
  const dom = await page.evaluate(DOM); rows.push({ phase: name, ...dom });
  await page.shot(`${out}/threejs__ux-${tag}-${quality.toLowerCase()}__${name}.jpg`);
  console.log(name, JSON.stringify({ eyebrow: dom.eyebrow, title: dom.title, stepper: dom.stepper.map(s => `${s.n}${s.current ? '*' : ''}${s.done ? '✓' : ''}`).join(' '), prog: dom.progressStep }));
}
await phase('01-esterno', `window.__iacovone.go('explore',{instant:true}); 0`);
await phase('02-settore-scelta', `window.__iacovone.go('sector'); 0`);
await phase('03-anello', `window.__iacovone.go('sector',{sector:'north'}); 0`);
await phase('04-area', `window.__iacovone.go('seats',{sector:'north'}); 0`);
await phase('05-posti', `(() => { const b = window.__booking.booking; b.setView('map'); return 0; })()`, 2200);
await phase('06-posti-selezionati', `(() => { const sel = window.__booking.selection, a = window.__iacovone.seats(); const ids = [...window.__booking.booking.state.area.seatIds].filter(id => window.__booking.provider.statusOf(id) === 'AVAILABLE').slice(40, 44); ids.forEach(id => sel.toggle(id)); return 0; })()`, 1500);
await phase('07-anteprima', `(() => { const a = window.__iacovone, id = window.__booking.selection.ids()[1]; a.go('seats', { sector: 'north', view: 'preview', seat: a.seats().byId.get(id) }); return 0; })()`, 3500);
await phase('08-ritorno-mappa', `(() => { window.__iacovone.go('seats', { sector: 'north', view: 'map' }); return 0; })()`, 2500);
await writeFile(`${out}/ux-steps-${tag}-${quality.toLowerCase()}.json`, JSON.stringify(rows, null, 1));
await page.close();
