// Does the hero keep the whole stadium inside the free area of the viewport (viewport minus the UI panel)? Several real screen sizes.
// Usage: node --experimental-websocket scripts/v9/hero-fit.mjs <baseUrl> [outDir]
import { mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { launch, waitLoaded, sleep } from './cdp.mjs';
const [base, outArg] = process.argv.slice(2); const out = outArg ? resolve(outArg) : null; if (out) await mkdir(out, { recursive: true });
const SIZES = [[390, 844, 2, true], [430, 932, 2, true], [768, 1024, 2, true], [800, 600, 1, false], [1024, 768, 1, false], [1280, 720, 1, false], [1440, 900, 1, false], [1920, 1080, 1, false]];
const rows = [];
for (const [w, h, dpr, mobile] of SIZES) {
  const page = await launch({ port: 9560, width: w, height: h, dpr, mobile });
  await page.send('Page.navigate', { url: `${base}?intro=0` }); await waitLoaded(page); await sleep(1200);
  await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.go("explore", { instant: true }); 0'); await sleep(1500);
  const r = await page.evaluate(`(() => { const a = window.__iacovone, T = a.THREE; const box = new T.Box3(); a.scene.traverse(o => { if (o.isMesh && /^(FACADE_|ROOF_|TRUSS_|BASE_V51)/.test(o.name)) box.expandByObject(o); });
    const c = []; for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) c.push(new T.Vector3(x, y, z).project(a.camera));
    const W = innerWidth, H = innerHeight, sx = v => (v.x + 1) / 2 * W, sy = v => (1 - v.y) / 2 * H;
    const xs = c.map(sx), ys = c.map(sy); const sheet = document.querySelector('#sheet')?.getBoundingClientRect(); const bar = document.querySelector('header,.appbar')?.getBoundingClientRect();
    return { W, H, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), sheet: sheet ? [sheet.left, sheet.top, sheet.right, sheet.bottom] : null, bar: bar ? bar.bottom : 0, box: [box.min.toArray().map(Math.round), box.max.toArray().map(Math.round)] }; })()`);
  const free = r.sheet && r.sheet[0] < r.W * 0.5 && r.sheet[2] < r.W * 0.6 ? { left: r.sheet[2], top: r.bar, right: r.W, bottom: r.H } : r.sheet ? { left: 0, top: r.bar, right: r.W, bottom: r.sheet[1] } : { left: 0, top: r.bar, right: r.W, bottom: r.H };
  const inside = r.x0 >= free.left - 4 && r.x1 <= free.right + 4 && r.y0 >= free.top - 4 && r.y1 <= free.bottom + 4;
  const widthFrac = (Math.min(r.x1, free.right) - Math.max(r.x0, free.left)) / (free.right - free.left);
  rows.push({ size: `${w}x${h}`, inside, stadiumBox: [r.x0, r.y0, r.x1, r.y1].map(Math.round), free: Object.values(free).map(Math.round), widthOfFreeArea: +widthFrac.toFixed(2) });
  console.log(JSON.stringify(rows.at(-1)));
  if (out) await page.shot(join(out, `hero-${w}x${h}.jpg`));
  await page.close();
}
console.log('FITS', rows.every(r => r.inside));
