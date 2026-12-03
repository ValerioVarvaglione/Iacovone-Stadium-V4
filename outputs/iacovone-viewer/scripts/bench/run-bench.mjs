// Runs src/bench.js in headless Chrome for modes A/B/C and writes docs/benchmark/results.json + screenshots.
// Usage: node --experimental-websocket scripts/bench/run-bench.mjs [baseUrl]   (dev server: npm run dev → http://127.0.0.1:5173/)
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const base = process.argv[2] ?? 'http://localhost:5199/';
const outDir = resolve(import.meta.dirname, '../../../../docs/benchmark');
await mkdir(outDir, { recursive: true });
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const flags = ['--headless=new', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--enable-precise-memory-info', '--hide-scrollbars'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = { when: new Date().toISOString(), viewport: '1280x720 @1x', modes: {} };
for (const [index, mode] of ['A', 'B', 'C'].entries()) {
  const port = 9400 + index, profile = await mkdtemp(join(tmpdir(), 'iacovone-bench-'));
  const proc = spawn(chrome, [...flags, `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  let targets; for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.length) break; } catch { /* wait */ } await sleep(250); }
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const pending = new Map();
  ws.addEventListener('message', ({ data }) => { const m = JSON.parse(data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  const send = (method, params = {}) => new Promise(res => { const n = ++id; pending.set(n, res); ws.send(JSON.stringify({ id: n, method, params })); });
  const evaluate = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); return r.result?.exceptionDetails ? { error: r.result.exceptionDetails.exception?.description } : r.result?.result?.value; };
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${base}bench.html?mode=${mode}` });
  let ready = false; for (let i = 0; i < 240 && !ready; i++) { await sleep(500); ready = await evaluate('window.__bench?.ready === true || Boolean(window.__bench?.error)'); }
  const error = await evaluate('window.__bench?.error');
  const entry = { error: error ?? null };
  if (!error) {
    Object.assign(entry, { backend: await evaluate('window.__bench.backend'), note: await evaluate('window.__bench.note'), gpu: await evaluate('window.__bench.gpu'), loadMs: await evaluate('window.__bench.loadMs'), shots: [] });
    for (const shot of ['overview', 'sector', 'seat']) {
      entry.shots.push(await evaluate(`window.__bench.measure('${shot}', 90)`));
      await evaluate(`window.__bench.setShot('${shot}')`); await sleep(400);
      const { result } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
      await writeFile(join(outDir, `${mode}-${shot}.jpg`), Buffer.from(result.data, 'base64'));
    }
  }
  results.modes[mode] = entry;
  console.log(mode, JSON.stringify(entry).slice(0, 600));
  ws.close(); proc.kill();
}
await writeFile(join(outDir, 'results.json'), JSON.stringify(results, null, 2));
console.log('written', outDir);
