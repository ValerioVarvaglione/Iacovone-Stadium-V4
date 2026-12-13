// Real-input capture/flow test of the NX prototype: mouse (desktop) or touch (--mobile) events through CDP Input.* so the whole pointer pipeline is exercised.
// Usage: node --experimental-websocket scripts/next/capture-nx.mjs <outDir> [--mobile] [--query "seats=400"]
import { mkdir, writeFile } from 'node:fs/promises'; import { openNx, settle } from './nx-lib.mjs'; import { sleep } from '../v9/cdp.mjs';
const a = process.argv.slice(2), out = a[0], mobile = a.includes('--mobile'), query = a.includes('--query') ? a[a.indexOf('--query') + 1] : ''; await mkdir(out, { recursive: true });
const { page, errors, ready } = await openNx({ mobile, query, uncapped: false }); const log = { ready, mobile, steps: [] }; const T = mobile ? 'm' : 'd';
const shot = async name => { await sleep(350); await page.shot(`${out}/${T}-${name}.jpg`, 88); };
const evalj = e => page.evaluate(e);
const mouse = async (type, x, y, extra = {}) => page.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...extra });
const touch = async (type, pts) => page.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, id) => ({ x: p[0], y: p[1], id })) });
const tap = async (x, y) => { if (mobile) { await touch('touchStart', [[x, y]]); await sleep(60); await touch('touchEnd', []); } else { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y); await sleep(40); await mouse('mouseReleased', x, y); } };
const idx = await evalj(`(() => { const s = window.__nx.store; let i = s.indexOf('L-10-0030'); if (i < 0) i = Math.floor(s.count / 2); for (let n = 0; n < 400; n++) { const k = s.step(i, 1); if (s.status[i] === 0 && k >= 0 && s.status[k] === 0 && s.adjacent(i, k)) return i; i = k >= 0 ? k : i + 1; } return i; })()`); const seatId = await evalj(`window.__nx.store.ids[${idx}]`);
await shot('01-hero'); log.steps.push({ step: 'hero', info: await evalj('window.__nx.info()') });
await evalj(`window.__nx.focusSeat(${idx}, ${mobile ? 36 : 30})`); await settle(page); await shot('02-zoom-sector');
const p0 = await evalj(`window.__nx.project(${idx})`); log.steps.push({ step: 'zoom', seat: seatId, screen: p0, info: await evalj('window.__nx.info()') });
if (!mobile) { await mouse('mouseMoved', p0.x, p0.y); await sleep(250); await shot('03-hover'); log.steps.push({ step: 'hover', hover: await evalj('window.__nx.interaction.hover') }); }
await tap(p0.x, p0.y); await sleep(400); await shot('04-selected'); log.steps.push({ step: 'tap-select', selection: await evalj('window.__nx.selection.list().map(i => window.__nx.store.ids[i])'), expectedIndex: idx });
// adjacent seat tap
const adj = await evalj(`(() => { const s = window.__nx.store; for (const d of [1, -1]) { const k = s.step(${idx}, d); if (k >= 0 && s.status[k] === 0 && s.adjacent(${idx}, k)) return k; } return s.step(${idx}, 1); })()`); const p1 = await evalj(`window.__nx.project(${adj})`); await tap(p1.x, p1.y); await sleep(400); log.steps.push({ step: 'tap-adjacent', selection: await evalj('window.__nx.selection.list().map(i => window.__nx.store.ids[i])') }); await shot('05-two-seats');
// seat view
await evalj(`window.__nx.enterSeat(${idx})`); await settle(page, 15000); await shot('06-seat-view'); log.steps.push({ step: 'seat-view', view: await evalj('window.__nx.lastView'), info: await evalj('window.__nx.info()') });
await evalj('window.__nx.seatStep(0, 1)'); await settle(page, 8000); await shot('07-seat-next');
await evalj('window.__nx.exitSeat()'); await settle(page, 15000); await shot('08-back'); log.steps.push({ step: 'back', mode: await evalj('window.__nx.nxCam.mode'), selection: await evalj('window.__nx.selection.size') });
log.errors = errors(); await writeFile(`${out}/${T}-flow.json`, JSON.stringify(log, null, 2)); console.log(JSON.stringify({ errors: log.errors, steps: log.steps.map(s => ({ ...s, info: undefined, view: s.view })) }, null, 0).slice(0, 1800)); await page.close();
