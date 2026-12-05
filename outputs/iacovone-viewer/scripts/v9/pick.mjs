// Which scene object is under a pixel of a fixed camera? (debug helper for visual defects)
// Usage: node --experimental-websocket scripts/v9/pick.mjs <baseUrl> '<json: {position,target,fov,pixels:[[x,y],...]}>'   viewport 1440x900
import { launch, waitLoaded, setCamera, sleep } from './cdp.mjs';
const [base, spec] = process.argv.slice(2); const view = JSON.parse(spec);
const page = await launch({ port: 9540, width: 1440, height: 900 });
await page.send('Page.navigate', { url: `${base}?intro=0` }); await waitLoaded(page); await sleep(1500);
if (view.hero) await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.go("explore", { instant: true }); 0'); else await setCamera(page, view); await sleep(1200);
for (const [x, y] of view.pixels) {
  const r = await page.evaluate(`(() => { const a = window.__iacovone, T = a.THREE; const ndc = new T.Vector2(${x} / 1440 * 2 - 1, -(${y} / 900) * 2 + 1); const rc = new T.Raycaster(); rc.setFromCamera(ndc, a.camera);
    const hits = rc.intersectObjects(a.scene.children, true).filter(h => h.object.isMesh && h.object.visible).slice(0, 3);
    return hits.map(h => ({ name: h.object.name, parent: h.object.parent?.name, mat: h.object.material?.name, point: h.point.toArray().map(v => +v.toFixed(1)), dist: +h.distance.toFixed(1) })); })()`);
  console.log(x, y, JSON.stringify(r));
}
await page.close();
