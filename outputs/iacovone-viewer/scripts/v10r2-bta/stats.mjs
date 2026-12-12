// R2 BT-A: draw calls / triangles / programs of the CURRENT frame for a few poses (Chrome headless, SwiftShader or the machine GPU: only the COUNTS are meaningful, not the time).
// Usage: node --experimental-websocket scripts/v10r2-bta/stats.mjs <url> <posesJson> [noroof]
import { readFile } from 'node:fs/promises';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const [base, viewsFile] = process.argv.slice(2); const VIEWS = JSON.parse(await readFile(viewsFile, 'utf8'));
const page = await launch({ port: 9742, width: 1440, height: 900, dpr: 1, mobile: false });
await page.send('Page.navigate', { url: `${base}${base.includes('?') ? '&' : '?'}intro=0` });
await waitLoaded(page); await sleep(2500); await page.evaluate('window.__iacovone.skipIntro()'); await page.evaluate('window.__iacovone.go("explore", { instant: true })'); await sleep(500);
const out = [];
for (const v of VIEWS) {
  await page.evaluate(`(() => { const a = window.__iacovone; a.director.cancel(); const c = a.controls; c.minDistance = 0.2; c.maxDistance = 5000; c.minPolarAngle = 0; c.maxPolarAngle = Math.PI; a.camera.position.set(${v.position.join(',')}); c.target.set(${v.target.join(',')}); a.camera.fov = ${v.fov || 45}; a.camera.updateProjectionMatrix(); c.update(); a.camera.lookAt(c.target); return true; })()`);
  await sleep(1500);
  const r = await page.evaluate(`(() => { const i = window.__iacovone.renderer.info; return JSON.stringify({ calls: i.render.calls, tris: i.render.triangles, programs: i.programs.length, geometries: i.memory.geometries, textures: i.memory.textures }); })()`);
  out.push(`${v.name}: ${r}`);
}
console.log(out.join('\n')); await page.close();
