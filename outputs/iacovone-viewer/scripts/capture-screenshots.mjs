// Captures desktop + mobile screenshots of the journey (explore, sector, seat map, summary, seat preview, night) with headless Chrome (CDP).
// Usage: node --experimental-websocket scripts/capture-screenshots.mjs [baseUrl]
// Requires the premium viewer to be served (e.g. Avvia-Iacovone-Premium.command) and Google Chrome installed.
import { spawn } from 'node:child_process';
import { mkdir, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const base = process.argv[2] ?? 'http://127.0.0.1:8765/';
const out = process.argv[3] ? resolve(process.argv[3]) : resolve(new URL('..', import.meta.url).pathname, '../../docs/premium-screenshots');
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9333;
await mkdir(out, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), 'iacovone-shot-'));
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets;
for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.length) break; } catch { /* wait */ } await sleep(250); }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', ({ data }) => { const m = JSON.parse(data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise(resolve => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const evaluate = async expression => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;

const pickSeats = "const {provider,selection}=window.__booking; const free=window.__iacovone.seats().seats.filter(x=>x.sector==='north'&&x.tier==='L'&&x.row===9&&provider.statusOf(x.id)==='AVAILABLE'); selection.replace?.([]); free.slice(12,14).forEach(x=>selection.toggle(x.id));";
const shots = [
  { name: 'esplora', run: "window.__iacovone.seek('explore')" },
  { name: 'settore', run: "window.__iacovone.seek('sector',{sector:'north'})" },
  { name: 'mappa-posti', run: "window.__iacovone.seek('seats',{sector:'north',view:'map'})" },
  { name: 'riepilogo', run: `${pickSeats} window.__booking.booking.setView('summary')` },
  { name: 'anteprima-posto', run: "window.__iacovone.seek('seat',{sector:'north'})" },
  { name: 'esplora-notte', run: "window.__iacovone.setTod(1); window.__iacovone.seek('explore')" },
];
for (const device of [{ label: 'desktop', width: 1440, height: 900, mobile: false, dpr: 1 }, { label: 'mobile', width: 390, height: 844, mobile: true, dpr: 2 }]) {
  await send('Emulation.setDeviceMetricsOverride', { width: device.width, height: device.height, deviceScaleFactor: device.dpr, mobile: device.mobile });
  await send('Page.navigate', { url: `${base}?intro=0` });
  for (let i = 0; i < 120 && !(await evaluate('Boolean(window.__iacovone && window.__iacovone.state().loaded)')); i++) await sleep(500);
  await sleep(1500);
  for (const shot of shots) {
    await evaluate(shot.run);
    await sleep(shot.name === 'esplora' ? 2500 : 3800);
    const { result } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
    await writeFile(join(out, `${device.label}-${shot.name}.jpg`), Buffer.from(result.data, 'base64'));
    console.log('salvato', `${device.label}-${shot.name}.jpg`);
  }
}
ws.close(); proc.kill();
