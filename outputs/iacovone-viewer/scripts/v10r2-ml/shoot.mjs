// ML R2 capture (canvas only, 1440x900, real M1 GPU): node --experimental-websocket shoot.mjs <url> <outDir> <tag> <poses.json> [--tod=0,0.5] [--pose=a,b] [--post="js after setTod"] [--ui=1 (full page shot)]
import { mkdir, readFile } from 'node:fs/promises'; import { resolve, join } from 'node:path';
import { open, setPose } from './lib.mjs'; import { sleep } from '../v9/cdp.mjs';
const [url, outArg, tag, posesFile, ...rest] = process.argv.slice(2);
const opt = k => (rest.find(a => a.startsWith(`--${k}=`)) ?? '').slice(k.length + 3);
const tods = (opt('tod') || '0').split(',').map(Number), only = opt('pose') ? opt('pose').split(',') : null, post = opt('post');
const out = resolve(outArg); await mkdir(out, { recursive: true });
let VIEWS = JSON.parse(await readFile(posesFile, 'utf8')); if (only) VIEWS = VIEWS.filter(v => only.includes(v.name));
const { page, guarded, canvasShot } = await open(url);
let n = 0;
for (const t of tods) for (const v of VIEWS) {
  const run = async () => {
    await setPose(page, v); await sleep(500); await page.evaluate(`window.__iacovone.setTod(${t})`); await sleep(700); await page.evaluate(`window.__iacovone.setTod(${t})`); await sleep(200);
    if (post) await page.evaluate(post);
    await canvasShot(join(out, `${tag}${tods.length > 1 || t ? `-t${String(t).replace('.', '')}` : ''}__${v.name}.jpg`));
  };
  if (await guarded(run)) n++;
}
const info = await page.evaluate('(() => { const r = window.__iacovone.renderer.info; return { calls: r.render.calls, tris: r.render.triangles, programs: r.programs?.length } })()');
const errs = page.events.filter(e => (e.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(e.params.type)) || e.method === 'Runtime.exceptionThrown').map(e => (e.params.args?.map(a => a.value ?? a.description).join(' ') ?? e.params.exceptionDetails?.exception?.description ?? '').slice(0, 300)).filter(t => !/Download the React|favicon/.test(t));
console.log(JSON.stringify({ ok: n, info, errs: [...new Set(errs)].slice(0, 6) })); await page.close();
