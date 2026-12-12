// R2 / PERF: markdown table LOW/MEDIUM/HIGH from a bench-r2 "runs" file made with --quality LOW|MEDIUM|HIGH (same scene, same poses; mobile EMULATED = desktop M1 GPU).
// Usage: node scripts/v10r2/profiles-table-r2.mjs mobile-emu-published-profiles.json [--out table.md]
import { readFile, writeFile } from 'node:fs/promises';
const args = process.argv.slice(2), j = JSON.parse(await readFile(args[0], 'utf8')), runs = j.runs, o = args.indexOf('--out');
const L = [`Modalita: ${runs[0].mode}. GPU: ${runs[0].gpu}. Un run per profilo (campione piccolo).`, '', `| Posa | ${runs.map(r => `${r.quality} ms · call · tri · DPR`).join(' | ')} |`, `|---|${runs.map(() => '---').join('|')}|`];
for (const p of runs[0].poses) L.push(`| ${p.pose} | ${runs.map(r => { const q = r.poses.find(x => x.pose === p.pose); return `${q.msPerFrameMedian} · ${q.drawCalls} · ${q.triangles} · ${q.dprAfter}`; }).join(' | ')} |`);
L.push(`| payload KB (a regime) | ${runs.map(r => r.payloadSettled.totalKB).join(' | ')} |`, `| heap MB | ${runs.map(r => r.heapAfterGcMB).join(' | ')} |`, `| programmi a fine prova | ${runs.map(r => r.programsFinal).join(' | ')} |`);
const md = L.join('\n') + '\n'; if (o > 0) await writeFile(args[o + 1], md); console.log(md);
