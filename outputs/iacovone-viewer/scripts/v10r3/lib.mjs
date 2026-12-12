// R3 / PERF shared helpers: Chrome launch with the stall hooks injected before the app, machine-load guard, the real UI path, optional CDP trace (GC / GPU task / V8 compile events).
// Desktop headless Chrome on the real Apple M1 GPU (ANGLE/Metal; the string is recorded). NOT a phone: "mobile" = emulated viewport/DPR/touch (+ optional CPU throttling, which is emulated too).
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { loadavg, cpus } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../v9/cdp.mjs';

export { sleep };
const here = dirname(fileURLToPath(import.meta.url));
export const HOOKS = await readFile(join(here, 'hooks.js'), 'utf8');

/** Machine load snapshot: 1-minute load average, logical CPUs, and the heaviest processes that are not this script's Chrome. */
export function machineLoad() {
  const la = loadavg(); let top = [];
  try { top = execFileSync('ps', ['-Ao', 'pcpu=,pmem=,comm='], { encoding: 'utf8' }).split('\n').map(l => l.trim().match(/^([\d.]+)\s+([\d.]+)\s+(.*)$/)).filter(Boolean).map(m => ({ cpu: +m[1], mem: +m[2], cmd: m[3].split('/').slice(-1)[0] })).sort((a, b) => b.cpu - a.cpu).slice(0, 5); } catch { /* ignore */ }
  const others = ['Blender', 'ffmpeg', 'Google Chrome', 'node', 'Safari'].map(n => [n, countProc(n)]);
  return { load1: +la[0].toFixed(2), load5: +la[1].toFixed(2), cpus: cpus().length, top, processCounts: Object.fromEntries(others), at: new Date().toISOString() };
}
function countProc(name) { try { return Number(execFileSync('sh', ['-c', `pgrep -f ${JSON.stringify(name === 'node' ? 'vite|node .*scripts' : name)} | wc -l`], { encoding: 'utf8' }).trim()) || 0; } catch { return 0; } }

/** Wait until the 1-minute load average is below `max` (checked every 5 s up to `waitMs`); returns the snapshot, with ok=false if it never calmed down. */
export async function waitCalm(max = 3, waitMs = 60000) {
  const t0 = Date.now(); let m = machineLoad();
  while (m.load1 > max && Date.now() - t0 < waitMs) { await sleep(5000); m = machineLoad(); }
  return { ...m, ok: m.load1 <= max, max };
}

export async function open({ url, width = 1440, height = 900, dpr = 1, mobile = false, cpu = 1, hooks = true, extraFlags = [] } = {}) {
  const page = await launch({ width, height, dpr, mobile, extraFlags });
  if (hooks) await page.send('Page.addScriptToEvaluateOnNewDocument', { source: HOOKS });
  await page.send('Network.enable');
  if (cpu > 1) await page.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  const t0 = Date.now();
  await page.send('Page.navigate', { url });
  return { page, t0 };
}

export async function waitScene(page, ms = 120000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await page.evaluate('window.__iacovone?.state?.().loaded === true && !!window.__iacovone?.renderer')) return Date.now() - t0; await sleep(250); }
  throw new Error('scene did not load');
}
export const gpuString = page => page.evaluate(`(() => { const gl = window.__iacovone.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; })()`);

/** Resolve when the camera is no longer travelling (and the loop settled), or after maxMs. Returns the measured wait. */
export async function idle(page, maxMs = 12000, settle = 450) {
  const t = Date.now(); await sleep(80);
  while (Date.now() - t < maxMs) { if (!(await page.evaluate('window.__iacovone.state().travelling'))) break; await sleep(40); }
  await sleep(settle); return Date.now() - t;
}

/** The real flow Esterno → Settore → Anello → Area → Posti → Anteprima → (posto → posto) → back, with the same calls the UI makes.
    Each step is marked in the page (S.mark) so every frame knows its phase. */
export async function runPath(page, { sector = 'west', tag = 'day', preview = true, back = true, log = () => {} } = {}) {
  const step = async (label, js, { wait = 12000, settle = 450 } = {}) => {
    await page.evaluate(`window.__st.mark(${JSON.stringify(`${tag}:${label}`)}); 0`);
    const ret = await page.evaluate(`(async () => { const a = window.__iacovone; ${js} })()`);
    const ms = await idle(page, wait, settle);
    await page.evaluate(`window.__st.mark(${JSON.stringify(`${tag}:${label}~end`)}, { waitedMs: ${ms} }); 0`);
    log(`${tag}:${label} ${ms} ms`); return ret;
  };
  await step('esterno', `a.go('explore')`, { settle: 900 });
  await step('esterno>settore', `a.go('sector')`);
  await step('settore>anello', `a.go('sector',{sector:'${sector}'})`);
  await step('anello>area', `a.go('seats',{sector:'${sector}'})`);
  await step('area>posti', `window.__booking.booking.setView('map'); const sel = window.__booking.selection; const ids = [...window.__booking.booking.state.area.seatIds].filter(id => window.__booking.provider.statusOf(id) === 'AVAILABLE').slice(40, 43); ids.forEach(id => sel.toggle(id)); a.setSelection?.(sel.ids()); return sel.ids();`, { settle: 700 });
  if (preview) {
    await step('posti>anteprima', `const id = window.__booking.selection.ids()[0]; a.go('seats', { sector: '${sector}', view: 'preview', seat: a.seats().byId.get(id) });`, { settle: 900 });
    await step('posto>posto', `const id = window.__booking.selection.ids()[1]; a.switchPreviewSeat(a.seats().byId.get(id));`, { settle: 700 });
    if (back) await step('anteprima>area', `a.go('seats',{sector:'${sector}',view:'map'})`);
  }
  if (back) {
    await step('area>anello', `a.go('sector',{sector:'${sector}'})`);
    await step('anello>settore', `a.go('sector')`);
    await step('settore>esterno', `a.go('explore')`, { settle: 900 });
  }
}
/** Clear the selection made by runPath so the next pass starts from the same state. */
export const clearSelection = page => page.evaluate(`(() => { const sel = window.__booking.selection; sel.ids().slice().forEach(id => sel.toggle(id)); window.__iacovone.setSelection?.([]); return sel.ids().length; })()`);

export const readStats = page => page.evaluate(`(() => { window.__st.flush(); window.__st.finish(); const S = window.__st; return JSON.parse(JSON.stringify({ t0: S.t0, epoch: S.epoch, links: S.links, frames: S.frames, slow: S.slow, lt: S.lt, loaf: S.loaf, progEvents: S.progEvents, events: S.events, overhead: S.overhead })); })()`);

/* ───────── CDP trace (GC, GPU task, V8 compile). Tracing itself perturbs timing: use only in the dedicated "trace" series. ───────── */
export async function traceStart(page) {
  await page.send('Tracing.start', { transferMode: 'ReturnAsStream', traceConfig: { recordMode: 'recordAsMuchAsPossible', includedCategories: ['devtools.timeline', 'v8', 'disabled-by-default-v8.gc', 'gpu', 'disabled-by-default-gpu.service', 'toplevel', 'blink.user_timing'] } });
}
export async function traceStop(page, events) {
  await page.send('Tracing.end');
  let handle = null; for (let i = 0; i < 400 && !handle; i++) { const e = events.find(x => x.method === 'Tracing.tracingComplete'); if (e) handle = e.params.stream; else await sleep(100); }
  if (!handle) return [];
  let text = ''; for (;;) { const { result } = await page.send('IO.read', { handle, size: 1 << 20 }); text += result.data; if (result.eof) break; }
  await page.send('IO.close', { handle });
  try { return JSON.parse(text).traceEvents ?? JSON.parse(text); } catch { return []; }
}
/** Keep only the events that matter for attribution: GC, V8 compile/parse, GPU tasks and commands, long tasks (duration ≥ minMs, microseconds in the raw trace). */
export function summariseTrace(evs, { minUs = 4000 } = {}) {
  const keep = [];
  for (const e of evs) {
    if (e.ph !== 'X' && e.ph !== 'B' && e.ph !== 'b') continue;
    const n = e.name || '', dur = e.dur || 0;
    const gc = /GC|Scavenge|MarkCompact|Heap|MinorGC|MajorGC/i.test(n) && !/Idle/i.test(n);
    const v8c = /^V8\.(Compile|Parse|Deserialize)|CompileCode|v8\.compile|v8\.run/i.test(n);
    const gpu = /GPUTask|CommandBuffer|SwapBuffers|ProxyImpl|ThreadControllerImpl::RunTask|RasterTask|ImageDecodeTask|DecodeImage|Decode LazyPixelRef/i.test(n) || (e.cat || '').includes('gpu');
    if (dur >= minUs && (gc || v8c || gpu || n === 'RunTask' || n === 'FunctionCall' || n === 'EvaluateScript' || n === 'Layout' || n === 'UpdateLayoutTree' || n === 'Paint' || n === 'FireAnimationFrame' || n === 'XHRReadyStateChange')) keep.push({ n, cat: e.cat, ts: e.ts / 1000, ms: dur / 1000, pid: e.pid, tid: e.tid, args: gc ? e.args : undefined });
  }
  return keep.sort((a, b) => a.ts - b.ts);
}
