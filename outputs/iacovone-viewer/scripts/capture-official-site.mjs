// Captures the official club site (home) at 390x844 and 1440x900 with headless Chrome, for INTERNAL brand verification only.
// Third-party screenshots are never committed: the output folder (docs/premium/brand-comparison/official/) is gitignored.
// Usage: node --experimental-websocket scripts/capture-official-site.mjs <url> <outDir>
import { spawn } from 'node:child_process';
import { mkdir, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const [url = 'https://www.sstarantocalcio.it/', outArg = 'docs/premium/brand-comparison/official'] = process.argv.slice(2);
const out = resolve(outArg); await mkdir(out, { recursive: true });
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', port = 9356, sleep = ms => new Promise(r => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'iacovone-official-'));
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
let targets; for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.length) break; } catch { /* wait */ } await sleep(250); }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', ({ data }) => { const m = JSON.parse(data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise(resolve => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const evaluate = async expression => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
for (const [label, width, height, mobile, dpr] of [['mobile-390x844', 390, 844, true, 2], ['desktop-1440x900', 1440, 900, false, 1]]) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile });
  await send('Page.navigate', { url }); await sleep(7000);
  // privacy-preserving choice on the consent banner: decline non-essential
  await evaluate(`(() => { const b = [...document.querySelectorAll('button,a')].find(e => /rifiuta|rifiuto|reject|nega|continua senza accettare/i.test(e.textContent)); if (b) b.click(); })()`);
  await sleep(1500);
  const { result } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
  await writeFile(join(out, `official-${label}.jpg`), Buffer.from(result.data, 'base64'));
  console.log('saved', `official-${label}.jpg`, new Date().toISOString());
}
ws.close(); proc.kill(); await sleep(500); await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
