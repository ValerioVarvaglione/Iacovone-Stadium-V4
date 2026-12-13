// Headless screenshots + interaction checks for the 2-D fallback demo. Usage: node scripts/next/fallback-shots.mjs [port=5431]   (server: node scripts/next/serve.mjs . 5431)
import { launch, sleep } from '../v9/cdp.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const port = process.argv[2] ?? 5431, OUT = new URL('../../../../docs/next-experience/nx3/fallback/', import.meta.url).pathname, URL_ = `http://127.0.0.1:${port}/scripts/next/fallback-demo.html`;
mkdirSync(OUT, { recursive: true });
const report = { errors: [], checks: {} };
async function session(name, { width, height, dpr, mobile }, run) {
  const page = await launch({ width, height, dpr, mobile }); await page.send('Page.navigate', { url: URL_ }); await sleep(2500);
  try { await run(page); } finally { const errs = page.events.filter(e => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).map(e => JSON.stringify(e.params).slice(0, 400)); report.errors.push(...errs.map(m => `${name}: ${m}`)); await page.close(); }
}
const tap = async (page, x, y, mobile) => { if (mobile) { await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(40); await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } else { await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await sleep(30); await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); } await sleep(350); };
// screen position of a seat on the canvas (uses the module's own view through window.fb.view)
const seatXY = (page, id) => page.evaluate(`(() => { const i = store.indexOf(${JSON.stringify(id)}), c = document.querySelector('.nx2d-canvas').getBoundingClientRect(), v = fb.view; return { x: c.left + c.width/2 + (store.z[i]-v.cz)*v.scale, y: c.top + c.height/2 - (store.x[i]-v.cx)*v.scale }; })()`);
const availableNear = (page, id) => page.evaluate(`(() => { let i = store.indexOf(${JSON.stringify(id)}); while (store.status[i] !== 0) i++; return store.ids[i]; })()`);

for (const dev of [{ name: 'phone-414x896', width: 414, height: 896, dpr: 2, mobile: true }, { name: 'desktop-1440x900', width: 1440, height: 900, dpr: 1, mobile: false }]) {
  await session(dev.name, dev, async page => {
    await page.shot(`${OUT}${dev.name}-01-initial.jpg`);
    // tap at low zoom: must zoom, not select
    const c = await page.evaluate(`(() => { const r = document.querySelector('.nx2d-canvas').getBoundingClientRect(); return { x: r.left + r.width * 0.30, y: r.top + r.height * 0.5 }; })()`);
    const before = await page.evaluate('fb.view.scale'); await tap(page, c.x, c.y, dev.mobile); await sleep(500);
    const after = await page.evaluate('fb.view.scale'); const selAfterZoomTap = await page.evaluate('selection.size');
    report.checks[`${dev.name} tap-at-fit zooms (no selection)`] = after > before * 2 && selAfterZoomTap === 0;
    // zoom more, then select 2 seats by tapping the canvas
    await page.evaluate(`fb.inspect(store.indexOf('L-10-0030'))`); await sleep(700);
    for (const base of ['L-10-0030', 'L-10-0031']) { const id = await availableNear(page, base); const p = await seatXY(page, id); await tap(page, p.x, p.y, dev.mobile); }
    report.checks[`${dev.name} canvas taps select seats`] = (await page.evaluate('selection.size')) >= 1;
    await page.shot(`${OUT}${dev.name}-02-zoom-selected.jpg`);
    // panel: scroll to seat list and screenshot
    await page.evaluate(`document.querySelector('.nx2d-panel').scrollTop = 0`); await sleep(150); await page.shot(`${OUT}${dev.name}-03-panel-top.jpg`);
    await page.evaluate(`document.querySelector('#nx2d1-sector').scrollIntoView(); document.querySelector('.nx2d-seats').scrollIntoView({block:'center'})`); await sleep(250); await page.shot(`${OUT}${dev.name}-04-panel-seats.jpg`);
    // keyboard: Tab into the seat group, arrows, Enter on a sold seat -> refusal announced
    const kb = await page.evaluate(`(async () => {
      const grp = document.querySelector('.nx2d-seats'), btns = [...grp.querySelectorAll('button')]; const out = {};
      out.buttons = btns.length; out.minTarget = Math.min(...btns.map(b => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height)));
      out.roving = btns.filter(b => b.tabIndex === 0).length; btns[0].focus(); grp.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); out.afterArrow = document.activeElement === btns[1];
      const sold = btns.find(b => b.classList.contains('nx2d-seat--sold')); if (sold) { sold.focus(); sold.click(); await new Promise(r => setTimeout(r, 100)); out.refusal = document.querySelector('[role=status]').textContent; out.soldDisabled = sold.getAttribute('aria-disabled'); }
      const free = btns.find(b => b.classList.contains('nx2d-seat--available')); const was = free.getAttribute('aria-pressed'); free.focus(); free.click(); await new Promise(r => setTimeout(r, 100)); out.pressedAfter = free.getAttribute('aria-pressed'); out.focusKept = document.activeElement === free; out.live = document.querySelector('[role=status]').textContent;
      out.totalText = document.querySelector('.nx2d-total').textContent; return out; })()`);
    report.checks[`${dev.name} keyboard/aria`] = kb;
    await page.shot(`${OUT}${dev.name}-05-after-keyboard.jpg`);
    // reach the limit (6) and check limit state + refusal
    await page.evaluate(`selection.clear(); let n = 0; for (let i = 0; n < 6; i += 3) if (store.status[i] === 0) { selection.toggle(i); n++; }`); await sleep(200);
    report.checks[`${dev.name} limit`] = await page.evaluate(`(() => { const b = [...document.querySelectorAll('.nx2d-seat--limit')][0]; return { limitSeats: document.querySelectorAll('.nx2d-seat--limit').length, disabled: b?.getAttribute('aria-disabled'), label: b?.getAttribute('aria-label') }; })()`);
    await page.evaluate(`document.querySelector('.nx2d-panel').scrollTop = 0; fb.view`); await sleep(200); await page.shot(`${OUT}${dev.name}-06-limit-panel.jpg`);
    await page.evaluate(`selection.clear(); document.querySelector('.nx2d-zoom--fit').click()`); await sleep(500); await page.shot(`${OUT}${dev.name}-07-reset.jpg`);
    // performance of the draw: 60 full redraws at fit zoom
    report.checks[`${dev.name} perf`] = await page.evaluate(`(async () => { const t0 = performance.now(); for (let k = 0; k < 30; k++) { document.querySelector('.nx2d-zoom:not(.nx2d-zoom--fit)').click(); await new Promise(r => requestAnimationFrame(r)); } return { ms_per_frame_incl_rAF: (performance.now() - t0) / 30 }; })()`);
  });
}
writeFileSync(`${OUT}report.json`, JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2));
