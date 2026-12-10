// V10 diagnostic: aim at a screen pixel of a pose, then fly the camera to 'dist' metres in front of the hit surface and screenshot (+ report geometry facts of the hit mesh).
// Usage: node --experimental-websocket scripts/v10/probe-closeup.mjs <url> '<pose json>' x y dist out.jpg [fov]
import { launch, waitLoaded, setCamera, sleep } from '../v9/cdp.mjs';
const [url, poseJson, xs, ys, dist, out, fov = '40'] = process.argv.slice(2); const pose = JSON.parse(poseJson);
const page = await launch({ port: 9742, width: 1440, height: 900 });
await page.send('Page.navigate', { url: `${url}${url.includes('?') ? '&' : '?'}intro=0` }); await waitLoaded(page); await sleep(2000);
await page.evaluate('window.__iacovone.skipIntro()'); await setCamera(page, pose); await sleep(1000);
const info = await page.evaluate(`(() => { const a = window.__iacovone, T = a.THREE, rc = new T.Raycaster(); rc.setFromCamera(new T.Vector2(${xs} / 1440 * 2 - 1, -(${ys} / 900) * 2 + 1), a.camera);
  const h = rc.intersectObjects(a.scene.children, true).find(h => h.object.isMesh && h.object.visible); if (!h) return null;
  const n = h.face.normal.clone().transformDirection(h.object.matrixWorld); const p = h.point.clone(); const g = h.object.geometry;
  const cam = p.clone().addScaledVector(n, Math.sign(n.dot(a.camera.position.clone().sub(p))) * ${dist}); a.director.cancel(); a.controls.minDistance = 0; a.controls.minPolarAngle = 0; a.controls.maxPolarAngle = Math.PI; a.camera.near = 0.2; a.camera.position.copy(cam); a.controls.target.copy(p); a.camera.fov = ${fov}; a.camera.updateProjectionMatrix(); a.controls.update(); a.camera.lookAt(p);
  return { obj: h.object.name, point: p.toArray().map(v => +v.toFixed(2)), normal: n.toArray().map(v => +v.toFixed(2)), verts: g.attributes.position.count, idx: g.index?.count, attrs: Object.keys(g.attributes), mat: h.object.material.name, side: h.object.material.side }; })()`);
console.log(JSON.stringify(info)); await sleep(1500); await page.shot(out); await page.close();
