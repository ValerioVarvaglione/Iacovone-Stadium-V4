// R3 UX: per-frame camera recording (position, quaternion, target, FOV, rAF timestamp, fades) for every transition of the path, then cinematic metrics.
// Usage: node --experimental-websocket scripts/v10r3-ux/record-camera.mjs <profile: v9|fast|smooth|cinematic> [--mobile] [--sector west] [--out dir]
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
import { open, sleep, stats, kinematics } from './lib.mjs';
const args = process.argv.slice(2), profile = args[0] ?? 'fast', mobile = args.includes('--mobile'), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const sector = opt('--sector', 'west'), here = dirname(fileURLToPath(import.meta.url)), out = resolve(opt('--out', resolve(here, '../../../../docs/v10/r3/ux/camera')));
await mkdir(out, { recursive: true });
const S = sector, T = [
  ['01 Esterno → Settore', `a.go('sector')`],
  ['02 Settore → Anello', `a.go('sector',{sector:'${S}'})`],
  ['03 Anello → Area', `a.go('seats',{sector:'${S}'})`],
  ['04 Area → Anteprima dal posto', `a.go('seats',{sector:'${S}',view:'preview'})`],
  ['05 Cambio posto', `a.switchPreviewSeat(a.seats().neighbour(a.seats().byId.get(a.state().seat),1))`],
  ['06 Anteprima → Area', `a.go('seats',{sector:'${S}',view:'map'})`],
  ['07 Area → Anello', `a.go('sector',{sector:'${S}'})`],
  ['08 Anello → Settore', `a.go('sector')`],
  ['09 Settore → Esterno', `a.go('explore')`],
  ['10 Esterno → Anteprima (diretto)', `a.go('seats',{sector:'north',view:'preview'})`],
  ['11 Anteprima → Esterno (ritorno)', `a.go('explore')`],
];
const { page, header } = await open({ profile, mobile });
const res = [];
for (let rep = 0; rep < (Number(opt('--reps', 1))); rep++) for (const [label, js] of T) {
  await page.evaluate(`window.__R.start(); (() => { const a = window.__iacovone; window.__R.mark(${JSON.stringify(label)}); ${js} })(); window.__idle().then(() => 0)`);
  // poll until the page-side idle completes (travelling false for 300 ms)
  let guard = 0; await sleep(120); while (guard++ < 150) { const st = await page.evaluate('window.__iacovone.state().travelling'); if (!st) break; await sleep(60); } await sleep(450);
  const frames = await page.evaluate('window.__R.stop()');
  const first = frames.findIndex(f => f.act), lastAct = frames.map(f => f.act).lastIndexOf(true);
  const used = frames.slice(Math.max(0, first - 1), Math.min(frames.length, lastAct + 3));
  const st = used.length > 4 ? stats(used) : null;
  console.log(label.padEnd(36), JSON.stringify(st));
  res.push({ label, rep, stats: st, frames: used.map(f => ({ ts: +f.ts.toFixed(2), p: f.p.map(v => +v.toFixed(3)), q: f.q.map(v => +v.toFixed(9)), tg: f.tg.map(v => +v.toFixed(3)), fov: +f.fov.toFixed(3), act: f.act, roof: +f.roof.toFixed(3), facade: +f.facade.toFixed(3), ctx: +f.ctx.toFixed(3), cpu: +f.cpu.toFixed(2), prog: +f.prog.toFixed(4) })) });
}
await writeFile(resolve(out, `${profile}${mobile ? '-mobile' : ''}.json`), JSON.stringify({ ...header, profile, sector, transitions: res }));
void kinematics; await page.close();
