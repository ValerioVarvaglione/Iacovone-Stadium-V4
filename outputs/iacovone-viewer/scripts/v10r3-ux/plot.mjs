// R3 UX: SVG graphs (speed, angular rate, acceleration over time) of every transition: reference (cam=fast, R2) vs Smooth vs Cinematic, from docs/v10/r3/ux/kin/*.json (deterministic 240 Hz kinematics).
// Usage: node scripts/v10r3-ux/plot.mjs [--dir docs/v10/r3/ux]   (SVGs next to the data; png.mjs converts them with headless Chrome)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), dir = resolve(args.includes('--dir') ? args[args.indexOf('--dir') + 1] : resolve(here, '../../../../docs/v10/r3/ux'));
const load = n => JSON.parse(readFileSync(resolve(dir, 'kin', `${n}.json`), 'utf8'));
const P = { fast: load('fast'), smooth: load('smooth'), cinematic: load('cinematic') };
const COL = { fast: '#c0392b', smooth: '#1f6feb', cinematic: '#e08a00' }, NAME = { fast: 'attuale (cam=fast, R2)', smooth: 'Smooth', cinematic: 'Cinematic' };
const sub = (a, b) => a.map((v, i) => v - b[i]), nrm = a => Math.hypot(...a);
const qAng = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * 180 / Math.PI;
function series(fr) {   // [{t(ms), v, w, a}] at the midpoints, t relative to the first frame; speed in m/s, angular in deg/s, acceleration = dv/dt
  const out = []; for (let i = 1; i < fr.length; i++) { const dt = (fr[i].ts - fr[i - 1].ts) / 1000; out.push({ t: (fr[i].ts + fr[i - 1].ts) / 2 - fr[0].ts, v: nrm(sub(fr[i].p, fr[i - 1].p)) / dt, w: qAng(fr[i].q, fr[i - 1].q) / dt }); }
  for (let i = 1; i < out.length; i++) out[i].a = (out[i].v - out[i - 1].v) / ((out[i].t - out[i - 1].t) / 1000); out[0].a = 0; return out;
}
const labels = P.fast.transitions.map(t => t.label);
const W = 920, PH = 150, M = { l: 62, r: 20, t: 34, b: 28 }, gap = 26;
mkdirSync(resolve(dir, 'graphs'), { recursive: true });
const index = [];
for (const label of labels) {
  const data = Object.fromEntries(Object.keys(P).map(k => [k, P[k].transitions.find(t => t.label === label)]));
  if (!data.fast?.frames60 || !data.smooth?.frames60 || !data.cinematic?.frames60) continue;
  const S = Object.fromEntries(Object.keys(data).map(k => [k, series(data[k].frames60)]));
  const tmax = Math.max(...Object.values(S).map(s => s.at(-1).t)), height = M.t + 3 * PH + 2 * gap + M.b;
  const panels = [['v', 'velocità lineare (m/s)', 1], ['w', 'velocità angolare della vista (°/s)', 1], ['a', 'accelerazione lineare (m/s²) = dv/dt', 1]];
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}" font-family="Helvetica,Arial,sans-serif" font-size="11"><rect width="100%" height="100%" fill="#fff"/>`;
  svg += `<text x="${M.l}" y="18" font-size="14" font-weight="700">${label}</text>`;
  let lx = W - M.r; for (const k of ['cinematic', 'smooth', 'fast']) { const txt = `${NAME[k]} ${Math.round(data[k].plannedMs)} ms`; lx -= txt.length * 6.2 + 30; svg += `<line x1="${lx}" x2="${lx + 18}" y1="14" y2="14" stroke="${COL[k]}" stroke-width="2.5"/><text x="${lx + 22}" y="18" fill="#222">${txt}</text>`; }
  panels.forEach(([key, title, _], pi) => {
    const y0 = M.t + pi * (PH + gap), all = Object.values(S).flatMap(s => s.map(p => p[key])), lo = key === 'a' ? Math.min(0, ...all) : 0, hi = Math.max(...all) * 1.08 || 1, x = t => M.l + t / tmax * (W - M.l - M.r), y = v => y0 + PH - (v - lo) / (hi - lo) * PH;
    svg += `<text x="${M.l}" y="${y0 - 6}" fill="#444">${title}</text><rect x="${M.l}" y="${y0}" width="${W - M.l - M.r}" height="${PH}" fill="#fafafa" stroke="#ccc"/>`;
    for (let g = 0; g <= 4; g++) { const v = lo + (hi - lo) * g / 4; svg += `<line x1="${M.l}" x2="${W - M.r}" y1="${y(v)}" y2="${y(v)}" stroke="#e5e5e5"/><text x="${M.l - 6}" y="${y(v) + 4}" text-anchor="end" fill="#666">${Math.abs(v) >= 100 ? Math.round(v) : v.toFixed(1)}</text>`; }
    if (key === 'a') svg += `<line x1="${M.l}" x2="${W - M.r}" y1="${y(0)}" y2="${y(0)}" stroke="#999"/>`;
    for (const k of ['fast', 'smooth', 'cinematic']) { svg += `<polyline fill="none" stroke="${COL[k]}" stroke-width="2" points="${S[k].map(p => `${x(p.t).toFixed(1)},${y(p[key]).toFixed(1)}`).join(' ')}"/>`; }
    if (pi === 2) for (let g = 0; g <= 5; g++) { const t = tmax * g / 5; svg += `<text x="${x(t)}" y="${y0 + PH + 16}" text-anchor="middle" fill="#666">${Math.round(t)} ms</text>`; }
  });
  svg += '</svg>';
  const file = `graphs/${label.slice(0, 2)}-${label.slice(3).replace(/[^\wàèéìòù]+/gi, '-').toLowerCase()}.svg`; writeFileSync(resolve(dir, file), svg); index.push({ label, file });
}
writeFileSync(resolve(dir, 'graphs', 'index.json'), JSON.stringify(index, null, 1)); console.log(index.length, 'graphs');
