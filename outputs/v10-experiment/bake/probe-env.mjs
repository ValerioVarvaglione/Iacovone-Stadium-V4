// R2 BAKING: size of the viewer's own IBL maps (for the probe comparison).  node --experimental-websocket probe-env.mjs
import { launch, waitLoaded, sleep } from '/Users/valerio/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4/outputs/iacovone-viewer/scripts/v9/cdp.mjs';
const page = await launch({ width: 1440, height: 900 });
try {
  await page.send('Page.navigate', { url: 'http://127.0.0.1:5199/?glb=r2-bake&intro=0' }); await waitLoaded(page); await sleep(2500);
  console.log(JSON.stringify(await page.evaluate(`(()=>{const a=window.__iacovone,s=a.scene;const e=s.environment;a.setTod(0);const d=s.environment;a.setTod(1);const n=s.environment;a.setTod(0);const f=t=>t?{w:t.image?.width,h:t.image?.height,type:t.type,format:t.format,mapping:t.mapping,intensity:s.environmentIntensity}:null;return {day:f(d),night:f(n),envIntensityDay:(a.setTod(0),s.environmentIntensity)}})()`)));
} finally { await page.close(); }
