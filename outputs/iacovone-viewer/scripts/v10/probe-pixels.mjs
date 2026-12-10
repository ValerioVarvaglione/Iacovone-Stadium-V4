// V10 diagnostic: raycast screen pixels of a given camera pose and list every mesh hit (name, material, vertex colour presence).
// Usage: node --experimental-websocket scripts/v10/probe-pixels.mjs <url> '<json {position,target,fov}>' '<json [[x,y],...]>'
import { launch, waitLoaded, setCamera, sleep } from '../v9/cdp.mjs';
const [url, poseJson, ptsJson] = process.argv.slice(2); const pose = JSON.parse(poseJson), pts = JSON.parse(ptsJson);
const page = await launch({ port: 9741, width: 1440, height: 900 });
await page.send('Page.navigate', { url: `${url}${url.includes('?') ? '&' : '?'}intro=0` }); await waitLoaded(page); await sleep(2000);
await page.evaluate('window.__iacovone.skipIntro()'); await setCamera(page, pose); await sleep(1200);
const res = await page.evaluate(`(() => { const a = window.__iacovone, T = a.THREE, rc = new T.Raycaster(), out = [];
  for (const [x, y] of ${JSON.stringify(pts)}) { rc.setFromCamera(new T.Vector2(x / 1440 * 2 - 1, -(y / 900) * 2 + 1), a.camera);
    const hits = rc.intersectObjects(a.scene.children, true).filter(h => h.object.isMesh && h.object.visible).slice(0, 4).map(h => { const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
      let p = h.object, path = []; while (p && path.length < 4) { path.push(p.name); p = p.parent; }
      return { d: +h.distance.toFixed(1), path: path.join('<'), mat: m.name, color: m.color?.getHexString(), vc: !!h.object.geometry.attributes.color, alpha: m.alphaTest, tri: h.faceIndex, tr: m.transparent }; });
    out.push({ x, y, hits }); } return out; })()`);
console.log(JSON.stringify(res, null, 1)); await page.close();
