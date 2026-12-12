// R2 / PERF: markdown table from two bench-r2 JSON files (or two JSON files that each hold a "runs" array: the median of the runs is taken).
// Usage: node scripts/v10r2/compare-r2.mjs before.json after.json [--out table.md]
// Several files per side: comma-separated (a1.json,a2.json): per pose the median of the runs is used for ms/frame, counts are from the first.
import { readFile, writeFile } from 'node:fs/promises';
const args = process.argv.slice(2), [aArg, bArg] = args, outIdx = args.indexOf('--out');
if (!aArg || !bArg) throw new Error('usage: compare-r2.mjs a.json b.json [--out file.md]');
const med = a => { const s = a.filter(x => x != null).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
const load = async arg => (await Promise.all(arg.split(',').map(async f => JSON.parse(await readFile(f, 'utf8'))))).flatMap(j => (j.runs ? j.runs : [j]));
const A = await load(aArg), B = await load(bArg);
const pick = (runs, pose, key) => med(runs.map(r => r.poses.find(p => p.pose === pose)?.[key]));
const poses = A[0].poses.map(p => p.pose);
const fmt = (v, d = 2) => (v == null ? 'n/d' : Number.isInteger(v) ? String(v) : v.toFixed(d));
const delta = (a, b) => (a == null || b == null || a === 0 ? '' : ` (${b - a >= 0 ? '+' : ''}${(((b - a) / a) * 100).toFixed(0)}%)`);
const lines = [];
lines.push(`Prima: \`${A[0].label}\` (${A.length} run, ${A[0].mode}, qualita ${A[0].quality}, ${A[0].date.slice(0, 10)}) · Dopo: \`${B[0].label}\` (${B.length} run, ${B[0].mode}, qualita ${B[0].quality}, ${B[0].date.slice(0, 10)}). GPU: ${A[0].gpu} / ${B[0].gpu}.`, '');
lines.push('| Posa | ms/frame prima | ms/frame dopo | draw call | triangoli | programmi | geometrie | texture |', '|---|---|---|---|---|---|---|---|');
for (const pose of poses) {
  const cell = (k, d) => `${fmt(pick(A, pose, k), d)} → ${fmt(pick(B, pose, k), d)}${delta(pick(A, pose, k), pick(B, pose, k))}`;
  lines.push(`| ${pose} | ${fmt(pick(A, pose, 'msPerFrameMedian'))} | ${fmt(pick(B, pose, 'msPerFrameMedian'))}${delta(pick(A, pose, 'msPerFrameMedian'), pick(B, pose, 'msPerFrameMedian'))} | ${cell('drawCalls', 0)} | ${cell('triangles', 0)} | ${cell('programs', 0)} | ${cell('geometries', 0)} | ${cell('textures', 0)} |`);
}
const top = (runs, f) => med(runs.map(f));
lines.push('', '| Voce | Prima | Dopo |', '|---|---|---|');
lines.push(`| Payload trasferito a regime (KB) | ${fmt(top(A, r => r.payloadSettled.totalKB), 0)} | ${fmt(top(B, r => r.payloadSettled.totalKB), 0)}${delta(top(A, r => r.payloadSettled.totalKB), top(B, r => r.payloadSettled.totalKB))} |`);
lines.push(`| di cui GLB (KB) | ${fmt(top(A, r => r.payloadSettled.glbKB), 0)} | ${fmt(top(B, r => r.payloadSettled.glbKB), 0)} |`);
lines.push(`| Tempo a "loaded" (ms) | ${fmt(top(A, r => r.loadedMs), 0)} | ${fmt(top(B, r => r.loadedMs), 0)} |`);
lines.push(`| Heap JS dopo GC (MB) | ${fmt(top(A, r => r.heapAfterGcMB), 1)} | ${fmt(top(B, r => r.heapAfterGcMB), 1)} |`);
lines.push(`| Programmi shader a fine prova | ${fmt(top(A, r => r.programsFinal), 0)} | ${fmt(top(B, r => r.programsFinal), 0)} |`);
lines.push('', '_ms/frame = render() + readPixels(1 px), mediana di 15 render × serie, ombra non rigenerata (costo a regime). Il tempo di caricamento dipende da rete/server (dev server vs GitHub Pages). Differenze sotto ~1 ms o ~10 % sono nel rumore del campione._');
const md = lines.join('\n') + '\n'; if (outIdx > 0) await writeFile(args[outIdx + 1], md); console.log(md);
