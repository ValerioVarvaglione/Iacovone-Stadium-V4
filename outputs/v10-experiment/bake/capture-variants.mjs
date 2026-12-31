// R2 BAKING: Three.js captures (1440x900 canvas, UI hidden, same camera per view) + renderer.info/frame-time of every variant.
// Usage (dev server on :5199, ONE Chrome, closed at the end):  node --experimental-websocket capture-variants.mjs [outDir=docs/v10/r2/baking]
// Machine/GPU are recorded from UNMASKED_RENDERER_WEBGL; mobile is NOT tested here.  Files: threejs__<variant>__<view>.jpg, baking-measure.json
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'; import { resolve, join } from 'node:path';
import { launch, waitLoaded, sleep } from '/Users/valerio/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4/outputs/iacovone-viewer/scripts/v9/cdp.mjs';
const ROOT = '/Users/valerio/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4/', PUB = ROOT + 'outputs/iacovone-viewer/public/v10/', TEX = ROOT + 'work/v10/exp/bake/tex/', ENC = ROOT + 'work/v10/exp/bake/enc/';
const OUT = resolve(process.argv[2] ?? ROOT + 'docs/v10/r2/baking'); mkdirSync(OUT, { recursive: true });
copyFileSync(TEX + 'v10bk_lm_sky.png', PUB + 'r2-bake-lm-sky.png'); copyFileSync(TEX + 'v10bk_lm_sun.png', PUB + 'r2-bake-lm-sun.png'); copyFileSync(ROOT + 'work/v10/exp/bake/hp-coarse.glb', PUB + 'r2-bake-geo.glb');
mkdirSync(PUB + 'r2-bake-enc', { recursive: true }); for (const f of readdirSync(ENC)) copyFileSync(ENC + f, PUB + 'r2-bake-enc/' + f);
const LIB = readFileSync(new URL('./page-lib.js', import.meta.url), 'utf8');
const VIEWS = {
  wide:  { position: [-13, 3.4, 0.4], target: [0, 1.5, 0], fov: 36, box: [[-0.5, 0, -4.3], [1.6, 3.8, 5.3]] },
  skin:  { position: [-1.7, 1.9, 0.5], target: [0, 1.7, 0.35], fov: 42, box: [[-0.05, 0.05, -1.3], [0.05, 3.8, 1.3]] },
  stair: { position: [-2.7, 1.5, 2.3], target: [0.9, 0.35, 4.1], fov: 48, box: [[-0.05, 0, 2.7], [1.6, 0.7, 5.3]] },
  plate: { position: [-1.4, 1.7, -3.8], target: [0, 0.17, -3.8], fov: 42, box: [[-0.5, 0.05, -4.3], [0.5, 0.3, -3.3]] },
  far:   { position: [-45, 5, 0], target: [0, 1.8, 1.0], fov: 20, box: [[-0.5, 0, -4.3], [1.6, 3.8, 5.3]] },
};
const poseCmd = v => `(()=>{const a=window.__iacovone;a.director.cancel();Object.assign(a.controls,{minDistance:0,maxDistance:1e9,minPolarAngle:0,maxPolarAngle:Math.PI});a.camera.position.set(${v.position});a.controls.target.set(${v.target});a.camera.fov=${v.fov};a.camera.updateProjectionMatrix();a.controls.update();a.camera.lookAt(a.controls.target);a.camera.updateMatrixWorld();const cv=document.querySelector('canvas');document.querySelectorAll('body *').forEach(e=>{if(e===cv||e.contains(cv)||cv.contains(e))return;const p=getComputedStyle(e).position;if(p==='fixed'||p==='absolute')e.style.visibility='hidden'});return true})()`;
const page = await launch({ width: 1440, height: 900 });
const R = { generatedAt: new Date().toISOString(), note: 'desktop Chrome headless, Apple M1 (GPU string below), NOT a phone', shots: [], measure: {}, setup: {} };
try {
  await page.send('Page.navigate', { url: 'http://127.0.0.1:5199/?glb=r2-bake&intro=0' });
  R.setup.load_ms = await waitLoaded(page); await sleep(1500); await page.evaluate('window.__iacovone.skipIntro()'); await sleep(500);
  R.gpu = await page.evaluate(`(()=>{const g=window.__iacovone.renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return {renderer:e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):'n/a',version:g.getParameter(g.VERSION)}})()`);
  console.log('lib', await page.evaluate(LIB)); R.setup.extras = await page.evaluate('window.__bk.loadExtras()');
  R.setup.geo = await page.evaluate('window.__bk.loadGeo()'); R.setup.sep = await page.evaluate('window.__bk.buildSeparate()'); R.setup.probe = await page.evaluate('window.__bk.buildProbe(256)');
  console.log(JSON.stringify(R.setup));
  const grab = async (variant, view, { mode = 'lp', tod = 0, dyn = true, tag = variant } = {}) => {
    await page.evaluate(poseCmd(VIEWS[view])); await page.evaluate(`(()=>{const b=window.__bk; b.show('${mode}'); if('${mode}'==='lp') b.setMaterial('${variant}'); window.__iacovone.setTod(${tod}); b.dyn(${dyn}); window.__iacovone.renderer.shadowMap.needsUpdate=true; return true})()`);
    await sleep(500); await page.evaluate('new Promise(r=>requestAnimationFrame(()=>{window.__iacovone.renderer.shadowMap.needsUpdate=true;window.__bk.renderNow();requestAnimationFrame(r)}))');
    const file = `threejs__${tag}__${view}${tod ? '-night' : ''}.jpg`; for (let k = 0; k < 4; k++) { try { await page.shot(join(OUT, file), 90); break; } catch (e) { console.log('shot retry', file, k); await sleep(1500); await page.evaluate('window.__iacovone.setTod(' + tod + ')'); } }
    const rect = await page.evaluate(`window.__bk.rect(${JSON.stringify(VIEWS[view].box)})`); R.shots.push({ file, variant, view, mode, tod, dyn, rect }); return file;
  };
  await page.evaluate('window.__bk.renderNow = () => window.__iacovone.renderer.render(window.__iacovone.scene, window.__iacovone.camera)');
  for (const view of Object.keys(VIEWS)) for (const v of ['c0', 'n', 'nao']) await grab(v, view);
  for (const view of ['skin', 'stair', 'plate', 'wide']) await grab('nao', view, { mode: 'geo', tag: 'geo' });
  for (const view of ['skin', 'plate', 'wide']) await grab('probe', view);
  for (const view of ['stair', 'plate']) { await grab('lm_dbl', view); await grab('lmsky_ao', view); await grab('lm_only', view, { dyn: false }); }
  for (const view of ['stair', 'skin']) { await grab('nao', view, { tod: 1 }); await grab('lm_only', view, { tod: 1, dyn: false, tag: 'lm_only' }); }
  await grab('nao', 'far', { mode: 'sep', tag: 'sep' });
  // ---- numbers: draw calls, triangles, programs, frame time (A/B alternated, 3 rounds, view skin + far)
  const meas = async (key, variant, mode, view, extra = '') => {
    await page.evaluate(poseCmd(VIEWS[view])); await page.evaluate(`(()=>{const b=window.__bk; b.show('${mode}'); if('${mode}'==='lp') b.setMaterial('${variant}'); window.__iacovone.setTod(0); ${extra}; return true})()`); await sleep(300);
    return { full: await page.evaluate('window.__bk.measure(20)'), isolated: await page.evaluate('window.__bk.measureIsolated(20)') };
  };
  const cases = [['c0', 'lp', 'c0'], ['n', 'lp', 'n'], ['nao', 'lp', 'nao'], ['lmsky_ao', 'lp', 'lmsky_ao'], ['lm_dbl', 'lp', 'lm_dbl'], ['probe', 'lp', 'probe'], ['geo', 'geo', 'nao'], ['sep', 'sep', 'nao']];
  for (const view of ['skin', 'far']) for (let round = 0; round < 3; round++) for (const [key, mode, variant] of cases) { (R.measure[`${view}/${key}`] ??= []).push(await meas(key, variant, mode, view)); }
  // the baseline of the SAME frame without the sample at all
  for (const view of ['skin', 'far']) { await page.evaluate(poseCmd(VIEWS[view])); await page.evaluate("window.__bk.show('none'); window.__iacovone.setTod(0)"); await sleep(300); R.measure[`${view}/none`] = [{ full: await page.evaluate('window.__bk.measure(20)') }]; }
  R.info = await page.evaluate(`(()=>{const i=window.__iacovone.renderer.info;return {textures:i.memory.textures,geometries:i.memory.geometries,programs:i.programs.length}})()`);
  // ---- decode time of each encoding (browser createImageBitmap, median of 5)
  R.decode = await page.evaluate(`(async()=>{const files=${JSON.stringify(readdirSync(ENC).filter(f => /\.(png|jpeg|webp|avif)$/.test(f)))};const out={};for(const f of files){const blob=await (await fetch('/v10/r2-bake-enc/'+f)).blob();const ts=[];for(let i=0;i<6;i++){const t=performance.now();const b=await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'});ts.push(performance.now()-t);b.close();}ts.shift();ts.sort((a,b)=>a-b);out[f]={bytes:blob.size,median_ms:+ts[2].toFixed(2)};}return out})()`);
  // upload cost of one 1024x1024 RGBA texture (texImage2D + mips), median of 5
  R.upload = await page.evaluate(`(()=>{const gl=window.__iacovone.renderer.getContext();const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d');g.fillStyle='#808080';g.fillRect(0,0,1024,1024);const ts=[];for(let i=0;i<6;i++){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);const t0=performance.now();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);gl.finish();ts.push(performance.now()-t0);gl.deleteTexture(t);}ts.shift();ts.sort((a,b)=>a-b);return {median_ms:+ts[2].toFixed(2)}})()`);
  writeFileSync(join(OUT, 'baking-measure.json'), JSON.stringify(R, null, 1)); console.log('done', R.shots.length, 'shots');
} finally { await page.close(); }
