// Minimal headless-Chrome CDP helper shared by the V9 scripts (Node ≥ 22: global WebSocket via --experimental-websocket).
// The flags allow a SwiftShader fallback, but on this Mac headless Chrome renders with the real GPU (ANGLE/Metal, Apple M1): every report records the GPU string it actually got (UNMASKED_RENDERER_WEBGL).
// Numbers are therefore desktop-GPU numbers, never phone numbers; "mobile" only means emulated viewport, DPR and touch.
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const CHROME = process.env.NX_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function launch({ port: portArg = 9500, width = 1440, height = 900, dpr = 1, mobile = false, extraFlags = [] } = {}) {
  // V10 experiment: several agents capture at the same time and a fixed port made a second Chrome attach to the FIRST one's page. Random port per launch (CDP_PORT overrides).
  const port = Number(process.env.CDP_PORT) || (20000 + Math.floor(Math.random() * 30000));
  const profile = await mkdtemp(join(tmpdir(), 'iacovone-v9-'));
  const flags = ['--headless=new', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--hide-scrollbars',
    `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, ...extraFlags, 'about:blank'];
  const proc = spawn(CHROME, flags, { stdio: 'ignore' });
  let targets; for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.length) break; } catch { /* wait */ } await sleep(250); }
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const pending = new Map(); const events = [];
  ws.addEventListener('message', ({ data }) => { const m = JSON.parse(data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method) events.push(m); });
  const send = (method, params = {}) => new Promise(resolve => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
  const evaluate = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); return r.result?.exceptionDetails ? { error: r.result.exceptionDetails.exception?.description ?? 'exception' } : r.result?.result?.value; };
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile });
  if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await send('Page.enable'); await send('Runtime.enable');
  const shot = async (file, quality = 86) => { const { result } = await send('Page.captureScreenshot', { format: 'jpeg', quality }); const { writeFile } = await import('node:fs/promises'); await writeFile(file, Buffer.from(result.data, 'base64')); };
  const close = async () => { try { ws.close(); } catch { /* closed */ } proc.kill(); await sleep(400); await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {}); };
  return { send, evaluate, shot, close, events };
}

export async function waitLoaded(page, ms = 120000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await page.evaluate('window.__iacovone?.state?.().loaded === true')) return Date.now() - t0; await sleep(500); }
  throw new Error('scene did not load');
}

/** Place the camera exactly (orbit target + position + fov) and render one frame. */
export const setCamera = (page, { position, target, fov }) => page.evaluate(`(() => { const a = window.__iacovone; a.director.cancel(); a.camera.position.set(${position.join(',')}); a.controls.target.set(${target.join(',')}); ${fov ? `a.camera.fov=${fov}; a.camera.updateProjectionMatrix();` : ''} a.controls.update(); a.camera.lookAt(a.controls.target); return true; })()`);
