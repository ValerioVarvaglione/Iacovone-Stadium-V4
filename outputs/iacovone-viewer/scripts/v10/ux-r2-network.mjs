// R2 UX: seat selection must not wait for secondary assets (sky HDRI, ground textures, any extra GLB), and the 2D path must work on a slow connection.
// Scenario A: every secondary request (hdri/, textures/, *.glb other than the main model) is held HOLD_MS by CDP Fetch; we record when the scene is loaded, when the first seat is picked through the real UI, and how many secondary requests are still held at that moment.
// Scenario B: main model throttled with Network.emulateNetworkConditions (down kbps, latency); we record when "Continua senza 3D" appears and how long after the click the first seat is picked.
// Usage: node --experimental-websocket scripts/v10/ux-r2-network.mjs <outdir> [--mobile] [--hold 30000] [--kbps 1500]
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const args = process.argv.slice(2), out = resolve(args[0]), mobile = args.includes('--mobile');
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const HOLD_MS = Number(opt('--hold', 30000)), KBPS = Number(opt('--kbps', 1500)), MAIN = 'exp-all-web.glb';
const url = 'http://127.0.0.1:5199/?glb=exp-all&clad=P&env=v10&lp=low&int=v10&cam=fast&intro=0&quality=MEDIUM';
await mkdir(out, { recursive: true });
const tag = mobile ? 'mobile' : 'desktop';
const isSecondary = u => /\/hdri\/|\/textures\/|\.hdr(\?|$)|\.ktx2/.test(u) || (/\.glb(\?|$)/.test(u) && !u.includes(MAIN));
async function session(name, { hold = false, throttle = false }) {
  const page = await launch({ width: mobile ? 390 : 1440, height: mobile ? 844 : 900, dpr: mobile ? 2 : 1, mobile });
  const held = [], log = { name, secondaryRequestsSeen: [], notes: [] }; let stop = false;
  await page.send('Network.enable');
  if (throttle) await page.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: KBPS * 1000 / 8, uploadThroughput: 500 * 1000 / 8 });
  if (hold || throttle) await page.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  const t0 = Date.now();
  const pump = (async () => { while (!stop) { while (page.events.length) { const m = page.events.shift(); if (m.method !== 'Fetch.requestPaused') continue;
        const u = m.params.request.url, id = m.params.requestId;
        if (hold && isSecondary(u)) { log.secondaryRequestsSeen.push({ url: u.replace(/^.*\/\/[^/]+/, ''), at: Date.now() - t0 }); held.push(id); setTimeout(() => { page.send('Fetch.continueRequest', { requestId: id }).catch(() => {}); held.splice(held.indexOf(id), 1); }, HOLD_MS); }
        else page.send('Fetch.continueRequest', { requestId: id }); }
      await sleep(3); } })();
  return { page, held, log, t0, close: async () => { stop = true; await pump; await page.close(); } };
}
const clickSeatsFlow = `(async () => { const q = s => document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms)), t = {};
  const clk = async (s, ms = 450) => { const el = q(s); if (!el || el.disabled) throw new Error('missing ' + s); el.click(); await wait(ms); };
  await clk('.sector-card[data-sector="north"]', 700); t.sector = performance.now();
  await clk('#cta-primary', 700); t.area = performance.now();                       // ring step → area step
  await clk('.area-card[data-area="2"]', 300); await clk('#cta-primary', 900);       // area → seat map
  const P = window.__booking.provider, sel = window.__booking.selection, ids = [...window.__booking.booking.state.area.seatIds].filter(id => P.statusOf(id) === 'AVAILABLE').slice(10, 13);
  ids.forEach(id => sel.toggle(id)); t.seats = performance.now();
  return { picked: sel.ids(), view: window.__iacovone.state().view, step: window.__iacovone.state().step, sceneLoaded: window.__iacovone.state().loaded }; })()`;
const results = {};
/* A: secondary assets held */
{ const s = await session('A-secondary-held', { hold: true }); await s.page.send('Page.navigate', { url });
  const t = await waitLoaded(s.page, 180000).catch(() => null); const loadedAt = Date.now() - s.t0;
  await s.page.evaluate('window.__iacovone.skipIntro?.(); 0'); await sleep(600);
  const tFlow = Date.now() - s.t0, flow = await s.page.evaluate(clickSeatsFlow); const flowDone = Date.now() - s.t0;
  await s.page.shot(`${out}/threejs__network-${tag}__A-secondari-trattenuti.jpg`);
  const stillHeld = s.held.length;
  Object.assign(s.log, { holdMs: HOLD_MS, sceneLoadedAtMs: loadedAt, flowStartMs: tFlow, flowEndMs: flowDone, flowDurationMs: flowDone - tFlow, secondaryStillHeldAtFirstSeatPick: stillHeld, result: flow, ok: flow?.picked?.length === 3 && flowDone - s.t0 < HOLD_MS ? 'posti scelti prima del rilascio degli asset secondari' : 'DA VERIFICARE' });
  results.A = s.log; console.log('A', JSON.stringify({ ...s.log, secondaryRequestsSeen: s.log.secondaryRequestsSeen.length })); await s.close(); }
/* B: slow main model */
{ const s = await session('B-rete-lenta', { throttle: true }); await s.page.send('Page.navigate', { url });
  let skipAt = null; for (let i = 0; i < 400 && skipAt == null; i++) { await sleep(250); if (await s.page.evaluate('(() => { const b = document.querySelector("#skip-3d"); return !!b && !b.hidden; })()')) skipAt = Date.now() - s.t0; }
  const loadedBefore = await s.page.evaluate('window.__iacovone?.state?.().loaded === true');
  await s.page.shot(`${out}/threejs__network-${tag}__B-rete-lenta-caricamento.jpg`);
  const tClick = Date.now() - s.t0; await s.page.evaluate('document.querySelector("#skip-3d").click(); 0'); await sleep(500);
  const flow = await s.page.evaluate(clickSeatsFlow.replace("window.__iacovone.state().view", "'flat'").replace(/window\.__iacovone\.state\(\)\.step/, "'seats'").replace("window.__iacovone.state().loaded", "false")); const done = Date.now() - s.t0;
  await s.page.shot(`${out}/threejs__network-${tag}__B-rete-lenta-posti-senza-3d.jpg`);
  Object.assign(s.log, { kbps: KBPS, latencyMs: 150, skipButtonAppearedAtMs: skipAt, modelLoadedWhenButtonShown: loadedBefore, clickedAtMs: tClick, firstSeatsPickedAtMs: done, pickedAfterClickMs: done - tClick, result: flow });
  results.B = s.log; console.log('B', JSON.stringify(s.log)); await s.close(); }
await writeFile(`${out}/network-${tag}.json`, JSON.stringify(results, null, 1));
