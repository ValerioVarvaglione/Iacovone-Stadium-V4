// NX-4.3.1 · Films of the PUBLIC page from the first frame to the confirmation, made by touching what is visible. node --experimental-websocket scripts/nx4/filmati.mjs <folder> [name …] · two at a time; alone with --uno
// Earlier versions for the memory of the browser: NX_V411=<folder of the page> NX_V42=<folder of the page>
import { mkdir, writeFile } from 'node:fs/promises'; import { person, sheet, sleep } from './persona.mjs'; import { LINES, serve } from './serve.mjs';
const [out, ...names] = process.argv.slice(2).filter(a => !a.startsWith('--')), alone = process.argv.includes('--uno'); await mkdir(out, { recursive: true });
const SHOW = 'document.documentElement.dataset.show', filmed = p => p.until(`${SHOW}==='ui'&&document.querySelector('[data-do=event]')?.checkVisibility()`, 60000);
/** the purchase at the pace of a calm person: what is chosen is seen before going on */
async function buy(p, { from = 'event' } = {}) { const z = p.size, on = async (s, ms = 1100) => { await sleep(ms); await p.tap(s); };
  if (from === 'event') { await sleep(500); await p.drag(z.width * 0.3, z.height * (z.mobile ? 0.24 : 0.5), z.width * 0.22, 0, 30); await on('[data-do=event][data-a=campionato]', 900); }
  if (from !== 'cart') { await on('[data-k=find]', 1500); await on('[data-do=seeResult][data-a="0"]', 1700); await on('#dock .btn.main', 2300); await p.until("document.querySelectorAll('.stub li').length===2"); }
  await on('[data-do=toPay]', 1500); await on('[data-do=confirm]', 1300); await p.until("/Non hai acquistato nulla/.test(document.querySelector('#view').innerText)"); await sleep(1500); }
const choose = async p => { await p.tap('#open [data-do=buy]'); await p.tap('[data-do=event][data-a=campionato]'); await p.tap('[data-k=find]'); await p.tap('[data-do=pickResult][data-a="0"]'); await p.until("document.querySelectorAll('.stub li').length===2"); };
const away = async p => { await p.go('about:blank'); await sleep(500); }, old = dir => async (p, net, url) => { if (!dir) throw new Error('manca la cartella della versione precedente'); net.dist = dir; net.stale = true; await p.go(url); await sleep(9000); await away(p); net.dist = undefined; };
const CASES = {
  'desktop-prima-visita': { size: 'desk' }, 'telefono-prima-visita': { size: 'phone' },
  'desktop-visita-successiva': { size: 'desk', async before(p, n, u) { await p.go(u); await filmed(p); await away(p); } },
  'telefono-visita-successiva': { size: 'phone', async before(p, n, u) { await p.go(u); await filmed(p); await away(p); } },
  'memoria-da-NX-4.1.1': { size: 'phone', before: old(process.env.NX_V411) }, 'memoria-da-NX-4.2': { size: 'desk', before: old(process.env.NX_V42) },
  'telefono-4G': { size: 'phone', line: LINES['4G'] }, 'telefono-rete-lenta': { size: 'phone', line: { rtt: 300, mbit: 0.8 }, slow: true },
  'link-diretto-a-una-partita': { size: 'phone', hash: '#/campionato', film: false, from: 'areas' }, 'acquisto-ripreso-dal-carrello': { size: 'phone', async before(p, n, u) { await p.go(u); await sleep(600); await choose(p); await away(p); }, film: false, from: 'resume' },
};
const all = []; async function one(name) { const c = CASES[name], net = { missing: [], line: c.line }, sv = await serve(net), p = await person({ size: c.size }), r = { nome: name, ok: false }; try {
    await c.before?.(p, net, sv.url); const f = await p.film(`${out}/${name}.mp4`), t0 = Date.now(), at = () => +((Date.now() - t0) / 1e3).toFixed(2); p.go(sv.url + (c.hash ?? ''));
    r.pulsanti = (await p.until("document.querySelector('[data-do=buy]')?.checkVisibility()||document.querySelector('[data-do=event]')?.checkVisibility()", 60000)) ? at() : null;
    if (c.film === false) { await p.until("document.querySelector('#view h2')", 60000); r.apertura = await p.ev(`${SHOW}==='film'`); r.negozio = at(); await sleep(1200); } else { r.volo = (await p.until("document.documentElement.dataset.film!==undefined", 90000)) ? at() : null; r.negozio = (await p.until("document.querySelector('[data-do=event]')?.checkVisibility({opacityProperty:true,visibilityProperty:true})&&document.documentElement.dataset.show!=='film'", 90000)) ? at() : null; }
    if (c.from === 'resume') { await sleep(900); await p.tap('.cart-b'); await buy(p, { from: 'cart' }); } else await buy(p, { from: c.from }); r.fine = at(); r.stato = await p.state(); const s = await f.stop(1); Object.assign(r, { fotogrammi: s.frames, errori: p.errs, mancanti: net.missing, ok: !p.errs.length && !net.missing.length && r.stato.v === 'done' }); sheet(`${out}/${name}.mp4`, `${out}/${name}.jpg`, Math.max(0.5, Math.ceil((r.fine + 1) / 64 * 4) / 4)); } catch (e) { r.errore = String(e.message ?? e).slice(0, 400); await p.shot(`${out}/${name}-errore.jpg`).catch(() => {}); } finally { await p.close(); sv.close(); } all.push(r); console.log(JSON.stringify(r)); }
const q = names.length ? [...names] : Object.keys(CASES); await Promise.all((alone ? [0] : [0, 1]).map(async () => { while (q.length) await one(q.shift()); })); await writeFile(`${out}/filmati${names.length ? `-${names.length}` : ''}.json`, JSON.stringify(all, null, 1)); console.log(`${all.filter(r => r.ok).length}/${all.length}`); process.exit(all.every(r => r.ok) ? 0 : 1);
