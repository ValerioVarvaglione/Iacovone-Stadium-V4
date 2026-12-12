// purchase path in both modes: node --experimental-websocket path.mjs <url> <label> <outDir>
import { open } from './lib.mjs'; import { writeFile, mkdir } from 'node:fs/promises'; import { sleep } from '../v9/cdp.mjs';
const [url, label, outDir] = process.argv.slice(2), tune = (process.argv.find(a => a.startsWith('--tune=')) || '').slice(7), todsArg = (process.argv.find(a => a.startsWith('--tods=')) || '--tods=0,1,0').slice(7).split(',').map(Number); await mkdir(outDir, { recursive: true });
const { page, canvasShot } = await open(url);
const steps = [['explore', ''], ['overview', ''], ['sector', '{sector:"west"}'], ['seats-map', '{sector:"west",view:"map"}'], ['seats-preview', '{sector:"west",view:"preview"}']];
const res = [];
if (tune) await page.evaluate(`window.__nightTune = ${tune}`);
for (const tod of todsArg) {
  for (const [n, o] of steps) {
    const js = n.startsWith('seats') ? `a.seek("seats",${o})` : n === 'overview' ? 'a.seek("explore"); a.seek("sector")' : `a.seek("${n}"${o ? ',' + o : ''})`;
    await page.evaluate(`(()=>{const a=__iacovone; a.setTod(${tod}); ${js}; a.snap?.(); a.renderer.render(a.scene,a.camera); })()`); await sleep(700);
    const st = await page.evaluate(`(()=>{const a=__iacovone; a.renderer.render(a.scene,a.camera); const c=document.createElement('canvas'); c.width=64;c.height=40; const g=c.getContext('2d',{willReadFrequently:true}); g.drawImage(a.renderer.domElement,0,0,64,40); const d=g.getImageData(0,0,64,40).data; let l=0; for(let i=0;i<d.length;i+=4) l+=0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2]; return {luma:+(l/2560).toFixed(1), programs:a.renderer.info.programs.length, calls:a.renderer.info.render.calls, fog:+a.scene.fog.density.toFixed(5), shadows:a.renderer.shadowMap.enabled}})()`);
    const f = `${label}-tod${tod}-${n}.jpg`; await canvasShot(`${outDir}/${f}`);
    res.push({ tod, step: n, ...st });
  }
}
await writeFile(`${outDir}/path-${label}.json`, JSON.stringify(res)); console.log(JSON.stringify(res)); await page.close();
