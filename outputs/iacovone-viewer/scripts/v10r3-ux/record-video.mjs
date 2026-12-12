// R3 UX: REAL screencast (CDP Page.startScreencast -> JPEG frames with their timestamps -> ffmpeg constant-30-fps mp4) of the whole path for one motion profile.
// Usage: node --experimental-websocket scripts/v10r3-ux/record-video.mjs <profile: fast|smooth|cinematic> [--out dir] [--strip] [--only 01,04]
// Desktop 1280x800 DPR1, real Apple M1 GPU (ANGLE/Metal). The screencast adds load: the clips show the MOTION, not the unrecorded frame rate. Overlay (DOM, top right) names the transition.
import { writeFile, mkdir, rm } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process'; import { tmpdir } from 'node:os';
import { open, sleep } from './lib.mjs';
const FFMPEG = '/opt/homebrew/bin/ffmpeg';
const args = process.argv.slice(2), profile = args[0] ?? 'fast', opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const here = dirname(fileURLToPath(import.meta.url)), outDir = resolve(opt('--out', resolve(here, '../../../../docs/v10/r3/video')));
const only = opt('--only', '')?.split(',').filter(Boolean), strip = args.includes('--strip');
await mkdir(outDir, { recursive: true });
const S = 'west';
const T = [
  ['01 Esterno → Settore', `a.go('sector')`], ['02 Settore → Anello', `a.go('sector',{sector:'${S}'})`], ['03 Anello → Area', `a.go('seats',{sector:'${S}'})`],
  ['04 Area → Anteprima dal posto', `a.go('seats',{sector:'${S}',view:'preview'})`], ['05 Cambio posto', `a.switchPreviewSeat(a.seats().neighbour(a.seats().byId.get(a.state().seat),1))`],
  ['06 Anteprima → Area', `a.go('seats',{sector:'${S}',view:'map'})`], ['07 Ritorno allo stadio', `a.go('explore')`],
];
const { page, header } = await open({ profile, width: 1280, height: 800 });
await page.evaluate(`(() => { const ov = document.createElement('div'); ov.id = 'rec-overlay'; ov.style.cssText = 'position:fixed;top:10px;right:12px;z-index:99999;background:rgba(10,20,40,.72);color:#fff;font:600 13px/1.3 ui-monospace,monospace;padding:6px 10px;border-radius:8px;pointer-events:none;white-space:pre'; document.body.append(ov); window.__label = t => { ov.textContent = t; }; window.__label(''); })(); 0`);
let frames = [], recording = false;
const origPush = page.events.push.bind(page.events);
page.events.push = e => { if (e.method === 'Page.screencastFrame') { if (recording) frames.push({ data: e.params.data, ts: e.params.metadata.timestamp }); page.send('Page.screencastFrameAck', { sessionId: e.params.sessionId }); return 0; } return origPush(e); };
const waitIdle = async () => { await sleep(150); let g = 0; while (g++ < 200 && await page.evaluate('window.__iacovone.state().travelling')) await sleep(40); await sleep(450); };
frames = []; recording = true;
await page.send('Page.startScreencast', { format: 'jpeg', quality: 72, maxWidth: 1280, maxHeight: 800, everyNthFrame: 1 });
await sleep(500);
const marks = [];
for (const [label, js] of T) {
  if (only.length && !only.includes(label.slice(0, 2))) { await page.evaluate(`(() => { const a = window.__iacovone; ${js} })(); 0`); await waitIdle(); continue; }
  await page.evaluate(`window.__label(${JSON.stringify(`${profile.toUpperCase()}\n${label}`)}); 0`); await sleep(350);
  marks.push({ label, startedAt: Date.now() / 1000 });
  await page.evaluate(`(() => { const a = window.__iacovone; ${js} })(); 0`); await waitIdle();
  marks.at(-1).endedAt = Date.now() / 1000;
}
await sleep(400); await page.send('Page.stopScreencast'); recording = false; await page.close();
const dir = join(tmpdir(), `r3rec-${profile}-${Date.now()}`); await mkdir(dir, { recursive: true });
const fr = frames.slice().sort((a, b) => a.ts - b.ts); let list = 'ffconcat version 1.0\n';
for (let i = 0; i < fr.length; i++) { const f = join(dir, `f${String(i).padStart(5, '0')}.jpg`); await writeFile(f, Buffer.from(fr[i].data, 'base64')); const d = i + 1 < fr.length ? Math.max(0.001, fr[i + 1].ts - fr[i].ts) : 0.6; list += `file '${f}'\nduration ${d.toFixed(4)}\n`; }
list += `file '${join(dir, `f${String(fr.length - 1).padStart(5, '0')}.jpg`)}'\n`; await writeFile(join(dir, 'list.txt'), list);
const mp4 = join(outDir, `path-${profile}.mp4`);
execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=30,scale=960:600:flags=bicubic,format=yuv420p', '-c:v', 'libx264', '-crf', '27', '-preset', 'medium', '-movflags', '+faststart', mp4]);
if (strip) { // 8 evenly spaced frames inside each transition (by capture timestamp) -> contact sheet, for the maintainers (our own renders only)
  const t0 = fr[0].ts; let i = 0; const sel = [];
  for (const m of marks) { const a = m.startedAt, b = m.endedAt - 0.4; const inside = fr.filter(f => f.ts >= a && f.ts <= b); for (let k = 0; k < 8 && inside.length; k++) sel.push(inside[Math.round(k * (inside.length - 1) / 7)]); }
  const sdir = join(dir, 'strip'); await mkdir(sdir, { recursive: true }); for (const f of sel) await writeFile(join(sdir, `s${String(i++).padStart(4, '0')}.jpg`), Buffer.from(f.data, 'base64'));
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-framerate', '1', '-i', join(sdir, 's%04d.jpg'), '-vf', 'scale=320:200,tile=8x' + marks.length, '-frames:v', '1', join(outDir, `strip-${profile}.jpg`)]); void t0;
}
await rm(dir, { recursive: true, force: true });
const { statSync } = await import('node:fs');
const info = { ...header, profile, file: `path-${profile}.mp4`, sizeKB: Math.round(statSync(mp4).size / 1024), screencastFrames: fr.length, clipSeconds: +((fr.at(-1).ts - fr[0].ts) + 0.6).toFixed(2), transitions: marks.map(m => ({ label: m.label, ms: Math.round((m.endedAt - m.startedAt) * 1000) })), note: 'screencast overhead lowers the app frame rate; the clip shows motion, not unrecorded performance' };
await writeFile(join(outDir, `path-${profile}.json`), JSON.stringify(info, null, 1)); console.log(JSON.stringify(info));
