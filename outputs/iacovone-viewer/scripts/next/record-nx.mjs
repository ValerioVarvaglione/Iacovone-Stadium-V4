// Records an interaction session of the NX prototype as a real video: CDP screencast frames (with timestamps) → ffmpeg (variable frame durations).
// Input is injected with CDP Input.* (mouse/wheel/touch) so the real pointer pipeline is what is shown. Usage: node --experimental-websocket scripts/next/record-nx.mjs <outDir> [--mobile] [--base http://127.0.0.1:5440/index-next.html]
import { mkdir, writeFile, rm } from 'node:fs/promises'; import { resolve } from 'node:path'; import { spawnSync } from 'node:child_process'; import { openNx, settle } from './nx-lib.mjs'; import { sleep } from '../v9/cdp.mjs';
const a = process.argv.slice(2), out = resolve(a[0]), mobile = a.includes('--mobile'); await mkdir(out, { recursive: true }); const T = mobile ? 'mobile' : 'desktop';
const { page, errors, ready } = await openNx({ mobile, uncapped: false, query: '' }); if (!ready) throw new Error('not ready');
const frames = []; const fdir = `${out}/.frames-${T}`; await rm(fdir, { recursive: true, force: true }); await mkdir(fdir, { recursive: true });
let n = 0, pendingAck = []; const onEv = async () => { for (const e of page.events.splice(0)) if (e.method === 'Page.screencastFrame') { const f = `${fdir}/f${String(n++).padStart(5, '0')}.jpg`; frames.push({ f, t: e.params.metadata.timestamp }); await writeFile(f, Buffer.from(e.params.data, 'base64')); page.send('Page.screencastFrameAck', { sessionId: e.params.sessionId }); } };
const pump = setInterval(onEv, 40);
await page.send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame: 1 });
const mouse = (type, x, y, extra = {}) => page.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...extra });
const touch = (type, pts) => page.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
const tap = async (x, y) => { if (mobile) { await touch('touchStart', [[x, y]]); await sleep(60); await touch('touchEnd', []); } else { await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y); await sleep(50); await mouse('mouseReleased', x, y); } };
const drag = async (x0, y0, x1, y1, steps = 24) => { if (mobile) { await touch('touchStart', [[x0, y0]]); for (let i = 1; i <= steps; i++) { await touch('touchMove', [[x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps]]); await sleep(16); } await touch('touchEnd', []); } else { await mouse('mouseMoved', x0, y0); await mouse('mousePressed', x0, y0); for (let i = 1; i <= steps; i++) { await mouse('mouseMoved', x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps, { buttons: 1 }); await sleep(16); } await mouse('mouseReleased', x1, y1); } };
const wheel = async (x, y, dy, count = 12) => { for (let i = 0; i < count; i++) { await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy }); await sleep(30); } };
const clickText = async txt => { const r = await page.evaluate(`(() => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && b.textContent.trim().startsWith(${JSON.stringify(txt)})); if (!b) return null; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); if (r) await tap(r[0], r[1]); return !!r; };
const [W, H] = mobile ? [414, 896] : [1440, 900]; const idx = await page.evaluate(`(() => { const s = window.__nx.store; let i = s.indexOf('L-10-0030'); for (let n = 0; n < 400; n++) { const k = s.step(i, 1); if (s.status[i] === 0 && k >= 0 && s.status[k] === 0 && s.adjacent(i, k)) return i; i = k >= 0 ? k : i + 1; } return i; })()`); const log = [];
const step = async (name, fn) => { log.push({ step: name, at: Date.now() }); await fn(); };
await sleep(1500);
await step('orbit drag', async () => { await drag(W * 0.35, H * 0.55, W * 0.62, H * 0.5); await sleep(900); });
await step('home', async () => { await clickText('Vista iniziale'); await sleep(1800); });
await step('zoom to sector (programmatic focus = what zoom-hint tap does)', async () => { await page.evaluate(`window.__nx.focusSeat(${idx}, 34)`); await settle(page); await sleep(500); });
await step('hover + select a seat', async () => { const p = await page.evaluate(`window.__nx.project(${idx})`); if (!mobile) { await mouse('mouseMoved', p.x - 80, p.y); await mouse('mouseMoved', p.x, p.y); await sleep(500); } await tap(p.x, p.y); await sleep(900); });
await step('open sheet + add adjacent seat', async () => { await page.evaluate(`document.querySelector('.nx-grab')?.click()`); await sleep(700); await clickText('Aggiungi'); await sleep(1000); });
await step('seat view', async () => { await clickText('Vedi dal posto'); await settle(page, 15000); await sleep(1200); });
await step('seat change', async () => { await page.evaluate('window.__nx.seatStep(0, 1)'); await settle(page, 9000); await sleep(800); await page.evaluate('window.__nx.seatStep(1, 0)'); await settle(page, 9000); await sleep(900); });
await step('exit (reverse path)', async () => { await clickText('Esci'); await settle(page, 15000); await sleep(1500); });
await step('2D map', async () => { await clickText('Pianta 2D'); await sleep(1800); });
clearInterval(pump); await onEv(); await page.send('Page.stopScreencast'); await sleep(200); await onEv();
// ffmpeg concat with real durations
const list = frames.map((fr, i) => `file '${fr.f}'\nduration ${Math.max(0.016, ((frames[i + 1]?.t ?? fr.t + 0.04) - fr.t)).toFixed(4)}`).join('\n') + `\nfile '${frames.at(-1).f}'\n`; await writeFile(`${fdir}/list.txt`, list);
const vf = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${fdir}/list.txt`, '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '24', '-movflags', '+faststart', `${out}/nx-${T}.mp4`]);
console.log(JSON.stringify({ frames: frames.length, seconds: +(frames.at(-1).t - frames[0].t).toFixed(1), ffmpeg: vf.status, errors: errors(), steps: log.map(s => s.step) })); if (vf.status === 0) await rm(fdir, { recursive: true, force: true }); else console.error(String(vf.stderr)); await page.close();
