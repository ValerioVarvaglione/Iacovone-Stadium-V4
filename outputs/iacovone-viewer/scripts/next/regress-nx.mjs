// Regression checks for defects found by the independent QA of checkpoint 1 (and basic flows). Real mouse input via CDP. Exit code 1 on failure.
import { openNx, settle } from './nx-lib.mjs'; import { sleep } from '../v9/cdp.mjs';
const res = []; const ok = (name, cond, info = '') => { res.push({ name, pass: !!cond, info }); console.log(cond ? 'PASS' : 'FAIL', name, info); };
const { page, errors } = await openNx({ uncapped: false }); const ev = e => page.evaluate(e);
// 1. seat numbering consistent between 3D label and 2D speech
const i = await ev(`window.__nx.store.indexOf('L-10-0030')`); const lab3d = await ev(`window.__nx.shell.seatName(${i})`);
await ev(`window.__nx.openFallback()`); await sleep(1500); await ev(`window.__nx.selection.toggle(${i}); 0`); await sleep(400); const txt2d = await ev(`document.querySelector('.nx2d-host')?.innerText ?? ''`);
const n3 = lab3d.match(/posto (\d+)/)?.[1]; ok('seat number equal in 3D label and 2D panel', n3 === '30' && new RegExp(`posto ${n3}\\b`, 'i').test(txt2d), `3D="${lab3d}"`);
await ev(`window.__nx.selection.clear(); 0`);
// 2. persistence across reload
await ev(`window.__nx.selection.toggle(${i}); window.__nx.selection.toggle(window.__nx.store.nearInRow(${i}, 1)); 0`); const before = await ev(`window.__nx.selection.size`);
await page.send('Page.reload'); const t0 = Date.now(); while (Date.now() - t0 < 60000) { if (await ev('window.__nx?.ready === true')) break; await sleep(250); } await sleep(800);
const after = await ev(`window.__nx.selection.size`); ok('selection persists after reload', before > 0 && after === before, `${before} -> ${after}`);
const flagged = await ev(`(() => { const nx = window.__nx; return nx.selection.list().every(k => (nx.instances.flagsOf(k) & 2); })()`); ok('restored seats are highlighted in 3D', flagged);
await ev(`window.__nx.selection.clear(); 0`);
// 3. last rows (corrected Blender geometry): eye not moved, no mass flagged, no blocked sight lines
const L16 = await ev(`window.__nx.store.indexOf('L-16-0030')`); const eyeY = await ev(`window.__nx.nxCam.eyeOf(${L16}).position.y`); const floor = await ev(`window.__nx.store.floorY[${L16}]`);
await ev(`window.__nx.enterSeat(${L16}); 0`); await settle(page, 15000); const lv = await ev(`window.__nx.lastView`); const cam = await ev(`window.__nx.camera.position.y`);
ok('L-16-0030: eye stays at floor + 1.18 m (not moved)', Math.abs(eyeY - floor - 1.18) < 0.02 && Math.abs(cam - eyeY) < 0.05, `eye ${eyeY.toFixed(2)} floor ${floor.toFixed(2)} cam ${cam.toFixed(2)}`);
ok('L-16-0030: no structural blockage after the Blender fix (the far tunnel may hide < 5 % of the pitch)', lv.pitch < 0.05 && !lv.near && !/STRUCT_|stand_body|mezzanine|wedge/.test(lv.blocker), JSON.stringify(lv)); await page.shot('/private/tmp/claude-501/pg/regress-l16.jpg'); await ev(`window.__nx.exitSeat(); 0`); await settle(page, 15000);
// 4. back button leaves seat view
await ev(`window.__nx.enterSeat(${i}); 0`); await settle(page, 15000); await page.send('Runtime.evaluate', { expression: 'history.back()' }); await sleep(600); ok('browser Back exits the seat view', (await ev(`window.__nx.nxCam.mode`)) !== 'seat');
// 5. zoom near scoreboard floodlights does not white out
const U = await ev(`window.__nx.store.indexOf('U-08-0011')`); await ev(`window.__nx.nxCam.goHome({ instant: true }); window.__nx.focusSeat(${U}, 28); 0`); await settle(page, 15000); await page.shot('/private/tmp/claude-501/pg/regress-u08.jpg');
const white = await ev(`(() => { const c = document.getElementById('nx-canvas'); const nx = window.__nx; nx.render(); const gl = nx.renderer.getContext(); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; const px = new Uint8Array(4 * 64); let bright = 0; for (let k = 0; k < 64; k++) { gl.readPixels(Math.floor(((k % 8) + 0.5) / 8 * w), Math.floor((Math.floor(k / 8) + 0.5) / 8 * h), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px.subarray(k * 4, k * 4 + 4)); if (px[k * 4] > 235 && px[k * 4 + 1] > 235 && px[k * 4 + 2] > 235) bright++; } return bright; })()`); ok('zoom to U-08-0011: < 10 % of sampled pixels blown out', white <= 6, `${white}/64`);
// 6. unavailable seat cannot be chosen; limit 6
const sold = await ev(`(() => { const s = window.__nx.store; for (let k = 0; k < s.count; k++) if (s.status[k] === 1) return k; return -1; })()`); const r = await ev(`window.__nx.selection.toggle(${sold}).ok`); ok('sold seat rejected', r === false);
await ev(`(() => { const nx = window.__nx; nx.selection.clear(); let n = 0; for (let k = 0; k < nx.store.count && n < 8; k++) if (nx.store.status[k] === 0) { nx.selection.toggle(k); n++; } })()`); ok('limit of 6 seats enforced', (await ev(`window.__nx.selection.size`)) === 6);
await ev(`window.__nx.selection.clear(); 0`);

// ── cases from the fourth QA ──
const mouse = (type, x, y, extra = {}) => page.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !extra.buttons ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...extra });
const click = async (x, y) => { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y); await sleep(30); await mouse('mouseReleased', x, y); await sleep(250); };
const drag = async (from, to, extra = {}) => { await mouse('mouseMoved', ...from); await mouse('mousePressed', ...from, extra); for (let k = 1; k <= 8; k++) await mouse('mouseMoved', from[0] + (to[0] - from[0]) * k / 8, from[1] + (to[1] - from[1]) * k / 8, { buttons: 1, ...extra }); await mouse('mouseReleased', ...to, extra); await sleep(300); };
const center = sel => ev(`(() => { const r = [...document.querySelectorAll(${JSON.stringify(sel)})].at(-1).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
const home = async () => { await ev(`if (window.__nx.nxCam.mode === 'seat') window.__nx.exitSeat(); 0`); await settle(page, 15000); await ev(`window.__nx.selection.clear(); window.__nx.nxCam.goHome({ instant: true }); 0`); await settle(page); };
const t1 = Date.now(); while (Date.now() - t1 < 60000) { if (await ev('window.__nx.partsDone && window.__nx.bvh.done')) break; await sleep(250); }
await home();
// roof supports moved behind the last row (scripts/next/move-masts.mjs): the seat that had one right in front of it sees the pitch
await ev(`window.__nx.selection.clear(); window.__nx.tapSeat(window.__nx.store.indexOf('U-11-0240')); 0`); await sleep(3000);
const clear = await ev(`JSON.stringify(window.__nx.analyzeView(window.__nx.store.indexOf('U-11-0240')))`).then(JSON.parse);
ok('U-11-0240: no roof support in the way, no warning', clear.pitch < 0.05 && !/truss_masts/.test(`${clear.blocker} ${clear.pitchBlocker} ${clear.coverBlocker}`) && !/⚠/.test(await ev(`document.querySelector('.nx-sheet').textContent`)), JSON.stringify(clear));
await home();
// 7-8. obstructions the old measure missed: scoreboard and player tunnel, with a warning that stays until confirmation
for (const [id, word] of [['U-05-0011', 'tabellone'], ['L-01-0072', 'tunnel']]) {
  await ev(`window.__nx.selection.clear(); window.__nx.tapSeat(window.__nx.store.indexOf('${id}')); 0`); await sleep(7000);
  const sheet = await ev(`document.querySelector('.nx-sheet').textContent`); ok(`${id}: warning (${word}) still in the order sheet after 7 s`, new RegExp(`⚠ Campo coperto ~\\d+ % \\(${word}\\)`).test(sheet), sheet.slice(0, 110));
  await ev(`[...document.querySelectorAll('.nx-sheet button')].find(b => b.textContent === 'Conferma').click(); 0`); await sleep(300);
  ok(`${id}: warning repeated in the order summary`, await ev(`/⚠ Campo coperto/.test(document.querySelector('.nx-modal.on')?.textContent ?? '')`));
  await ev(`[...document.querySelectorAll('.nx-modal button')].find(b => b.textContent === 'Modifica').click(); window.__nx.enterSeat(window.__nx.store.indexOf('${id}')); 0`); await settle(page, 15000);
  const note = await ev(`document.querySelector('.nx-note').textContent`); ok(`${id}: seat view names the obstruction`, note.includes(word) && /campo (inquadrato )?è coperto/.test(note), note);
  await home();
}
// 9. look-drag released over a button, marquee released over the sheet: taps keep working
const target = await ev(`(() => { const s = window.__nx.store; for (let k = s.indexOf('L-08-0040'); ; k++) if (!s.status[k]) return k; })()`);
const tapTarget = async () => { await home(); await ev(`window.__nx.focusSeat(${target}, 28); 0`); await settle(page); const p = await ev(`window.__nx.project(${target})`); await click(p.x, p.y); return ev('window.__nx.selection.size'); };
ok('baseline: a tap on a visible seat selects it', (await tapTarget()) === 1);
await ev(`window.__nx.enterSeat(${i}); 0`); await settle(page, 15000); await drag([700, 500], await center('.nx-seatbar button'));
ok('after a look-drag released on a button, taps still select', (await tapTarget()) === 1);
await ev(`window.__nx.tapSeat(${i}); 0`); await sleep(500); const sh = await ev(`(() => { const r = document.querySelector('.nx-sheet').getBoundingClientRect(); return [r.x + 60, r.y + 30]; })()`); await drag([300, 300], sh, { modifiers: 8 });
ok('marquee released on the sheet: camera controls are back', await ev('window.__nx.nxCam.controls.enabled'));
ok('after a marquee released on the sheet, taps still select', (await tapTarget()) === 1);
// 10. a flight into a seat interrupted by click, wheel or key never leaves the camera outside
for (const [name, act] of [['click', () => click(720, 420)], ['wheel', () => page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 720, y: 420, deltaX: 0, deltaY: 120 })], ['key', async () => { for (const type of ['keyDown', 'keyUp']) await page.send('Input.dispatchKeyEvent', { type, key: 'Shift', code: 'ShiftLeft' }); }]]) {
  await home(); await ev(`window.__nx.enterSeat(${i}); 0`); await sleep(250); const flying = await ev('window.__nx.nxCam.flying'); await act(); await sleep(500);
  const dist = await ev(`window.__nx.camera.position.distanceTo(window.__nx.nxCam.eyeOf(${i}).position)`); ok(`flight interrupted by ${name}: camera is at the seat`, flying && dist < 0.1 && (await ev('window.__nx.nxCam.mode')) === 'seat', `flying=${flying} distance ${dist.toFixed(2)} m`);
}
// 11. seats seen through the faded roof can be chosen; the roof and the back screen follow what is drawn
await home(); await ev(`window.__nx.focusSeat(window.__nx.store.indexOf('U-08-0011'), 28); 0`); await settle(page); await sleep(500);
const roofed = await ev(`(() => { const nx = window.__nx, s = nx.store, u = s.indexOf('U-08-0011'); let k = u; for (let d = 0; d < 40 && s.status[k]; d++) k = u + d; return { k, p: nx.project(k), names: nx.occluders.map(o => o.name) }; })()`);
await click(roofed.p.x, roofed.p.y); ok('U-08-0011 area: a seat visible through the faded roof is selectable', (await ev('window.__nx.selection.size')) === 1);
ok('tap blockers: faded roof out, back screen and tunnel in', !roofed.names.some(n => /ROOF_V10_membrane|roof_underside/.test(n)) && roofed.names.some(n => /back_screen/.test(n)) && roofed.names.some(n => /tunnel/.test(n)));
// 12. marquee messages
await home(); await ev(`(() => { const nx = window.__nx; let n = 0; for (let k = 0; n < 6; k++) if (!nx.store.status[k]) { nx.selection.toggle(k); n++; } })(); 0`); await drag([400, 400], [900, 650], { modifiers: 8 });
const full = await ev(`document.querySelector('.nx-toast').textContent`); ok('marquee with a full order says the limit, not "no free seats"', /massimo/i.test(full) && !/Nessun/.test(full), full);
await home(); await ev(`window.__nx.focusSeat(${target}, 30); 0`); await settle(page); await drag([420, 260], [1020, 640], { modifiers: 8 });
const added = await ev(`[window.__nx.selection.size, document.querySelector('.nx-toast').textContent]`); ok('marquee fills the order and says so', added[0] === 6 && /6 posti aggiunti · massimo 6/.test(added[1]), added.join(' | '));
await home();
// 13. choosing right after load does not freeze the page (BVH finished on demand)
await ev('window.__oldPage = true; 0'); await page.send('Page.reload'); const t2 = Date.now(); while (Date.now() - t2 < 60000) { if (await ev('!window.__oldPage && window.__nx?.ready === true')) break; await sleep(100); }
const early = await ev(`(() => { const nx = window.__nx; const t = performance.now(); nx.selection.clear(); nx.tapSeat(nx.store.indexOf('L-01-0072')); return { ms: performance.now() - t, bvhDone: nx.bvh.done }; })()`);
ok('first selection right after load takes < 300 ms', early?.ms < 300, early?.ms != null ? `${early.ms.toFixed(0)} ms` : JSON.stringify(early));
await ev(`window.__nx.selection.clear(); 0`);
ok('no console errors', errors().length === 0, JSON.stringify(errors()).slice(0, 200)); await page.close(); process.exit(res.every(x => x.pass) ? 0 : 1);
