// V10 environment sample: capture poses (poses-env-sample.json) and VERIFY that the page shows the intended GLB (object-name probe), because a shared CDP port once attached two agents to the same page.
// Usage: node --experimental-websocket scripts/v10/capture-env-sample.mjs <url> <outDir> <prefix> <poses.json> <expect: V10U|none> [night]
import { mkdir, readFile } from 'node:fs/promises'; import { resolve, join } from 'node:path';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const [url, outArg, tag, posesFile, expect, ...rest] = process.argv.slice(2); const out = resolve(outArg); await mkdir(out, { recursive: true });
const VIEWS = JSON.parse(await readFile(posesFile, 'utf8'));
const page = await launch({ width: 1440, height: 900 });
await page.send('Page.navigate', { url: url + (url.includes('?') ? '&' : '?') + 'intro=0' });
await waitLoaded(page); await sleep(2500); await page.evaluate('window.__iacovone.skipIntro()');
if (rest.includes('night')) { await page.evaluate('window.__iacovone.setTod(1)'); await sleep(800); }
const probe = await page.evaluate(`(()=>{let n=0,p=0,t=0;window.__iacovone.scene.traverse(o=>{if(o.isMesh){if(o.name.startsWith('V10U_'))n++;if(o.name.startsWith('URB_pilot_397712292'))p++;}});return {url:location.href,v10u:n,pilot:p,env:!!window.__urban}})()`);
console.log('probe', JSON.stringify(probe));
if ((expect === 'V10U') !== (probe.v10u > 0)) { console.error('WRONG PAGE CONTENT for', url); await page.close(); process.exit(2); }
for (const v of VIEWS) { await page.evaluate(v.cmd); await sleep(1100); await page.evaluate('window.__iacovone.requestRender?.()'); await sleep(500); await page.shot(join(out, `${tag}-${v.name}.jpg`)); const info = await page.evaluate('(()=>{const a=window.__iacovone;a.renderer.info.autoReset=false;a.renderer.info.reset();a.renderer.render(a.scene,a.camera);const r=a.renderer.info.render;a.renderer.info.autoReset=true;return {calls:r.calls,triangles:r.triangles}})()'); console.log('INFO', v.name, JSON.stringify(info)); }
console.log('ok', VIEWS.length); await page.close();
