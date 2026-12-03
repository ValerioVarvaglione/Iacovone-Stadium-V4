// Records the main transitions (explore → sector → seat preview → explore) as an MP4 via CDP screencast + ffmpeg.
// Usage: node --experimental-websocket scripts/record-transitions.mjs [baseUrl]  (viewer served, Chrome + ffmpeg installed)
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const base = process.argv[2] ?? 'http://127.0.0.1:8765/';
const out = resolve(import.meta.dirname, '../../../docs/premium-screenshots/transizioni.mp4');
const work = await mkdtemp(join(tmpdir(), 'iacovone-rec-')); await mkdir(join(work, 'f'));
const port = 9477, profile = await mkdtemp(join(tmpdir(), 'iacovone-rec-p-'));
const proc = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets; for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.length) break; } catch { /* wait */ } await sleep(250); }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map(), frames = [];
ws.addEventListener('message', ({ data }) => { const m = JSON.parse(data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  else if (m.method === 'Page.screencastFrame') { frames.push({ t: m.params.metadata.timestamp, data: m.params.data }); ws.send(JSON.stringify({ id: ++id, method: 'Page.screencastFrameAck', params: { sessionId: m.params.sessionId } })); } });
const send = (method, params = {}) => new Promise(res => { const n = ++id; pending.set(n, res); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async e => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${base}?intro=0` });
for (let i = 0; i < 120 && !(await ev('Boolean(window.__iacovone && window.__iacovone.state().loaded)')); i++) await sleep(500);
await sleep(1500);
await send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: 1280, maxHeight: 720, everyNthFrame: 1 });
await sleep(600);
for (const [js, wait] of [["window.__iacovone.go('sector',{sector:'east'})", 3300], ["window.__iacovone.go('seat',{sector:'east'})", 4000], ["window.__iacovone.go('explore')", 4600]]) { await ev(js); await sleep(wait); }
await send('Page.stopScreencast');
frames.sort((a, b) => a.t - b.t);
const list = [];
for (let i = 0; i < frames.length; i++) { const name = `f/${String(i).padStart(5, '0')}.jpg`; await writeFile(join(work, name), Buffer.from(frames[i].data, 'base64')); list.push(`file '${name}'`, `duration ${Math.max(0.016, ((frames[i + 1]?.t ?? frames[i].t + 0.033) - frames[i].t)).toFixed(4)}`); }
list.push(`file 'f/${String(frames.length - 1).padStart(5, '0')}.jpg'`);
await writeFile(join(work, 'list.txt'), list.join('\n'));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(work, 'list.txt'), '-vf', 'fps=30,scale=1280:720', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '26', out]);
console.log('frames', frames.length, 'seconds', (frames.at(-1).t - frames[0].t).toFixed(1), '→', out);
ws.close(); proc.kill();
