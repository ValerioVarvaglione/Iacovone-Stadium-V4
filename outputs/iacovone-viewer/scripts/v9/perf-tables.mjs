// Prints markdown tables comparing perf-baseline reports. Usage: node scripts/v9/perf-tables.mjs <a.json> <b.json> [labelA labelB]
import { readFileSync } from 'node:fs';
const [aPath, bPath, la = 'V9', lb = 'online'] = process.argv.slice(2);
const A = JSON.parse(readFileSync(aPath, 'utf8')), B = JSON.parse(readFileSync(bPath, 'utf8'));
const f = v => (v == null ? '—' : String(v).replace('.', ','));
const m = p => p.motion ? `${f(p.motion.p50)} / ${f(p.motion.p95)} / ${f(p.motion.p99)}` : '—';
console.log(`| Fase | ${la} mov. P50/P95/P99 (ms) | ${lb} mov. P50/P95/P99 (ms) | ${la} fermo (ms) | ${lb} fermo (ms) | ${la} draw | ${lb} draw | ${la} tri | ${lb} tri | ${la} long task |`);
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const p of A.phases) { const q = B.phases.find(x => x.phase === p.phase); if (!q) continue;
  console.log(`| ${p.phase} | ${m(p)} | ${m(q)} | ${f(p.static.median)} | ${f(q.static.median)} | ${p.draw} | ${q.draw} | ${Math.round(p.tri / 1000)}k | ${Math.round(q.tri / 1000)}k | ${p.motion?.longTasks ?? '—'} |`); }
console.log(`\n${la}: GPU \`${A.environment.gpu}\`, viewport ${A.emulated.viewport.join('×')}@${A.emulated.dpr}, DPR effettivo ${A.phases[0].dpr}, profilo ${A.phases[0].profile}, frame in 3 s a riposo: ${A.idleFramesIn3s}, GLB trasferito ${(A.environment.glbTransferBytes / 1048576).toFixed(2)} MB, carico ${A.loadMs} ms, geometrie ${A.phases.at(-1).geometries}, texture ${A.phases.at(-1).textures}, heap ${A.phases.at(-1).heapMB} MB`);
console.log(`${lb}: GPU \`${B.environment.gpu}\`, DPR effettivo ${B.phases[0].dpr}, frame in 3 s a riposo: ${B.idleFramesIn3s}, GLB trasferito ${(B.environment.glbTransferBytes / 1048576).toFixed(2)} MB, carico ${B.loadMs} ms, geometrie ${B.phases.at(-1).geometries}, texture ${B.phases.at(-1).textures}, heap ${B.phases.at(-1).heapMB} MB`);
