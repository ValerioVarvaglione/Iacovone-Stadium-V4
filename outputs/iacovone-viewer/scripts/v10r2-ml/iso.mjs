// isolation captures: node --experimental-websocket iso.mjs <url> <outDir> <cases.json> <poses.json> [--pose=a,b] [--tod=0] [--case=a,b]
import { mkdir, readFile } from 'node:fs/promises'; import { resolve, join } from 'node:path';
import { open, setPose } from './lib.mjs'; import { sleep } from '../v9/cdp.mjs';
const [url, outArg, casesFile, posesFile, ...rest] = process.argv.slice(2);
const opt = k => (rest.find(a => a.startsWith(`--${k}=`)) ?? '').slice(k.length + 3);
const only = opt('pose') ? opt('pose').split(',') : null, tod = Number(opt('tod') || 0), onlyCase = opt('case') ? opt('case').split(',') : null;
const out = resolve(outArg); await mkdir(out, { recursive: true });
let VIEWS = JSON.parse(await readFile(posesFile, 'utf8')); if (only) VIEWS = VIEWS.filter(v => only.includes(v.name));
let CASES = JSON.parse(await readFile(casesFile, 'utf8')); if (onlyCase) CASES = CASES.filter(c => onlyCase.includes(c.name));
const { page, guarded, canvasShot } = await open(url);
const errs = []; let n = 0;
for (const c of CASES) for (const v of VIEWS) {
  const run = async () => {
    await setPose(page, v); await sleep(450); await page.evaluate(`window.__iacovone.setTod(${tod})`); await sleep(500); await page.evaluate(`window.__iacovone.setTod(${tod})`); await sleep(150);
    if (c.apply) { const r = await page.evaluate(c.apply); if (r?.error) errs.push(`${c.name}: ${r.error}`); }
    await canvasShot(join(out, `${c.name}__${v.name}.jpg`));
    if (c.undo) await page.evaluate(c.undo);
  };
  if (await guarded(run)) n++;
}
console.log(JSON.stringify({ n, errs })); await page.close();
