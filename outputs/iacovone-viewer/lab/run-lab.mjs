// Drives the lab in headless Chrome (real GPU if the machine has one: the adapter is recorded). Usage: node --experimental-websocket lab/run-lab.mjs [configs.json|inline JSON]
import { writeFile, mkdir } from 'node:fs/promises';
import { launch, sleep } from '../scripts/v9/cdp.mjs';
const BASE = 'http://127.0.0.1:5301/';
const configs = JSON.parse(process.argv[2] ?? JSON.stringify([
  { lib: 'three-webgl' }, { lib: 'three-webgpu' }, { lib: 'three-webgpu-webgl2' }, { lib: 'babylon-webgpu' },
  { lib: 'three-webgl', glb: 'etc1s-all.glb' }, { lib: 'three-webgpu', glb: 'etc1s-all.glb' }, { lib: 'three-webgpu', tsl: '1' }]));
const tag = process.argv[3] ?? 'renderer-lab';
const out = new URL(`../../../docs/v9/${tag}/`, import.meta.url).pathname; await mkdir(out, { recursive: true });
const all = [];
for (const [i, cfg] of configs.entries()) {
  const page = await launch({ port: 9650 + i, width: 1440, height: 900, extraFlags: ['--enable-unsafe-webgpu', '--enable-features=Vulkan'] });
  const url = `${BASE}?${new URLSearchParams({ frames: '60', ...cfg })}`; const label = `${cfg.lib}${cfg.glb ? '-' + cfg.glb.replace('.glb', '') : ''}${cfg.tsl ? '-tsl' : ''}`;
  console.log('run', label);
  await page.send('Page.navigate', { url });
  const label0 = label; let done = false;
  for (let t = 0; t < 1200 && !done; t++) {
    await sleep(250); done = await page.evaluate('window.__lab?.done === true');
    const waiting = await page.evaluate('window.__lab?.awaitingShot ?? null');
    if (waiting && !(await page.evaluate(`window.__lab.shotTaken === '${waiting}'`))) { await sleep(500); await page.shot(`${out}${label0}-${waiting}.jpg`); await page.evaluate(`window.__lab.shotTaken = '${waiting}'; 0`); }
  }
  const result = await page.evaluate('window.__lab?.result ?? null') ?? { error: 'no result' };
  const env = await page.evaluate(`(async () => { const c = document.createElement('canvas'), gl = c.getContext('webgl2'), e = gl && gl.getExtension('WEBGL_debug_renderer_info'); let a = null; try { a = await navigator.gpu?.requestAdapter(); } catch {} return { webglRenderer: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : null, webgpuAdapter: a ? { vendor: a.info?.vendor, architecture: a.info?.architecture } : null }; })()`);
  all.push({ label, cfg, env, ...result }); console.log(JSON.stringify({ label, backend: result.backend, init: result.initMs, load: result.loadMs, compile: result.compileMs, hero: result.views?.hero?.total, error: result.error?.slice(0, 200) }));
  await page.close();
}
await writeFile(`${out}results.json`, JSON.stringify({ date: new Date().toISOString(), note: 'headless Chrome, 1440x900@1, fenced frames; GPU = machine GPU listed in env', runs: all }, null, 2));
console.log('wrote', `${out}results.json`);
