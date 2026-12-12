// R2 / PERF: REAL recordings of the transitions (CDP Page.startScreencast -> JPEG frames with their own timestamps -> ffmpeg mp4, constant 30 fps from the captured timestamps).
// Usage: node --experimental-websocket scripts/v10r2/record-transitions-r2.mjs <url> [--out dir] [--only day-night,night-day,path-day,path-night] [--tag published]
// Desktop headless Chrome, 1280x800 DPR1, real Apple M1 GPU (ANGLE/Metal; string recorded). NOT a phone. Screencast adds some overhead: the frame statistics written next to each mp4
// come from the app's own renderer.render() call intervals (in-page hook) during that same recording, so they include the screencast cost (an UPPER bound for the unrecorded app).
// A small label + tod overlay (DOM, top right) is part of the recording so each clip says what it shows.
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process'; import { tmpdir } from 'node:os';
import { launch, sleep } from '../v9/cdp.mjs';

const FFMPEG = '/opt/homebrew/bin/ffmpeg';
const args = process.argv.slice(2), [url0] = args, opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
if (!url0) throw new Error('usage: record-transitions-r2.mjs <url>');
const here = dirname(fileURLToPath(import.meta.url)), outDir = resolve(opt('--out', resolve(here, '../../../../docs/v10/r2/video'))), tag = opt('--tag', 'published');
const only = opt('--only', 'day-night,night-day,path-day,path-night').split(',');
let url = /[?&]intro=/.test(url0) ? url0 : url0 + (url0.includes('?') ? '&' : '?') + 'intro=0';
const QUALITY = opt('--quality', 'MEDIUM');       // fixed profile: the AUTO governor would react to the screencast overhead (it downgraded to LOW and recompiled ~24 programs in an earlier attempt)
if (QUALITY !== 'AUTO') url += `&quality=${QUALITY}`;
await mkdir(outDir, { recursive: true });
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]; };
const r2 = x => (x == null ? null : +x.toFixed(2));

const page = await launch({ width: 1280, height: 800, dpr: 1 });
let frames = [], recording = false;
const origPush = page.events.push.bind(page.events);
page.events.push = e => { if (e.method === 'Page.screencastFrame') { if (recording) frames.push({ data: e.params.data, ts: e.params.metadata.timestamp }); page.send('Page.screencastFrameAck', { sessionId: e.params.sessionId }); return 0; } return origPush(e); };
const summary = { schema: 'iacovone-recordings/1', url, quality: QUALITY, screencast: 'jpeg q70, 1024x640, every 2nd compositor frame, encoded to 30 fps constant', date: new Date().toISOString(), machine: 'Apple M1 8 GB, Chrome headless new, desktop 1280x800 DPR1 (NOT a phone)', clips: [] };
try {
  await page.send('Network.enable'); await page.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.send('Page.navigate', { url });
  const t0 = Date.now(); while (Date.now() - t0 < 120000) { if (await page.evaluate('window.__iacovone?.state?.().loaded === true')) break; await sleep(200); }
  await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.seek("explore"); window.__iacovone.snap?.(); 0'); await sleep(2500);
  summary.gpu = await page.evaluate(`(() => { const gl = window.__iacovone.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; })()`);
  summary.href = await page.evaluate('location.href'); summary.ua = await page.evaluate('navigator.userAgent');
  await page.evaluate(String.raw`(() => { const a = window.__iacovone, r = a.renderer; window.__rec = { on: false, t: [], ms: [], programs: [], marks: [] };
    const orig = r.render.bind(r); r.render = (...x) => { const t = performance.now(); orig(...x); if (window.__rec.on) { window.__rec.t.push(t); window.__rec.ms.push(performance.now() - t); window.__rec.programs.push(r.info.programs.length); } };
    const ov = document.createElement('div'); ov.id = 'rec-overlay'; ov.style.cssText = 'position:fixed;top:10px;right:12px;z-index:99999;background:rgba(10,20,40,.72);color:#fff;font:600 13px/1.3 ui-monospace,monospace;padding:6px 10px;border-radius:8px;pointer-events:none;white-space:pre'; document.body.append(ov);
    window.__label = (txt) => { window.__ovText = txt; }; const tick = () => { ov.textContent = (window.__ovText || '') + '\ntod ' + a.state().tod.toFixed(2) + ' · ' + a.state().step + (a.state().view ? '/' + a.state().view : ''); requestAnimationFrame(tick); }; requestAnimationFrame(tick); })(); 0`);
  const idle = async (maxMs = 9000) => { const t = Date.now(); await sleep(150); while (Date.now() - t < maxMs) { if (!(await page.evaluate('window.__iacovone.state().travelling'))) break; await sleep(50); } await sleep(350); };
  const goStep = async (label, js) => { await page.evaluate(`window.__label(${JSON.stringify(label)}); (() => { const a = window.__iacovone; ${js} })(); 0`); await idle(); };
  const SCEN = {
    'day-night': async () => { await page.evaluate('window.__label("giorno → notte (cursore tod, 1.4 s)"); 0'); await sleep(700); await page.evaluate('window.__iacovone.setTodTarget(1); 0'); await sleep(2600); },
    'night-day': async () => { await page.evaluate('window.__label("notte → giorno (cursore tod, 1.4 s)"); 0'); await sleep(700); await page.evaluate('window.__iacovone.setTodTarget(0); 0'); await sleep(2600); },
    'path-day': async () => path('giorno'),
    'path-night': async () => path('notte'),
  };
  async function path(mode) {
    await sleep(500);
    await goStep(`${mode}: Esterno`, 'a.go("explore")'); await sleep(500);
    await goStep(`${mode}: Esterno → Settore`, 'a.go("sector")');
    await goStep(`${mode}: Settore → Anello`, 'a.go("sector",{sector:"west"})');
    await goStep(`${mode}: Anello → Area`, 'a.go("seats",{sector:"west"})');
    await goStep(`${mode}: Area → Posti / Anteprima`, 'a.go("seats",{sector:"west",view:"preview"})'); await sleep(900);
  }
  for (const name of ['day-night', 'night-day', 'path-day', 'path-night']) {
    if (!only.includes(name)) continue;
    // starting state
    const toNight = name === 'night-day' || name === 'path-night';
    await page.evaluate(`window.__iacovone.seek("explore"); window.__iacovone.setTod(${toNight ? 1 : 0}); window.__iacovone.snap?.(); window.__label(""); 0`); await sleep(1500);
    const progBefore = await page.evaluate('window.__iacovone.renderer.info.programs.length');
    frames = []; recording = true;
    await page.send('Page.startScreencast', { format: 'jpeg', quality: 70, maxWidth: 1024, maxHeight: 640, everyNthFrame: 2 });
    await page.evaluate('window.__rec.on = true; window.__rec.t = []; window.__rec.ms = []; window.__rec.programs = []; 0');
    await SCEN[name]();
    await page.evaluate('window.__rec.on = false; 0'); await page.send('Page.stopScreencast'); recording = false; await sleep(200);
    const rec = await page.evaluate('({ t: window.__rec.t, ms: window.__rec.ms, programs: window.__rec.programs })');
    const dts = []; for (let i = 1; i < rec.t.length; i++) dts.push(rec.t[i] - rec.t[i - 1]);
    const active = dts.filter(d => d < 250);                     // gaps > 250 ms are the loop resting (render on demand), not frames
    const dropped = active.reduce((t, d) => t + Math.max(0, Math.round(d / 16.67) - 1), 0);
    const stat = { renders: rec.t.length, restingGapsOver250ms: dts.length - active.length, dtP50: r2(med(active)), dtP95: r2(pct(active, 0.95)), dtP99: r2(pct(active, 0.99)), dtMax: r2(Math.max(0, ...active)), hitchOver25: active.filter(d => d > 25).length, hitchOver33: active.filter(d => d > 33.4).length, hitchOver50: active.filter(d => d > 50).length, droppedFramesEstimate: dropped, cpuRenderP50: r2(med(rec.ms)), cpuRenderMax: r2(Math.max(0, ...rec.ms)), programsBefore: progBefore, programsDuring: [Math.min(...rec.programs), Math.max(...rec.programs)] };
    // encode
    const dir = join(tmpdir(), `rec-${name}-${Date.now()}`); await mkdir(dir, { recursive: true });
    const fr = frames.slice().sort((a, b) => a.ts - b.ts); let list = 'ffconcat version 1.0\n';
    for (let i = 0; i < fr.length; i++) { const f = join(dir, `f${String(i).padStart(5, '0')}.jpg`); await writeFile(f, Buffer.from(fr[i].data, 'base64')); const d = i + 1 < fr.length ? Math.max(0.001, fr[i + 1].ts - fr[i].ts) : 0.6; list += `file '${f}'\nduration ${d.toFixed(4)}\n`; }
    if (fr.length) list += `file '${join(dir, `f${String(fr.length - 1).padStart(5, '0')}.jpg`)}'\n`;
    await writeFile(join(dir, 'list.txt'), list);
    const mp4 = join(outDir, `${name}-${tag}.mp4`);
    execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=30,scale=1024:640:flags=bicubic,format=yuv420p', '-c:v', 'libx264', '-crf', '28', '-preset', 'medium', '-movflags', '+faststart', mp4]);
    const capDts = []; for (let i = 1; i < fr.length; i++) capDts.push((fr[i].ts - fr[i - 1].ts) * 1000);
    await rm(dir, { recursive: true, force: true });
    const { statSync } = await import('node:fs'); const size = statSync(mp4).size;
    const clip = { name, file: `${name}-${tag}.mp4`, sizeKB: Math.round(size / 1024), screencastFrames: fr.length, screencastDtP50Ms: r2(med(capDts)), screencastDtP95Ms: r2(pct(capDts, 0.95)), durationSec: r2(((fr.at(-1)?.ts ?? 0) - (fr[0]?.ts ?? 0)) + 0.6), appFrameStats: stat };
    summary.clips.push(clip); console.log(JSON.stringify(clip));
  }
  await writeFile(join(outDir, `recordings-${tag}.json`), JSON.stringify(summary, null, 1));
} finally { await page.close(); }
