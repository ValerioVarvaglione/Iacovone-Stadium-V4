// R2 UX: sector / ring / area outline versus the real seats, measured ON SCREEN in the real 3D view (standard step camera) and captured from the canvas with the overlay.
// For every level the outline polygon is the one the page draws (SVG, per-vertex height) and, for comparison, the same outline on one flat plane at the mean height (what V10 drew until R2).
// Measures (pixels, 4 px tolerance): share of the group's seats that fall outside the outline; number of seats of NEIGHBOURING groups (other sector, other ring, other area) that fall inside it. Occlusion is ignored (both polygons are judged the same way).
// Usage: node --experimental-websocket scripts/v10/ux-r2-contours.mjs <outdir> [--mobile] [--quality LOW|MEDIUM]
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const args = process.argv.slice(2), out = resolve(args[0]), mobile = args.includes('--mobile');
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const quality = opt('--quality', 'MEDIUM'), base = opt('--url', 'http://127.0.0.1:5199/');
const url = `${base}?glb=exp-all&clad=P&env=v10&lp=low&int=v10&cam=fast&intro=0&quality=${quality}`;
await mkdir(out, { recursive: true });
const tag = `${mobile ? 'mobile' : 'desktop'}-${quality.toLowerCase()}`;
const page = await launch({ width: mobile ? 390 : 1440, height: mobile ? 844 : 900, dpr: 1, mobile });
await page.send('Page.navigate', { url }); await waitLoaded(page); await sleep(2500);
await page.evaluate('window.__iacovone.skipIntro?.(); 0');
const INSTALL = `(async () => { if (window.__contour) return true; const g = await import('/src/sector-geometry.js'), ar = await import('/src/areas.js'), a = window.__iacovone;
  const seats = a.seats().seats, index = { byId: new Map(seats.map(s => [s.id, s])), seats };
  const fps = g.sectorFootprints(seats);
  const TOL = 4;
  const proj = (x, y, z) => { const v = new a.THREE.Vector3(x, y, z).project(a.camera), el = document.querySelector('#viewport'), w = el.clientWidth, h = el.clientHeight; return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, ok: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 }; };
  const inside = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > pt.y) !== (yj > pt.y) && pt.x < (xj - xi) * (pt.y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const edgeDist = (pt, poly) => { let best = 1e9; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[j], [bx, by] = poly[i], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((pt.x - ax) * dx + (pt.y - ay) * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(pt.x - ax - t * dx, pt.y - ay - t * dy)); } return best; };
  const polyOf = (fp, flat) => fp.points.map(([x, z], i) => { const p = proj(x, flat ? fp.y : fp.heights[i], z); return [p.x, p.y]; });
  const svgDiff = (sel, fp) => { const el = document.querySelector('#sector-overlay ' + sel), raw = el?.getAttribute('points'); if (!raw) return null; const svg = raw.split(' ').map(t => t.split(',').map(Number)), mine = polyOf(fp, false); return svg.length !== mine.length ? { vertexCountMismatch: [svg.length, mine.length] } : +Math.max(...svg.map((q, i) => Math.hypot(q[0] - mine[i][0], q[1] - mine[i][1]))).toFixed(2); };
  window.__contour = { svgDiff, fps, index, ar, proj, inside, edgeDist, polyOf, TOL,
    measure(groupSeats, foreignSeats, fp) { const r = {}; for (const [name, flat] of [['flat', true], ['perVertex', false]]) { const poly = polyOf(fp, flat);
        let gOut = 0, gN = 0, fIn = 0, fN = 0, gOutMax = 0, fInMax = 0;
        for (const s of groupSeats) { const p = proj(s.x, s.y, s.z); if (!p.ok) continue; gN++; if (!inside(p, poly)) { const d = edgeDist(p, poly); if (d > TOL) { gOut++; gOutMax = Math.max(gOutMax, d); } } }
        for (const s of foreignSeats) { const p = proj(s.x, s.y, s.z); if (!p.ok) continue; fN++; if (inside(p, poly)) { const d = edgeDist(p, poly); if (d > TOL) { fIn++; fInMax = Math.max(fInMax, d); } } }
        r[name] = { groupSeatsOnScreen: gN, groupOutsidePx: gOut, groupOutsidePct: gN ? +(100 * gOut / gN).toFixed(1) : null, groupOutsideMaxPx: +gOutMax.toFixed(1), foreignOnScreen: fN, foreignInsidePx: fIn, foreignInsideMaxPx: +fInMax.toFixed(1), vertices: poly.length }; }
      return r; } };
  return true; })()`;
await page.evaluate(INSTALL);
const rows = [];
const sectors = ['north', 'west', 'east', 'south'];
async function level(name, setup, expr, settle = 2600) {
  let m;
  for (let attempt = 0; attempt < 3; attempt++) {
    try { await page.evaluate(INSTALL); await page.evaluate(setup); await sleep(settle); m = await page.evaluate(expr); } catch (e) { m = { error: String(e) }; }
    if (m?.flat) break;
    console.log('retry', name, JSON.stringify(m).slice(0, 120));   // the dev server can reload the page when another agent saves a file: wait for the scene and start again
    await waitLoaded(page).catch(() => {}); await sleep(2500); await page.evaluate('window.__iacovone.skipIntro?.(); 0');
  }
  if (!m?.flat) { console.log('FAILED', name); return; }
  rows.push({ level: name, ...m });
  for (let i = 0; i < 3; i++) { try { await page.shot(`${out}/threejs__contour-${tag}__${name}.jpg`); break; } catch { await sleep(1500); } }
  console.log(name, JSON.stringify(m.flat), '->', JSON.stringify(m.perVertex), 'svg', m.svgVsComputedPx);
}
const flatKey = r => (r.groupOutsidePct !== undefined ? `${r.groupOutsidePct}% fuori / ${r.foreignInsidePx} estranei` : JSON.stringify(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, `${v.groupOutsidePct}%/${v.foreignInsidePx}`]))));
await level('0-settori-4', `window.__iacovone.go('sector'); 0`,
  `(() => { const C = window.__contour, S = C.index.seats, per = {}; for (const sec of ${JSON.stringify(sectors)}) per[sec] = { ...C.measure(S.filter(s => s.sector === sec), S.filter(s => s.sector !== sec), C.fps[sec].all), svgVsComputedPx: C.svgDiff('polygon[data-sector="' + sec + '"]', C.fps[sec].all) };
    const worst = k => per[Object.keys(per)[0]][k]; return { flat: Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v.flat])), perVertex: Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v.perVertex])), svgVsComputedPx: Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v.svgVsComputedPx])) }; })()`);
for (const sec of sectors) {
  for (const tier of ['L', 'U']) {
    await level(`${sec}-2-anello-${tier}`, `window.__iacovone.go('sector', { sector: '${sec}' }); document.querySelector('[data-ring="${tier}"]').click(); 0`,
      `(() => { const C = window.__contour, S = C.index.seats; return { ...C.measure(S.filter(s => s.sector === '${sec}' && s.tier === '${tier}'), S.filter(s => s.sector === '${sec}' && s.tier !== '${tier}' || s.sector !== '${sec}' && s.tier === '${tier}'), C.fps['${sec}']['${tier}']), svgVsComputedPx: C.svgDiff('polygon.ring', C.fps['${sec}']['${tier}']) }; })()`, 800);
    await level(`${sec}-3-area-${tier}`, `(() => { const a = window.__iacovone; window.__booking.booking.state.sector = null; a.go('seats', { sector: '${sec}', bookingView: 'map' }); return 0; })()`,
      `(async () => { const C = window.__contour, b = window.__booking.booking; b.state.tier !== '${tier}' && document.querySelector('#sheet [data-pane="map"] [data-tier="${tier}"]').click(); await new Promise(r => setTimeout(r, 900)); if (!b.state.area) { b.setView('area'); document.querySelector('#area-list [data-area="2"]').click(); await new Promise(r => setTimeout(r, 500)); } const area = b.state.area, set = new Set(area.seatIds), S = C.index.seats; const fp = C.ar.areaFootprint(area, C.index);
        const res = { area: area.label, ...C.measure(S.filter(s => set.has(s.id)), S.filter(s => s.sector === '${sec}' && s.tier === '${tier}' && !set.has(s.id)), fp) }; b.setView('area'); await new Promise(r => setTimeout(r, 700)); res.svgVsComputedPx = C.svgDiff('polygon.area', fp); return res; })()`, 3200);
  }
}
await writeFile(`${out}/contours-${tag}.json`, JSON.stringify(rows, null, 1));
const sum = rows.map(r => `${r.level}: flat ${flatKey(r.flat)} | perVertex ${flatKey(r.perVertex)}`).join('\n'); console.log('\n' + sum);
await page.close();
