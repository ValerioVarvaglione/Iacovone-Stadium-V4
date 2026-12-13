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
// 3. last rows: eye NOT moved, mass hidden only for the preview, honest note
const L16 = await ev(`window.__nx.store.indexOf('L-16-0030')`); const eyeY = await ev(`window.__nx.nxCam.eyeOf(${L16}).position.y`); const floor = await ev(`window.__nx.store.floorY[${L16}]`);
await ev(`window.__nx.enterSeat(${L16}); 0`); await settle(page, 15000); const lv = await ev(`window.__nx.lastView`); const cam = await ev(`window.__nx.camera.position.y`);
ok('L-16-0030: eye stays at floor + 1.18 m (not moved forward)', Math.abs(eyeY - floor - 1.18) < 0.02 && Math.abs(cam - eyeY) < 0.05, `eye ${eyeY.toFixed(2)} floor ${floor.toFixed(2)} cam ${cam.toFixed(2)}`);
ok('L-16-0030: model mass flagged and hidden for preview only', lv.massHidden === true); const note = await ev(`document.querySelector('.nx-note')?.textContent ?? ''`); ok('note is honest and has no internal mesh name', /errore di modellazione/.test(note) && !/STRUCT_/.test(note), note.slice(0, 80));
await page.shot('/private/tmp/claude-501/pg/regress-l16.jpg'); await ev(`window.__nx.exitSeat(); 0`); await settle(page, 15000); const vis = await ev(`window.__nx.sight.filter(o => /stand_body/.test(o.name)).every(o => o.visible)`); ok('mass visible again after exit', vis);
// 4. back button leaves seat view
await ev(`window.__nx.enterSeat(${i}); 0`); await settle(page, 15000); await page.send('Runtime.evaluate', { expression: 'history.back()' }); await sleep(600); ok('browser Back exits the seat view', (await ev(`window.__nx.nxCam.mode`)) !== 'seat');
// 5. zoom near scoreboard floodlights does not white out
const U = await ev(`window.__nx.store.indexOf('U-08-0011')`); await ev(`window.__nx.nxCam.goHome({ instant: true }); window.__nx.focusSeat(${U}, 28); 0`); await settle(page, 15000); await page.shot('/private/tmp/claude-501/pg/regress-u08.jpg');
const white = await ev(`(() => { const c = document.getElementById('nx-canvas'); const nx = window.__nx; nx.render(); const gl = nx.renderer.getContext(); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; const px = new Uint8Array(4 * 64); let bright = 0; for (let k = 0; k < 64; k++) { gl.readPixels(Math.floor(((k % 8) + 0.5) / 8 * w), Math.floor((Math.floor(k / 8) + 0.5) / 8 * h), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px.subarray(k * 4, k * 4 + 4)); if (px[k * 4] > 235 && px[k * 4 + 1] > 235 && px[k * 4 + 2] > 235) bright++; } return bright; })()`); ok('zoom to U-08-0011: < 10 % of sampled pixels blown out', white <= 6, `${white}/64`);
// 6. unavailable seat cannot be chosen; limit 6
const sold = await ev(`(() => { const s = window.__nx.store; for (let k = 0; k < s.count; k++) if (s.status[k] === 1) return k; return -1; })()`); const r = await ev(`window.__nx.selection.toggle(${sold}).ok`); ok('sold seat rejected', r === false);
await ev(`(() => { const nx = window.__nx; nx.selection.clear(); let n = 0; for (let k = 0; k < nx.store.count && n < 8; k++) if (nx.store.status[k] === 0) { nx.selection.toggle(k); n++; } })()`); ok('limit of 6 seats enforced', (await ev(`window.__nx.selection.size`)) === 6);
await ev(`window.__nx.selection.clear(); 0`);
ok('no console errors', errors().length === 0, JSON.stringify(errors()).slice(0, 200)); await page.close(); process.exit(res.every(x => x.pass) ? 0 : 1);
