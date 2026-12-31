import { openNx, settle } from '/Users/valerio/Desktop/Iacovone/02-Worktrees/Iacovone-Next/outputs/iacovone-viewer/scripts/next/nx-lib.mjs';
import { sleep } from '/Users/valerio/Desktop/Iacovone/02-Worktrees/Iacovone-Next/outputs/iacovone-viewer/scripts/v9/cdp.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const mobile = process.argv.includes('--mobile'); const T = mobile ? 'm' : 'd'; mkdirSync('/private/tmp/claude-501/pg/qa3r/f', { recursive: true });
const { page, errors } = await openNx({ uncapped: false, mobile }); const ev = e => page.evaluate(e); const log = [];
const mouse = (type, x, y, extra = {}) => page.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...extra });
const touch = (type, pts) => page.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
const tap = async (x, y) => { if (mobile) { await touch('touchStart', [[x, y]]); await sleep(60); await touch('touchEnd', []); } else { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y); await sleep(40); await mouse('mouseReleased', x, y); } await sleep(300); };
const btns = () => ev(`[...document.querySelectorAll('button, [role=button], a')].filter(b => b.offsetParent && getComputedStyle(b).visibility !== 'hidden').map(b => { const r = b.getBoundingClientRect(); return { t: (b.getAttribute('aria-label') || b.textContent).trim().replace(/\\s+/g, ' ').slice(0, 40), w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; })`);
const clickText = async (re) => { const b = (await btns()).find(b => new RegExp(re, 'i').test(b.t)); if (!b) return null; await tap(b.x, b.y); return b.t; };
const state = async name => { const s = await ev(`({ mode: window.__nx.nxCam.mode, sel: window.__nx.selection.list().map(i => window.__nx.store.ids[i]), url: location.href.replace(location.origin, ''), hist: history.length, dist: +window.__nx.camera.position.length().toFixed(1) })`); const b = await btns(); log.push({ step: name, ...s, buttons: b.map(x => `${x.t}[${x.w}x${x.h}]`).join(' · ') }); await page.shot(`/private/tmp/claude-501/pg/qa3r/f/${T}-${String(log.length).padStart(2, '0')}-${name}.jpg`, 80); console.log(name, JSON.stringify(s)); };
const W = mobile ? 414 : 1440, H = mobile ? 896 : 900;
await state('hero');
// progressive zoom by tapping on the target stand area (Tribuna Ovest centre, visible from hero) until a tap selects
const target = await ev(`(() => { const s = window.__nx.store; let i = s.indexOf('L-08-0360'); for (let n = 0; n < 300; n++, i++) { const k = s.step(i, 1); if (s.status[i] === 0 && k >= 0 && s.status[k] === 0 && s.adjacent(i, k)) return i; } return i; })()`); 
let taps = 0; for (; taps < 6; taps++) { const p = await ev(`window.__nx.project(${target})`); await tap(p.x, p.y); await settle(page, 12000); if ((await ev('window.__nx.selection.size')) > 0) break; await state('zoomtap' + taps); }
await state('after-taps-' + taps);
if ((await ev('window.__nx.selection.size')) === 0) { const p = await ev(`window.__nx.project(${target})`); await tap(p.x, p.y); await state('select-tap'); }
// open sheet
if (mobile) { const g = await ev(`(() => { const e = document.querySelector('.nx-grab'); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height]; })()`); log.push({ grab: g }); if (g) await tap(g[0], g[1]); await sleep(500); }
await state('sheet');
const add = await clickText('^Aggiungi|accanto'); await sleep(500); await state('add-adjacent:' + add);
const v = await clickText('Vedi dal posto'); await settle(page, 15000); await sleep(800); await state('seatview:' + v);
// ---- QA3: free look in seat view ----
const camS = () => ev(`(() => { const c = window.__nx.camera; const d = new window.__nx.THREE.Vector3(); c.getWorldDirection(d); return { pos: c.position.toArray().map(v => +v.toFixed(3)), dir: d.toArray().map(v => +v.toFixed(3)), fov: +c.fov.toFixed(1), yawDeg: +(Math.atan2(d.x, d.z) * 180 / Math.PI).toFixed(1), pitchDeg: +(Math.asin(d.y) * 180 / Math.PI).toFixed(1) }; })()`);
const dragI = async (x0, y0, x1, y1, steps = 20) => { if (mobile) { await touch('touchStart', [[x0, y0]]); for (let i = 1; i <= steps; i++) { await touch('touchMove', [[x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps]]); await sleep(16); } await touch('touchEnd', []); } else { await mouse('mouseMoved', x0, y0); await mouse('mousePressed', x0, y0); for (let i = 1; i <= steps; i++) { await mouse('mouseMoved', x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps, { buttons: 1 }); await sleep(16); } await mouse('mouseReleased', x1, y1); } await sleep(250); };
const look = { start: await camS() };
await dragI(W * 0.3, H * 0.45, W * 0.7, H * 0.45); look.dragRight = await camS(); await page.shot(`/private/tmp/claude-501/pg/qa3r/f/${T}-look-right.jpg`, 80);
for (let k = 0; k < 6; k++) await dragI(W * 0.1, H * 0.45, W * 0.9, H * 0.45, 12); look.dragFarLeft = await camS(); await page.shot(`/private/tmp/claude-501/pg/qa3r/f/${T}-look-limit-yaw.jpg`, 80);
for (let k = 0; k < 6; k++) await dragI(W * 0.5, H * 0.25, W * 0.5, H * 0.75, 12); look.dragFarDown = await camS(); await page.shot(`/private/tmp/claude-501/pg/qa3r/f/${T}-look-limit-pitch-up.jpg`, 80);
for (let k = 0; k < 8; k++) await dragI(W * 0.5, H * 0.75, W * 0.5, H * 0.2, 12); look.dragFarUp = await camS(); await page.shot(`/private/tmp/claude-501/pg/qa3r/f/${T}-look-limit-pitch-down.jpg`, 80);
look.selAfterDrags = await ev(`window.__nx.selection.list().length`);
if (mobile) { const pinch = async (cx, cy, d0, d1, steps) => { await touch('touchStart', [[cx - d0, cy], [cx + d0, cy]]); for (let i = 1; i <= steps; i++) { const d = d0 + (d1 - d0) * i / steps; await touch('touchMove', [[cx - d, cy], [cx + d, cy]]); await sleep(16); } await touch('touchEnd', []); await sleep(250); };
  await pinch(W / 2, H * 0.45, 40, 160, 20); look.pinchOut = await camS(); await pinch(W / 2, H * 0.45, 160, 20, 20); await pinch(W / 2, H * 0.45, 160, 20, 20); look.pinchIn = await camS(); }
else { for (let i = 0; i < 20; i++) { await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: W / 2, y: H / 2, deltaX: 0, deltaY: -120 }); await sleep(20); } await sleep(300); look.wheelIn = await camS(); for (let i = 0; i < 40; i++) { await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: W / 2, y: H / 2, deltaX: 0, deltaY: 120 }); await sleep(20); } await sleep(300); look.wheelOut = await camS(); }
await page.shot(`/private/tmp/claude-501/pg/qa3r/f/${T}-look-fov.jpg`, 80);
log.push({ look }); console.log('LOOK', JSON.stringify(look));

const nxt = await clickText('^›$|successivo|Posto dopo|destra'); await settle(page, 9000); await state('arrow-next:' + nxt); log.push({ afterSeatChange: await camS() }); console.log('AFTER-CHANGE', JSON.stringify(log.at(-1)));
const up = await clickText('fila più indietro'); await settle(page, 9000); await state('arrow-up:' + up);
const choose = await clickText('Scegli posto'); await sleep(400); await state('choose-in-seat:' + choose);
// browser back
await page.send('Runtime.evaluate', { expression: 'history.back()' }); await sleep(900); await settle(page, 15000); await state('history-back');
await clickText('riepilogo'); await sleep(600); await state('sheet-open'); log.push({ sheetText: await ev(`(document.querySelector('.nx-sheet')?.innerText ?? '').replace(/\\s+/g, ' ').slice(0, 500)`) }); const add2 = await clickText('Aggiungi|accanto|vicino'); await sleep(500); await state('add2:' + add2);
// confirm
const conf = await clickText('^Conferma'); await sleep(900); await state('confirm:' + conf);
const modalText = await ev(`[...document.querySelectorAll('[role=dialog], .nx-modal')].filter(e => e.offsetParent).map(e => e.innerText.replace(/\\s+/g, ' ')).join(' | ').slice(0, 600)`); log.push({ modalText });
const close = await clickText('Chiudi|Annulla|Torna|OK'); await sleep(500); await state('modal-close:' + close);
// reload and check restore
const before = await ev(`window.__nx.selection.list().map(i => window.__nx.store.ids[i])`);
await page.send('Page.reload'); const t0 = Date.now(); while (Date.now() - t0 < 60000) { if (await ev('window.__nx?.ready === true')) break; await sleep(250); } await sleep(1500);
const after = await ev(`window.__nx.selection.list().map(i => window.__nx.store.ids[i])`); log.push({ reload: { before, after } }); await state('after-reload');
// keyboard (desktop): Tab order
if (!mobile) { const tabs = []; for (let k = 0; k < 14; k++) { await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await sleep(80); tabs.push(await ev(`(() => { const e = document.activeElement; return e ? (e.tagName + ':' + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30)) : null; })()`)); } log.push({ tabs }); await state('after-tabs'); }
log.push({ errors: errors() }); writeFileSync(`/private/tmp/claude-501/pg/qa3r/flow-${T}.json`, JSON.stringify(log, null, 1)); await page.close(); process.exit(0);
