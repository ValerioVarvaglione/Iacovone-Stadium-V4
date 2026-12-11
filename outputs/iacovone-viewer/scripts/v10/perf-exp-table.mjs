// Aggregates docs/v10/exp/perf/raw-*.json into perf-summary.json and Markdown tables (stdout). Medians over series.
import { readdir, readFile, writeFile } from 'node:fs/promises'; import { resolve, join } from 'node:path';
const dir = resolve(process.argv[2] ?? '../../docs/v10/exp/perf'); const files = (await readdir(dir)).filter(f => /^raw-.*\.json$/.test(f)).sort();
const raws = await Promise.all(files.map(async f => JSON.parse(await readFile(join(dir, f), 'utf8'))));
const med = a => { const v = a.filter(x => x != null).sort((x, y) => x - y); return v.length ? (v.length % 2 ? v[v.length >> 1] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : null; };
const f1 = x => (x == null ? '–' : (+x.toFixed(1)).toString()), f2 = x => (x == null ? '–' : (+x.toFixed(2)).toString()), MB = x => (x == null ? '–' : (x / 1048576).toFixed(2));
const get = (v, dev) => raws.filter(r => r.variant === v && r.tag.includes(dev));
const sum = {}; const md = [];
for (const dev of ['desktop', 'mobile']) {
  const label = dev === 'desktop' ? 'desktop 1440x900 DPR1' : 'mobile EMULATO 390x844 DPR2 touch (stessa GPU M1 desktop)';
  const V = ['A', 'B', 'C'].filter(v => get(v, dev).length); if (!V.length) continue;
  md.push(`\n#### Caricamento a freddo, ${label}\n`, '| Build | serie | tempo a "loaded" (ms) | mediana ms | byte totali a loaded (MB) | GLB (MB) | file texture separati (MB) | JS dev (MB) | heap JS dopo load+GC (MB) | load avg 1min inizio→fine |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const v of V) { const rs = get(v, dev); sum[`load-${v}-${dev}`] = { loadedMsMedian: med(rs.map(r => r.load.loadedMs)), totalMB: med(rs.map(r => r.load.netAtLoaded.totalBytes / 1048576)), glbMB: med(rs.map(r => r.load.netAtLoaded.glbBytes / 1048576)), texFilesMB: med(rs.map(r => r.load.netAtLoaded.separateTextureBytes / 1048576)), heapMB: med(rs.map(r => r.load.heapAfterLoadMB)) };
    md.push(`| ${v} | ${rs.map(r => r.series).join(',')} | ${rs.map(r => r.load.loadedMs).join(' / ')} | ${f1(med(rs.map(r => r.load.loadedMs)))} | ${f2(med(rs.map(r => r.load.netAtLoaded.totalBytes / 1048576)))} | ${f2(med(rs.map(r => r.load.netAtLoaded.glbBytes / 1048576)))} | ${f2(med(rs.map(r => r.load.netAtLoaded.separateTextureBytes / 1048576)))} | ${f2(med(rs.map(r => r.load.netAtLoaded.jsBytes / 1048576)))} | ${rs.map(r => r.load.heapAfterLoadMB).join(' / ')} | ${rs.map(r => `${r.loadStart.uptime.replace(/.*averages: /, '').split(' ')[0]}→${r.loadEnd?.load1 ?? '?'}`).join(' ; ')} |`); }
  const P = ['A', 'B'].filter(v => get(v, dev).some(r => r.poses)); if (P.length) {
    const poseNames = get('A', dev)[0]?.poses.map(p => p.pose) ?? get('B', dev)[0].poses.map(p => p.pose);
    md.push(`\n#### Pose fisse, costo del frame fermo (render + readPixels, mediana di 15; ${label})\n`, '| Posa | A ms (serie) | A mediana | B ms (serie) | B mediana | B/A | draw call A→B | triangoli A→B |', '|---|---|---|---|---|---|---|---|');
    for (const n of poseNames) { const pick = v => get(v, dev).filter(r => r.poses).map(r => r.poses.find(p => p.pose === n)).filter(Boolean); const a = pick('A'), b = pick('B'); const ma = med(a.map(x => x.stillMedianMs)), mb = med(b.map(x => x.stillMedianMs));
      sum[`pose-${n}-${dev}`] = { A: { ms: ma, calls: a[0]?.drawCalls, tris: a[0]?.triangles, p90: med(a.map(x => x.stillP90Ms)) }, B: { ms: mb, calls: b[0]?.drawCalls, tris: b[0]?.triangles, p90: med(b.map(x => x.stillP90Ms)) } };
      md.push(`| ${n} | ${a.map(x => x.stillMedianMs).join(' / ')} | ${f2(ma)} | ${b.map(x => x.stillMedianMs).join(' / ')} | ${f2(mb)} | ${ma ? f2(mb / ma) + '×' : '–'} | ${a[0]?.drawCalls}→${b[0]?.drawCalls} | ${a[0]?.triangles}→${b[0]?.triangles} |`); }
    md.push(`\n#### renderer.info e memoria (${label})\n`, '| Build | geometrie | texture (info) | programmi shader | heap JS dopo pose+GC (MB) | stima GPU texture in pagina (MB) | stima GPU geometrie (MB) | stima totale (MB) |', '|---|---|---|---|---|---|---|---|');
    for (const v of P) { const rs = get(v, dev).filter(r => r.poses); sum[`mem-${v}-${dev}`] = { geometries: rs[0].rendererInfoMemory.geometries, textures: rs[0].rendererInfoMemory.textures, programs: rs[0].rendererInfoMemory.programs, heapAfterPosesMB: med(rs.map(r => r.heapAfterPosesMB)), gpuEst: rs[0].gpuEstimateInPage };
      md.push(`| ${v} | ${rs.map(r => r.rendererInfoMemory.geometries).join('/')} | ${rs.map(r => r.rendererInfoMemory.textures).join('/')} | ${rs.map(r => r.rendererInfoMemory.programs).join('/')} | ${rs.map(r => r.heapAfterPosesMB).join(' / ')} | ${rs.map(r => r.gpuEstimateInPage.textureBytesMB).join('/')} | ${rs.map(r => r.gpuEstimateInPage.geometryBytesMB).join('/')} | ${rs.map(r => r.gpuEstimateInPage.totalEstimateMB).join('/')} |`); } }
  const F = ['A', 'B', 'C'].filter(v => get(v, dev).some(r => r.flights)); if (F.length) {
    const labels = (get('A', dev)[0] ?? get(F[0], dev)[0]).flights.map(x => x.label);
    md.push(`\n#### Transizioni di camera (${label}): durata del volo, ms/frame (intervalli rAF) e hitch >33 ms, somma su tutte le serie e i settori\n`, '| Transizione | Build | durata volo ms (mediana) | ms/frame medio | p95 | max | frame totali | hitch >33 ms | hitch >50 ms | CPU in render() medio ms |', '|---|---|---|---|---|---|---|---|---|---|');
    for (const l of labels) for (const v of F) { const fs = get(v, dev).filter(r => r.flights).map(r => r.flights.find(x => x.label === l)).filter(Boolean); if (!fs.length) continue;
      const row = { flightMs: med(fs.map(x => x.flightMsMedian)), frameMean: med(fs.map(x => x.frameMeanMs)), p95: med(fs.map(x => x.frameP95Ms)), max: Math.max(...fs.map(x => x.frameMaxMs)), frames: fs.reduce((t, x) => t + x.frames, 0), hitch33: fs.reduce((t, x) => t + x.hitchOver33ms, 0), hitch50: fs.reduce((t, x) => t + x.hitchOver50ms, 0), cpu: med(fs.map(x => x.cpuRenderMeanMs)) };
      sum[`flight-${l}-${v}-${dev}`] = row; md.push(`| ${l} | ${v} | ${f1(row.flightMs)} | ${f2(row.frameMean)} | ${f2(row.p95)} | ${f1(row.max)} | ${row.frames} | ${row.hitch33} | ${row.hitch50} | ${f2(row.cpu)} |`); } }
}
await writeFile(join(dir, 'perf-summary.json'), JSON.stringify({ files, summary: sum }, null, 1)); console.log(md.join('\n'));
