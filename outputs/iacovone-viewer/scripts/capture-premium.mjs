// Captures the premium mobile + brand UI with headless Chrome (CDP): stills of the whole journey on several viewports and a frame-by-frame
// recording of the selection path (explore → sector → seats → preview → summary → done) driven through the real UI (taps, not API calls).
//
// Usage: node --experimental-websocket scripts/capture-premium.mjs <baseUrl> <outDir> [--only=phone,desktop] [--no-video]
// Needs the build served (Avvia-Iacovone-Premium-Brand.command), Google Chrome and, for the video, ffmpeg.
//
// HONESTY NOTE: this is headless Chrome with software WebGL (SwiftShader) and emulated device metrics / touch input. It shows layout and behaviour.
// It is NOT a measurement on a real iPhone or Android phone, and its frame times say nothing about real-device performance.
import { spawn, execFileSync } from 'node:child_process';
import { mkdir, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const flags = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const [base = 'http://127.0.0.1:8768/', outArg = 'docs/premium/screens/after'] = args.filter(a => !a.startsWith('--'));
const out = resolve(outArg);
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9344;
const sleep = ms => new Promise(r => setTimeout(r, ms));
await mkdir(out, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), 'iacovone-premium-'));
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
let targets;
for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.length) break; } catch { /* wait */ } await sleep(250); }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map(); const consoleErrors = [];
ws.addEventListener('message', ({ data }) => {
  const m = JSON.parse(data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') consoleErrors.push(m.params.exceptionDetails.text + ' ' + (m.params.exceptionDetails.exception?.description ?? ''));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
});
const send = (method, params = {}) => new Promise(resolve => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const evaluate = async expression => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send('Runtime.enable');

const DEVICES = {
  phone:   { label: 'iphone-390x844', width: 390, height: 844, mobile: true, dpr: 2 },
  small:   { label: 'small-360x800', width: 360, height: 800, mobile: true, dpr: 2 },
  large:   { label: 'large-430x932', width: 430, height: 932, mobile: true, dpr: 2 },
  tablet:  { label: 'tablet-820x1180', width: 820, height: 1180, mobile: true, dpr: 1.5 },
  desktop: { label: 'desktop-1440x900', width: 1440, height: 900, mobile: false, dpr: 1 },
};
const only = (flags.only ?? 'phone,small,large,tablet,desktop').split(',');

async function open(device, query = 'intro=0') {
  await send('Emulation.setDeviceMetricsOverride', { width: device.width, height: device.height, deviceScaleFactor: device.dpr, mobile: device.mobile });
  await send('Emulation.setTouchEmulationEnabled', { enabled: device.mobile, maxTouchPoints: device.mobile ? 5 : 0 });
  await send('Page.navigate', { url: `${base}?${query}` });
  await sleep(800);
  for (let i = 0; i < 160 && !(await evaluate('Boolean(window.__iacovone && window.__iacovone.state().loaded)')); i++) await sleep(500);
  await sleep(1800);
}
const rect = selector => evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; })()`);
async function tapAt(device, x, y) {
  if (device.mobile) {
    await send('Input.synthesizeTapGesture', { x, y, gestureSourceType: 'touch' });   // a real touch tap: pointerType "touch", then a click
  } else {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  }
}
async function tap(device, selector) {
  const r = await rect(selector);
  if (!r) throw new Error(`not found: ${selector}`);
  await tapAt(device, r.x, r.y);
}
/** An available seat that is fully inside the seat-map viewport, nearest to its centre. */
const availableSeatRect = () => evaluate(`(() => {
  const host = document.querySelector('#seatmap').getBoundingClientRect();
  let best = null;
  for (const e of document.querySelectorAll('#seatmap rect.c.a')) {
    const r = e.getBoundingClientRect();
    if (r.x < host.x + 40 || r.right > host.right - 50 || r.y < host.y + 30 || r.bottom > host.bottom - 20) continue;
    const d = Math.hypot(r.x + r.width / 2 - (host.x + host.width / 2), r.y + r.height / 2 - (host.y + host.height / 2));
    if (!best || d < best.d) best = { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, d };
  }
  return best;
})()`);

let frames = null; let frameDir = null; let frameTimes = [];
let recording = false;
async function recordLoop() {
  let n = 0;
  while (recording) {
    const t = Date.now();
    const { result } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 60 });
    await writeFile(join(frameDir, `f${String(n).padStart(5, '0')}.jpg`), Buffer.from(result.data, 'base64'));
    frameTimes.push(t); n++;
    await sleep(60);
  }
}
async function shot(device, name) {
  await sleep(900);
  const { result } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
  await writeFile(join(out, `${device.label}-${name}.jpg`), Buffer.from(result.data, 'base64'));
  console.log('saved', `${device.label}-${name}.jpg`);
}

/** The whole selection path through the UI. */
async function journey(device) {
  await shot(device, '01-esplora');
  await tap(device, '#cta-primary'); await sleep(3800); await shot(device, '02-scegli-settore');
  const marker = await rect('.marker[data-sector="north"]');
  if (marker && marker.w > 0 && (await evaluate('getComputedStyle(document.querySelector(\'.marker[data-sector="north"]\')).visibility')) === 'visible') await tapAt(device, marker.x, marker.y);
  else await tap(device, '.sector-card[data-sector="north"]');
  await sleep(3800); await shot(device, '03-settore-curva-nord');
  await tap(device, '#cta-primary'); await sleep(3200); await shot(device, '04-scegli-area');          // sector → ring → AREA → seats
  await tap(device, '.area-card[data-area="2"]'); await sleep(900); await shot(device, '05-area-scelta');
  await tap(device, '#cta-primary'); await sleep(2600); await shot(device, '06-mappa-posti-area');
  for (let attempt = 0; attempt < 3; attempt++) {                     // first tap may only zoom (tap-to-zoom assist below the 44 px comfort pitch)
    const seat = await availableSeatRect(); if (!seat) break;
    await tapAt(device, seat.x, seat.y); await sleep(700);
    if ((await evaluate('window.__iacovone.state().selected.length')) > 0) break;
    if (attempt === 0) await shot(device, '07-zoom-assistito');
  }
  await shot(device, '08-posto-scelto');
  await tap(device, '#suggest'); await sleep(1200); await shot(device, '09-trova-posti-adiacenti');
  await tap(device, '#change-area'); await sleep(1400); await shot(device, '10-cambia-area-selezione-mantenuta');     // back to the area choice: the picked seats stay (badge on the area card)
  await tap(device, '#cta-primary'); await sleep(2200);
  if (!(await evaluate('document.querySelector(\'#cta-secondary\').hidden || document.querySelector(\'#cta-secondary\').disabled'))) {
    await tap(device, '#cta-secondary'); await sleep(4200); await shot(device, '11-anteprima-posto');
    await tap(device, '#preview-back'); await sleep(2800);
  }
  await tap(device, '#cta-primary'); await sleep(1500); await shot(device, '12-riepilogo');
  await tap(device, '#cta-primary'); await sleep(1200); await shot(device, '13-fatto');
}

for (const key of only) {
  const device = DEVICES[key]; if (!device) continue;
  console.log('== ', device.label);
  const withVideo = key === 'phone' && !flags['no-video'];
  if (withVideo) { frameDir = await mkdtemp(join(tmpdir(), 'iacovone-frames-')); frameTimes = []; }
  await open(device);
  if (withVideo) { recording = true; frames = recordLoop(); }
  await journey(device);
  if (withVideo) {
    recording = false; await frames;
    const list = frameTimes.map((t, i) => `file 'f${String(i).padStart(5, '0')}.jpg'\nduration ${(((frameTimes[i + 1] ?? t + 300) - t) / 1000).toFixed(3)}`).join('\n');
    await writeFile(join(frameDir, 'list.txt'), list + `\nfile 'f${String(frameTimes.length - 1).padStart(5, '0')}.jpg'\n`);
    const video = join(out, 'selection-path-iphone-390x844.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(frameDir, 'list.txt'), '-vf', 'scale=390:-2,fps=12', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '28', video]);
    console.log('saved', video, `(${frameTimes.length} frames)`);
    await rm(frameDir, { recursive: true, force: true });
  }
  // extra states
  await open(device);
  await evaluate("document.querySelector('#tod').click()"); await sleep(2500); await shot(device, '14-notte');
  // 3D off: the seat flow must work without WebGL / the scene
  await open(device, 'scene=0');
  await shot(device, '15-senza-3d-settori');
  await tap(device, '.sector-card[data-sector="east"]'); await sleep(900); await shot(device, '16-senza-3d-anello');
  await tap(device, '#cta-primary'); await sleep(1200); await shot(device, '17-senza-3d-area');
  await tap(device, '.area-card[data-area="1"]'); await sleep(300); await tap(device, '#cta-primary'); await sleep(1200); await shot(device, '18-senza-3d-mappa-area');
}
console.log(consoleErrors.length ? `CONSOLE ERRORS (${consoleErrors.length}):\n${consoleErrors.slice(0, 10).join('\n')}` : 'no console errors');
await writeFile(join(out, 'console-errors.json'), JSON.stringify(consoleErrors, null, 2));
ws.close(); proc.kill();
await sleep(500); await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
