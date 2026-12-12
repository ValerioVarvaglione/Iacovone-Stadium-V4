// luminance continuity over tod: node --experimental-websocket tod-sweep.mjs <url> <label> [step=0.01]
// per pose: mean luminance (0..255) of an 80x50 downsample of the canvas for tod 0..1; reports the largest step and where, plus the band (top 20 %) luminance step.
import { open, setPose } from './lib.mjs'; import { readFile, writeFile, mkdir } from 'node:fs/promises'; import { sleep } from '../v9/cdp.mjs';
const [url, label, stepArg] = process.argv.slice(2), step = Number(stepArg) || 0.01;
const poses = JSON.parse(await readFile(new URL('./poses2.json', import.meta.url), 'utf8')).filter(p => ['hero', 'orbit-low-sw', 'free-low-horizon-sun'].includes(p.name));
const { page } = await open(url);
const out = {};
for (const pose of poses) {
  await setPose(page, pose); await sleep(500);
  const r = await page.evaluate(`(async () => { const a = window.__iacovone, c = document.createElement('canvas'); c.width = 80; c.height = 50; const g = c.getContext('2d', { willReadFrequently: true }); const rows = [];
    for (let i = 0; i * ${step} <= 1.0001; i++) { const t = Math.min(1, i * ${step}); a.setTod(t); a.renderer.render(a.scene, a.camera); g.drawImage(a.renderer.domElement, 0, 0, 80, 50); const d = g.getImageData(0, 0, 80, 50).data; let all = 0, top = 0, n = 0, nt = 0;
      for (let y = 0; y < 50; y++) for (let x = 0; x < 80; x++) { const k = (y * 80 + x) * 4, l = 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]; all += l; n++; if (y < 10) { top += l; nt++; } }
      rows.push([+t.toFixed(3), +(all / n).toFixed(2), +(top / nt).toFixed(2)]); }
    return rows; })()`);
  let worst = { d: 0 }, worstTop = { d: 0 }; for (let i = 1; i < r.length; i++) { const d = Math.abs(r[i][1] - r[i - 1][1]), dt = Math.abs(r[i][2] - r[i - 1][2]); if (d > worst.d) worst = { d, at: r[i][0] }; if (dt > worstTop.d) worstTop = { d: dt, at: r[i][0] }; }
  const med = [...r.slice(1).map((x, i) => Math.abs(x[1] - r[i][1]))].sort((a, b) => a - b)[Math.floor(r.length / 2)];
  out[pose.name] = { worstStepMean: +worst.d.toFixed(2), at: worst.at, worstStepTop20: +worstTop.d.toFixed(2), atTop: worstTop.at, medianStep: +med.toFixed(2), ratio: +(worst.d / Math.max(med, 0.01)).toFixed(1), rows: r };
}
await mkdir(new URL('../../../../docs/v10/r2/atmosphere/', import.meta.url).pathname, { recursive: true }).catch(() => {});
await writeFile(new URL(`../../../../docs/v10/r2/atmosphere/tod-sweep-${label}.json`, import.meta.url).pathname, JSON.stringify(out));
console.log(JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { worstStepMean: v.worstStepMean, at: v.at, worstStepTop20: v.worstStepTop20, atTop: v.atTop, medianStep: v.medianStep, ratio: v.ratio }])), null, 1)); await page.close();
