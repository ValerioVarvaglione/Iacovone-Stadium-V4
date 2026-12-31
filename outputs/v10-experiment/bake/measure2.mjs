// R2 BAKING: (a) shader programs and first-render (compile) cost of every material variant, in a FRESH page per variant;  (b) sample-only frame time against a "sample hidden" baseline in the same view;
// (c) steady-state probe capture/PMREM cost.  Output docs/v10/r2/baking/baking-measure2.json.   node --experimental-websocket measure2.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { launch, waitLoaded, sleep } from '/Users/valerio/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4/outputs/iacovone-viewer/scripts/v9/cdp.mjs';
const ROOT = '/Users/valerio/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4/', LIB = readFileSync(new URL('./page-lib.js', import.meta.url), 'utf8'), R = { generatedAt: new Date().toISOString(), programs: {}, isolated: {}, probe: {} };
const open = async () => { const page = await launch({ width: 1440, height: 900 }); await page.send('Page.navigate', { url: 'http://127.0.0.1:5199/?glb=r2-bake&intro=0' }); await waitLoaded(page); await sleep(1500); await page.evaluate('window.__iacovone.skipIntro()'); await sleep(400);
  await page.evaluate(LIB); await page.evaluate('window.__bk.loadExtras()'); return page; };
const pose = `(()=>{const a=window.__iacovone;a.director.cancel();Object.assign(a.controls,{minDistance:0,maxDistance:1e9,minPolarAngle:0,maxPolarAngle:Math.PI});a.camera.position.set(-1.7,1.9,0.5);a.controls.target.set(0,1.7,0.35);a.camera.fov=42;a.camera.updateProjectionMatrix();a.controls.update();a.camera.lookAt(a.controls.target);a.camera.updateMatrixWorld();return true})()`;
// (a) one fresh page per variant: programs before the variant is first drawn, after, and the time of that first draw (includes shader compile + texture upload)
for (const v of ['orig', 'c0', 'n', 'nao', 'lmsky_ao', 'lm_dbl', 'probe']) {
  const page = await open();
  try {
    await page.evaluate(pose); await page.evaluate('window.__iacovone.setTod(0)'); await sleep(300);
    if (v === 'probe') await page.evaluate('window.__bk.buildProbe(256)');
    R.programs[v] = await page.evaluate(`(()=>{const b=window.__bk,r=window.__iacovone.renderer,gl=r.getContext(),sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      const keys=()=>new Set(r.info.programs.map(p=>p.cacheKey));
      const render=()=>r.render(window.__iacovone.scene,window.__iacovone.camera);
      render();sync();const before=keys();const hide=[];window.__iacovone.scene.traverse(o=>{if(o.isMesh&&o.visible&&!(o===b.lp)&&!b.lp.children.includes(o)){}});
      ${v === 'orig' ? '' : `b.setMaterial('${v}');`}
      const t0=performance.now();render();sync();const first=performance.now()-t0;const after=keys();const t1=performance.now();render();sync();const second=performance.now()-t1;
      const novel=[...after].filter(k=>!before.has(k)).length;return {programs_before:before.size,programs_after:after.size,new_programs:novel,first_draw_ms:+first.toFixed(1),second_draw_ms:+second.toFixed(1)}})()`);
    console.log(v, JSON.stringify(R.programs[v]));
    if (v === 'nao') {                                       // (b) sample-only time vs hidden baseline, same view; 3 alternating rounds, 30 frames x 12 batches
      for (const [view, p] of [['skin', pose], ['far', pose.replace('-1.7,1.9,0.5', '-45,5,0').replace('0,1.7,0.35', '0,1.8,1.0').replace('fov=42', 'fov=20')]]) {
        await page.evaluate(p); await sleep(300); const rows = { sample: [], none: [] };
        for (let k = 0; k < 3; k++) for (const m of ['sample', 'none']) { await page.evaluate(`window.__bk.show('${m === 'sample' ? 'lp' : 'none'}')`); rows[m].push(await page.evaluate('window.__bk.measureIsolated(30)')); }
        R.isolated[view] = { sample: rows.sample.map(x => x.frame_ms.median), none: rows.none.map(x => x.frame_ms.median) };
      }
      await page.evaluate("window.__bk.show('lp')");
      for (const size of [128, 256, 512]) { await page.evaluate(`window.__bk.buildProbe(${size})`); const r = await page.evaluate(`window.__bk.buildProbe(${size})`); R.probe[size] = r; }    // second call = warm shaders
      console.log(JSON.stringify(R.isolated), JSON.stringify(R.probe));
    }
  } finally { await page.close(); }
}
writeFileSync(ROOT + 'docs/v10/r2/baking/baking-measure2.json', JSON.stringify(R, null, 1)); console.log('done');
