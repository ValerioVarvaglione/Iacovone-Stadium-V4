// shared helpers for the ML capture scripts: robust to Vite full reloads (other agents edit src/ while we shoot) and canvas-only capture
import { writeFile } from 'node:fs/promises';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
export const FREE = '(()=>{const c=__iacovone.controls; c.minDistance=0.1; c.maxDistance=1e5; c.maxPolarAngle=Math.PI})()';
export const LIMITED = '(()=>{const c=__iacovone.controls; c.minDistance=70; c.maxDistance=470; c.maxPolarAngle=1.3194689})()';
export async function open(url, { width = 1440, height = 900, dpr = 1, mobile = false } = {}) {
  const page = await launch({ width, height, dpr, mobile });
  const boot = async () => { await page.send('Page.navigate', { url: `${url}${url.includes('?') ? '&' : '?'}intro=0` }); await waitLoaded(page); await sleep(2500); await page.evaluate('window.__iacovone.skipIntro(); window.__mlTok = 1'); };
  await boot();
  const alive = async () => (await page.evaluate('window.__mlTok === 1 && window.__iacovone?.state?.().loaded === true')) === true;
  /** run fn(); if the page reloaded meanwhile (Vite HMR full reload), reboot and rerun (max 3 times) */
  async function guarded(fn, setup) { for (let i = 0; i < 3; i++) { if (!(await alive())) { await boot(); if (setup) await setup(); } await fn(); if (await alive()) return true; } return false; }
  const canvasShot = async (file) => { const d = await page.evaluate('(()=>{const a=window.__iacovone; a.renderer.render(a.scene,a.camera); return a.renderer.domElement.toDataURL("image/jpeg",0.92)})()'); await writeFile(file, Buffer.from(d.split(',')[1], 'base64')); };
  return { page, boot, alive, guarded, canvasShot };
}
export const setPose = async (page, v) => {
  if (v.hero) return page.evaluate(`${LIMITED}; window.__iacovone.seek('sector', { sector: 'west' }); window.__iacovone.seek('explore')`);
  await page.evaluate(v.free ? FREE : LIMITED);
  return page.evaluate(`(() => { const a = window.__iacovone; a.director.cancel(); a.camera.position.set(${v.position.join(',')}); a.controls.target.set(${v.target.join(',')}); ${v.fov ? `a.camera.fov=${v.fov}; a.camera.updateProjectionMatrix();` : ''} a.controls.update(); a.camera.lookAt(a.controls.target); return true; })()`);
};
