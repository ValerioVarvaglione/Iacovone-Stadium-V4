// Aggregates baseline-r3-*.json (median over runs) into a compact JSON + markdown table. Usage: node scripts/next/summarize-baseline.mjs <in.json> [...]
import { readFile, writeFile } from 'node:fs/promises';
const med = v => { const s = v.filter(x => x != null).sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const rng = v => { const s = v.filter(x => x != null); return s.length ? `${Math.min(...s)}–${Math.max(...s)}` : '—'; };
for (const f of process.argv.slice(2)) {
  const j = JSON.parse(await readFile(f, 'utf8')), R = j.runs, md = [];
  const g = (fn) => R.map(fn);
  md.push(`### ${j.label} — ${R.length} sessioni, ${j.date.slice(0, 10)}, rAF ${j.uncappedRaf ? 'non limitato' : 'vsync'}`, '', `GPU: ${R[0].environment.gpu}`, '');
  const mb = x => x == null ? '—' : (x / 1e6).toFixed(2) + ' MB';
  const res = R[0].resources, by = t => res.filter(r => r.type === t).reduce((s, r) => s + r.dec, 0), byEnc = t => res.filter(r => r.type === t).reduce((s, r) => s + r.enc, 0);
  md.push('**Peso (decodificato / trasferito con gzip stile Pages)**', '', '| voce | decodificato | trasferito |', '|---|---|---|');
  for (const t of ['glb', 'js', 'css', 'texture', 'font', 'html', 'wasm', 'json']) if (by(t) || byEnc(t)) md.push(`| ${t} | ${mb(by(t))} | ${mb(byEnc(t))} |`);
  md.push(`| **totale** | ${mb(res.reduce((s, r) => s + r.dec, 0))} | ${mb(R[0].cold.net.transferredBytes)} (cache fredda) · ${mb(med(g(r => r.warm.net.transferredBytes)))} (calda) |`, '');
  md.push('**Avvio (mediana [min–max]) ms**', '', '| metrica | freddo | caldo |', '|---|---|---|');
  for (const [k, l] of [['fcpMs', 'First contentful paint'], ['firstDrawMs', 'Primo draw WebGL (cielo/clear, senza stadio)'], ['sceneLoadedMs', 'Scena caricata e interattiva (stadio visibile)'], ['longTaskMs', 'Long task totali'], ['longTaskMax', 'Long task massimo'], ['shaderLinkSyncMs', 'Link shader (sync osservato)']])
    md.push(`| ${l} | ${med(g(r => r.cold[k]))} [${rng(g(r => r.cold[k]))}] | ${med(g(r => r.warm[k]))} [${rng(g(r => r.warm[k]))}] |`);
  md.push('', '**Fasi (mediana delle sessioni)**', '', '| fase | fps med. | p50 | p95 | p99 | max | stalli >50/100/200 | draw | triangoli | programmi | heap JS MB | GPU stim. MB | costo sync/frame ms |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const name of Object.keys(R[0].phases)) { const P = R.map(r => r.phases[name]); const m = k => med(P.map(p => p.motion[k]));
    md.push(`| ${name} | ${m('fpsMedian') ?? '—'} | ${m('p50') ?? '—'} | ${m('p95') ?? '—'} | ${m('p99') ?? '—'} | ${m('max') ?? '—'} | ${P.reduce((s, p) => s + p.motion.stall50, 0)}/${P.reduce((s, p) => s + p.motion.stall100, 0)}/${P.reduce((s, p) => s + p.motion.stall200, 0)} (somma ${R.length}) | ${med(P.map(p => p.draw))} | ${med(P.map(p => p.tri))} | ${med(P.map(p => p.programs))} | ${med(P.map(p => p.heapMB))} | ${med(P.map(p => p.gpuEstimateMB))} | ${med(P.map(p => p.syncFrameMs))} |`); }
  md.push('', '**Picking R3 (THREE.Raycaster su tutte le istanze visibili), ms**', '', '| vista | mesh istanziate visibili | istanze | p50 | p95 | max |', '|---|---|---|---|---|---|');
  for (const v of Object.keys(R[0].picking)) { const P = R.map(r => r.picking[v]); md.push(`| ${v} | ${P[0].visibleInstancedMeshes} | ${P[0].visibleInstances} | ${med(P.map(p => p.p50))} | ${med(P.map(p => p.p95))} | ${med(P.map(p => p.max))} |`); }
  md.push('', `Frame disegnati a riposo in 2,5 s: ${rng(g(r => r.idleFramesIn2_5s))} (render a richiesta). Carico macchina (load average 1 min) prima/dopo: ${R.map(r => `${r.loadavgBefore[0]}→${r.loadavgAfter[0]}`).join(', ')}.`);
  const out = f.replace(/\.json$/, '.summary.md'); await writeFile(out, md.join('\n') + '\n'); console.log(md.join('\n')); console.log('\nwrote', out);
}
