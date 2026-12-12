// R3 / PERF: attribute every stall of stall-trace runs to a cause and print before/after tables.
// Usage: node scripts/v10r3/stall-analyze.mjs <run.json ...> [--out table.md] [--json out.json] [--min 50] [--include-invalid]
// A "stall" = a frame interval above --min ms (default 50) measured while the camera flies, the time of day changes, a quality switch or the boot runs; the first frame after a command is timed from the command (mark), not from the previous frame.
// Cause = the category with the largest measured main-thread time inside that frame; the part of the interval that no main-thread category explains is reported as "gpu-wait" (GPU process / compositor / driver; with a trace it is split in GPU task / GC).
// Categories: shader (compile/link/program queries), asset (texture upload + image decode), geometry (buffer uploads, new geometries), shadow (shadow-map pass), lod (seat LOD instance refill), profile (setPixelRatio/setSize, shadow map realloc),
//             gc (heap drop between frames or trace GC), trajectory (renderer.render draw submission in a frame that creates nothing new: scene cost along the path), sync-js (other JS in the frame: planning, UI, layout), gpu-wait.
import { readFile, writeFile } from 'node:fs/promises';
const args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d), files = args.filter((a, i) => a.endsWith('.json') && args[i - 1] !== '--json' && args[i - 1] !== '--out');
const MIN = Number(opt('--min', 50)), includeInvalid = args.includes('--include-invalid');
const med = a => { const s = a.filter(x => x != null).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]; };
const r1 = x => (x == null ? null : +x.toFixed(1));
const GROUP = lbl => { const m = /^(day1|day2|day-\w+1|night1|night2|rl1)\b/.exec(lbl); if (m) return m[1].replace(/^day-\w+1$/, 'day-other-sector1'); if (/^q:/.test(lbl)) return 'quality-switch'; if (/transition/.test(lbl)) return lbl; return lbl; };
const VISIT = g => ({ day1: 'first-visit', 'day-other-sector1': 'first-visit-other-sector', night1: 'first-night', day2: 'second-visit', night2: 'second-night', rl1: 'reload-warm' }[g] ?? g);

function analyseSegment(seg, trace, meta) {
  const S = seg.stats, frames = S.frames.slice().sort((a, b) => a.t - b.t), marks = S.events.filter(e => e.ev === 'mark').sort((a, b) => a.t - b.t);
  const markAt = t => { let m = null; for (const x of marks) { if (x.t <= t) m = x; else break; } return m; };
  const tev = trace?.events ?? [], off = trace?.offsetMs ?? null;
  const gcTrace = tev.filter(e => /GC|Scavenge|MarkCompact|MinorGC|MajorGC/i.test(e.n) && e.ms >= 2 && !/BACKGROUND|CONCURRENT|PARALLEL|IDLE|WEAK|EPILOGUE|PROLOGUE/i.test(e.n));
  const gpuTrace = tev.filter(e => /^GPUTask|GpuChannel::ExecuteDeferredRequest|CommandBufferStub|SwapBuffers|Present/.test(e.n) && e.ms >= 4);
  const overlap = (list, a, b) => (off == null ? [] : list.filter(e => e.ts - off + e.ms >= a && e.ts - off <= b));
  const out = { frames: [], stalls: [] };
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i], p = frames[i - 1], pp = frames[i - 2]; let from = p ? p.t : f.t, ev = p ?? f, startLatency = false;
    const m = markAt(f.t), sinceMark = m ? f.t - m.t : Infinity;
    let active = Boolean(f.travelling || p?.travelling || (p && p.tod !== f.tod) || f.intro || /^boot/.test(f.phase) || (f.phase.startsWith('q:') && sinceMark < 1500));
    if (m && p && p.t < m.t) { from = m.t; active = sinceMark < 1200; ev = f; startLatency = true; }       // first frame after a command: timed from the command
    const interval = f.t - from; const rec = { i, t: f.t, interval, phase: f.phase, active, f };
    out.frames.push(rec);
    if (!active || interval <= MIN) continue;
    const win = [from, f.t], gl = ev.gl ?? {}, g = k => gl[k]?.ms ?? 0;
    const slow = S.slow.filter(s => s.t >= win[0] - 1 && s.t <= win[1] + 1);
    const links = (S.links ?? []).filter(l => l.t >= win[0] - 1 && l.t <= win[1] + 1);
    const heapDrop = pp && pp.heap != null && ev.heap != null && !startLatency ? Math.max(0, pp.heap - ev.heap) : 0;
    const gcMs = overlap(gcTrace, ...win).reduce((s, e) => s + e.ms, 0), gpuMs = overlap(gpuTrace, ...win).reduce((s, e) => s + e.ms, 0);
    const evts = S.events.filter(e => e.t >= win[0] - 1 && e.t <= win[1] && ['setPixelRatio', 'setSize'].includes(e.ev));
    const cat = {
      shader: g('compile') + g('link') + g('progQuery') + (ev.firstDraw ?? []).reduce((s, d) => s + d.ms, 0),
      asset: g('tex') + g('mip'), geometry: g('buf'), shadow: ev.shadowMs ?? 0,
      profile: evts.reduce((s, e) => s + e.ms, 0),
      gc: Math.max(gcMs, heapDrop >= 1e6 ? 1 : 0),
    };
    const renderOther = Math.max(0, (ev.render ?? 0) - cat.shader - cat.asset - cat.geometry - cat.shadow);
    const newStuff = cat.shader > 2 || links.length > 0 || ev.dGeo > 0 || ev.dTex > 0;
    cat.lod = ev.lod ? Math.max(0, ev.js - (ev.render ?? 0) - cat.profile) : 0;
    cat.trajectory = newStuff ? 0 : renderOther;
    cat['sync-js'] = Math.max(0, ev.js - (ev.render ?? 0) - cat.lod - cat.profile) + (newStuff ? renderOther : 0);
    const explained = Object.entries(cat).filter(([k]) => k !== 'gc').reduce((s, [, v]) => s + v, 0);
    cat['gpu-wait'] = Math.max(0, interval - 16.7 - Math.min(explained, startLatency ? 0 : ev.js));
    const loaf = (S.loaf ?? []).filter(l => l.t < win[1] && l.t + l.ms > win[0]);
    if (startLatency) { const lt = loaf.reduce((s, l) => s + Math.min(l.ms, interval), 0) + (S.lt ?? []).filter(l => l.t < win[1] && l.t + l.ms > win[0]).reduce((s, l) => s + Math.min(l.ms, interval), 0); cat['sync-js'] += Math.min(lt, interval - 16.7); cat['gpu-wait'] = Math.max(0, cat['gpu-wait'] - Math.min(lt, interval - 16.7)); }
    const ranked = Object.entries(cat).sort((a, b) => b[1] - a[1]);
    let cause = ranked[0][0]; if (cause === 'gpu-wait' && gpuMs >= 0.5 * cat['gpu-wait']) cause = 'gpu-task';
    out.stalls.push({ t: r1(f.t), phase: f.phase, startLatency, sinceCommandMs: m ? r1(f.t - m.t) : null, interval: r1(interval), js: r1(ev.js), render: r1(ev.render), cause, breakdown: Object.fromEntries(ranked.map(([k, v]) => [k, r1(v)]).filter(([, v]) => v >= 1)),
      linked: links.length, linkMs: r1(cat.shader), newPrograms: [...new Set([...links.map(l => l.id), ...slow.filter(x => x.prog && (x.kind === 'progQuery' || x.kind === 'link')).map(x => x.prog)])].slice(0, 5).map(id => { const l = (S.links ?? []).find(x => x.id === id); return l ? `${l.three?.name ?? l.name}[${r1(l.waitMs + l.callMs)}ms]` : `prog${id}`; }), dGeo: ev.dGeo, dTex: ev.dTex, calls: ev.calls, tris: ev.tris, shadowN: ev.shadowN, lod: ev.lod ?? null, profile: ev.profile ?? null, px: ev.px ?? null,
      heapDropMB: r1(heapDrop / 1048576), gcTraceMs: r1(gcMs), gpuTraceMs: r1(gpuMs), slowGl: slow.slice(0, 3).map(s => `${s.kind}:${s.name}:${s.ms}`),
      loaf: loaf.flatMap(l => l.scripts.map(s => `${s.fn || s.inv || '?'}@${s.url}:${s.ms}ms${s.forced ? ` forced-layout ${s.forced}ms` : ''}`)).slice(0, 3), stp: ev.stp });
  }
  return out;
}

const runs = []; for (const f of files) { const d = JSON.parse(await readFile(f, 'utf8')); if (!d.valid && !includeInvalid) { console.error(`skip ${f}: valid=false (machine load too high: ${d.loadBefore?.load1} -> ${d.loadAfter?.load1})`); continue; } runs.push({ file: f, d }); }
const report = { schema: 'iacovone-r3-stall-analysis/1', min: MIN, runs: [] };
const byVisit = new Map();
for (const { file, d } of runs) {
  const run = { file, label: d.label, run: d.run, valid: d.valid, gpu: d.gpu, loadMs: d.loadMs, bootCensus: d.bootCensus, end: d.end, loadBefore: d.loadBefore?.load1, loadAfter: d.loadAfter?.load1, mobile: d.mobile, cpuThrottle: d.cpuThrottle, visits: {}, stalls: [], programsByPhase: {} };
  for (const seg of d.segments) {
    const a = analyseSegment(seg, d.trace && seg.name === 'session' ? d.trace : null, d);
    const g = new Map();
    for (const r of a.frames) { if (!r.active) continue; const key = VISIT(GROUP(r.phase)); (g.get(key) ?? g.set(key, []).get(key)).push(r); }
    for (const [key, list] of g) {
      const iv = list.filter(r => r.interval < 5000).map(r => r.interval), flight = list.filter(r => r.f.travelling).map(r => r.interval);
      run.visits[`${seg.name}:${key}`] = { frames: list.length, flightFrames: flight.length, p50: r1(med(iv)), p95: r1(pct(iv, 0.95)), p99: r1(pct(iv, 0.99)), max: r1(Math.max(0, ...iv)), over33: iv.filter(x => x > 33.4).length, over50: iv.filter(x => x > 50).length, over100: iv.filter(x => x > 100).length, over200: iv.filter(x => x > 200).length };
    }
    for (const s of a.stalls) run.stalls.push({ seg: seg.name, visit: VISIT(GROUP(s.phase)), ...s });
    for (const l of seg.stats.links ?? []) { const k = `${seg.name}:${VISIT(GROUP(l.phase))}`; (run.programsByPhase[k] ??= []).push(`${l.name}`); (run.linkMs ??= {})[k] = r1(((run.linkMs ??= {})[k] ?? 0) + l.callMs + l.waitMs); }
  }
  report.runs.push(run);
  for (const [k, v] of Object.entries(run.visits)) { (byVisit.get(k) ?? byVisit.set(k, []).get(k)).push(v); }
}
// ───────── markdown ─────────
const L = [];
L.push(`### Frame intervals during flights/transitions (ms), median of ${runs.length} valid run(s); p50/p95/p99 median, max = worst run`);
L.push('', '| visit | frames | p50 | p95 | p99 | max (worst) | >33 ms | >50 ms | >100 ms | >200 ms |', '|---|---|---|---|---|---|---|---|---|---|');
for (const [k, vs] of [...byVisit].sort()) L.push(`| ${k} | ${med(vs.map(v => v.frames))} | ${med(vs.map(v => v.p50))} | ${med(vs.map(v => v.p95))} | ${med(vs.map(v => v.p99))} | ${Math.max(...vs.map(v => v.max))} | ${vs.map(v => v.over33).join('/')} | ${vs.map(v => v.over50).join('/')} | ${vs.map(v => v.over100).join('/')} | ${vs.map(v => v.over200).join('/')} |`);
L.push('', `### Stalls above ${MIN} ms (every run), cause = largest measured main-thread category, rest = gpu-wait`, '', '| run | visit / phase | t (ms) | interval | cause | breakdown (ms) | new programs | new geo/tex | LOD | LoAF / slow GL |', '|---|---|---|---|---|---|---|---|---|---|');
for (const r of report.runs) for (const s of r.stalls) L.push(`| ${r.run} | ${s.visit} / ${s.phase.replace(/^[^:]*:/, '')} | ${s.t} | ${s.interval} | ${s.cause} | ${JSON.stringify(s.breakdown).replace(/[{}"]/g, '')} | ${s.newPrograms.length || ''}${s.newPrograms.length ? ' (' + s.newPrograms.join(', ') + ')' : ''} | ${s.dGeo || 0}/${s.dTex || 0} | ${s.lod ? 'yes' : ''} | ${[...s.loaf, ...s.slowGl].slice(0, 3).join('; ')} |`);
const causeCount = {}; for (const r of report.runs) for (const s of r.stalls) { const k = `${s.visit}|${s.cause}`; causeCount[k] = (causeCount[k] ?? 0) + 1; }
L.push('', '### Stalls by visit and cause (all runs)', '', '| visit | cause | count |', '|---|---|---|'); for (const [k, n] of Object.entries(causeCount).sort()) L.push(`| ${k.split('|')[0]} | ${k.split('|')[1]} | ${n} |`);
L.push('', '### Programs', '', '| run | at load+2.5 s | at end | programs linked by phase (count, total link+wait ms) |', '|---|---|---|---|');
for (const r of report.runs) L.push(`| ${r.run} | ${r.bootCensus?.programs} | ${r.end?.programs} | ${Object.entries(r.programsByPhase).map(([k, v]) => `${k}: ${v.length} (${r.linkMs?.[k]} ms)`).join(', ') || '0'} |`);
L.push('', `Load average (1 min) before/after each run: ${report.runs.map(r => `${r.loadBefore}/${r.loadAfter}`).join(', ')}. GPU: ${report.runs[0]?.gpu}. ${report.runs[0]?.mobile ? 'EMULATED mobile (not a phone).' : 'Desktop, not a phone.'}`);
const md = L.join('\n'); console.log(md);
if (opt('--out')) await writeFile(opt('--out'), md + '\n');
if (opt('--json')) await writeFile(opt('--json'), JSON.stringify(report));
