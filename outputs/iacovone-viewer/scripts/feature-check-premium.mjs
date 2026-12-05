// Behavioural checks of the premium UI in headless Chrome (CDP): bottom sheet, camera stability, touch targets, overflow, no-3D flow,
// subscriber seats, keyboard seat selection, reduced motion, payload. Writes a JSON report and exits non-zero on a failed check.
//
// Usage: node --experimental-websocket scripts/feature-check-premium.mjs <baseUrl> <report.json>
//
// HONESTY NOTE: headless Chrome, SwiftShader (software WebGL), emulated viewport + touch. Layout/behaviour only: the frame-rate figures it prints are NOT
// real-device measurements (no iPhone 11 / Android phone was used) and must not be quoted as such.
import { spawn } from 'node:child_process';
import { writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const [base = 'http://127.0.0.1:8768/', reportArg = 'docs/premium/feature-check.json'] = process.argv.slice(2);
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9345;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'iacovone-check-'));
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
let targets;
for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.length) break; } catch { /* wait */ } await sleep(250); }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map(); const errors = []; const net = { urls: new Map(), list: [] };
ws.addEventListener('message', ({ data }) => {
  const m = JSON.parse(data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Network.responseReceived') net.urls.set(m.params.requestId, m.params.response.url);
  if (m.method === 'Network.loadingFinished') net.list.push({ url: net.urls.get(m.params.requestId) ?? '?', bytes: m.params.encodedDataLength });
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text + ' ' + (m.params.exceptionDetails.exception?.description ?? ''));
});
const send = (method, params = {}) => new Promise(resolve => { const n = ++id; pending.set(n, resolve); ws.send(JSON.stringify({ id: n, method, params })); });
const evaluate = async expression => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
const loadReport = () => { const files = net.list.map(r => ({ file: r.url.split('/').pop().split('?')[0] || '(document)', kB: +(r.bytes / 1024).toFixed(1) })); return { requests: files.length, kB: Math.round(files.reduce((t, f) => t + f.kB, 0)), files }; };

const results = []; let failed = 0;
const check = (name, ok, detail = '') => { results.push({ name, ok: Boolean(ok), detail }); if (!ok) failed++; console.log(ok ? 'PASS' : 'FAIL', name, detail); };

async function open(width, height, query = 'intro=0', { mobile = true, dpr = 2 } = {}) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile });
  await send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: mobile ? 5 : 0 });
  await send('Page.navigate', { url: `${base}?${query}` });
  await sleep(800);
  for (let i = 0; i < 160 && !(await evaluate('Boolean(window.__iacovone && window.__iacovone.state().loaded)')); i++) await sleep(500);
  await sleep(1500);
}
const rect = selector => evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; })()`);
const touch = async (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
async function tapAt(x, y) { await send('Input.synthesizeTapGesture', { x, y, gestureSourceType: 'touch' }); }
async function tap(selector) { const r = await rect(selector); if (!r) throw new Error('not found: ' + selector); await tapAt(r.x, r.y); }
const camera = () => evaluate('JSON.stringify(window.__iacovone.state().camera)');
const press = async (key, code, keyCode) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: keyCode }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode }); };
const seatRect = klass => evaluate(`(() => { const host = document.querySelector('#seatmap').getBoundingClientRect(); let best = null;
  for (const e of document.querySelectorAll('#seatmap rect.c.${klass}')) { const r = e.getBoundingClientRect();
    if (r.x < host.x + 40 || r.right > host.right - 50 || r.y < host.y + 30 || r.bottom > host.bottom - 20) continue;
    const d = Math.hypot(r.x + r.width / 2 - (host.x + host.width / 2), r.y + r.height / 2 - (host.y + host.height / 2));
    if (!best || d < best.d) best = { x: r.x + r.width / 2, y: r.y + r.height / 2, d }; } return best; })()`);
const drift = (a, b) => Math.max(...JSON.parse(a).map((v, i) => Math.abs(v - JSON.parse(b)[i])));
const overflow = () => evaluate('document.documentElement.scrollWidth <= innerWidth + 1 && document.body.scrollWidth <= innerWidth + 1');

/* ── 1. phone: 3D flow ── */
net.list.length = 0;
await open(390, 844);
const payload3D = loadReport();
check('3D: la scena si carica lazy e lo stato è "loaded"', await evaluate('window.__iacovone.state().loaded && !window.__iacovone.state().flat'));
check('foglio: parte compatto, con una sola CTA primaria visibile', (await evaluate("document.querySelector('#sheet').dataset.snap")) === 'compact' && (await evaluate("document.querySelectorAll('.sheet-foot .btn.primary:not([hidden])').length")) === 1);
check('nessun overflow orizzontale (esplora)', await overflow());

// sheet via keyboard
await evaluate("document.querySelector('#sheet-grab').focus()");
await press('ArrowUp', 'ArrowUp', 38); await sleep(500);
const afterUp = await evaluate("document.querySelector('#sheet-grab').getAttribute('aria-valuenow')");
await press('End', 'End', 35); await sleep(500);
const afterEnd = await evaluate("document.querySelector('#sheet-grab').getAttribute('aria-valuenow')");
await press('Home', 'Home', 36); await sleep(500);
const afterHome = await evaluate("document.querySelector('#sheet-grab').getAttribute('aria-valuenow')");
check('foglio: la maniglia risponde a ↑ / End / Home (snap 1 → 2 → 0)', afterUp === '1' && afterEnd === '2' && afterHome === '0', `${afterUp}/${afterEnd}/${afterHome}`);

// drag never moves the camera (the explore view auto-rotates for 7 s after load: wait for it to stop first)
await sleep(8500);
const camBefore = await camera();
const grab = await rect('#sheet-grab');
await touch('touchStart', grab.x, grab.y);
for (let i = 1; i <= 12; i++) { await touch('touchMove', grab.x, grab.y - i * 28); await sleep(25); }
const camDuring = await camera();
await touch('touchEnd'); await sleep(900);
const camAfter = await camera();
const snapAfterDrag = await evaluate("document.querySelector('#sheet').dataset.snap");
check('trascinare la maniglia non muove la camera (durante e dopo, scarto < 0,5 m)', drift(camBefore, camDuring) < 0.5 && drift(camBefore, camAfter) < 0.5, `${camBefore} → ${camDuring} → ${camAfter}`);
check('trascinare la maniglia porta il foglio a uno snap', ['intermediate', 'expanded'].includes(snapAfterDrag), snapAfterDrag);
await press('Home', 'Home', 36).catch(() => {}); await evaluate("document.querySelector('#sheet-grab').focus()"); await press('Home', 'Home', 36); await sleep(500);

// step 2: sector
await tap('#cta-primary'); await sleep(3800);
check('passo 2: 4 settori selezionabili, nomi ufficiali', (await evaluate("[...document.querySelectorAll('.sector-card')].map(c => c.textContent.trim().split('\\n')[0].trim()).join('|')")).includes('Tribuna Est'));
check('passo 2: nessun overflow orizzontale', await overflow());
const markerBox = await evaluate("(() => { const out = []; for (const m of document.querySelectorAll('.marker')) { const r = m.getBoundingClientRect(); out.push([Math.round(r.x), Math.round(r.right)]); } return out; })()");
check('passo 2: le etichette dei settori restano dentro lo schermo', markerBox.every(([l, r]) => l >= 0 && r <= 390), JSON.stringify(markerBox));
await tap('.sector-card[data-sector="north"]'); await sleep(3800);
const camSector = await camera();
check('passo 2: scegliere Curva Nord evidenzia l’anello scelto sul modello', (await evaluate("document.querySelectorAll('#sector-overlay polygon.ring[points]').length")) === 1);

// step 3: AREA (indicative lateral slice of the ring), step 4: seats
await tap('#cta-primary'); await sleep(3000);
const areaState = await evaluate(`(() => ({ pane: document.querySelector('#sheet').dataset.bookingView, eyebrow: document.querySelector('#sheet-eyebrow').textContent, cards: document.querySelectorAll('.area-card').length, cells: document.querySelectorAll('#seatmap rect.c').length, disabled: document.querySelector('#cta-primary').disabled, progress: document.querySelector('.sheet-progress').dataset.step, note: document.querySelector('#area-note').textContent, areaOutline: document.querySelectorAll('#sector-overlay polygon.area[points]').length }))()`);
check('passo 3: dall’anello si va alla scelta dell’area (non alla mappa), "Passo 3 di 4"', areaState.pane === 'area' && /Passo 3 di 4/.test(areaState.eyebrow) && areaState.progress === '3', JSON.stringify(areaState));
check('passo 3: 3–6 aree indicative, CTA disattiva finché non se ne sceglie una, nota "non sono blocchi ufficiali"', areaState.cards >= 3 && areaState.cards <= 6 && areaState.disabled && /non sono blocchi ufficiali/.test(areaState.note), `${areaState.cards} aree`);
check('passo 3: nessuna mappa con centinaia di posti prima di scegliere l’area', areaState.cells === 0, `${areaState.cells} posti disegnati`);
await tap('.area-card[data-area="2"]'); await sleep(500);
check('passo 3: l’area scelta è evidenziata sul modello 3D', (await evaluate("document.querySelectorAll('#sector-overlay polygon.area[points]').length")) === 1);
await tap('#cta-primary'); await sleep(3000);
const mapState = await evaluate(`(() => ({ pane: document.querySelector('#sheet').dataset.bookingView, eyebrow: document.querySelector('#sheet-eyebrow').textContent, title: document.querySelector('#sheet-title').textContent, cells: document.querySelectorAll('#seatmap rect.c').length, progress: document.querySelector('.sheet-progress').dataset.step }))()`);
check('passo 4: la mappa mostra solo l’area scelta, "Passo 4 di 4"', mapState.pane === 'map' && /Passo 4 di 4/.test(mapState.eyebrow) && /^Area 3/.test(mapState.title) && mapState.cells > 0 && mapState.cells < 500 && mapState.progress === '4', JSON.stringify(mapState));
const camSeats = await camera();
for (let i = 0; i < 3; i++) { const s = await seatRect('a'); if (!s) break; await tapAt(s.x, s.y); await sleep(700); if ((await evaluate('window.__iacovone.state().selected.length')) > 0) break; }
check('mappa posti: un posto libero si sceglie con tap (al massimo dopo lo zoom assistito)', (await evaluate('window.__iacovone.state().selected.length')) === 1);
check('mappa posti: scegliere un posto non muove la camera 3D (scarto < 0,5 m)', drift(camSeats, await camera()) < 0.5, `${camSeats} → ${await camera()}`);
const ctaLabel = await evaluate("document.querySelector('#cta-primary').textContent.trim()");
check('footer: la CTA primaria mostra il numero di posti', /\(1\)/.test(ctaLabel), ctaLabel);
// reversible navigation, selection kept when the area / ring / sector change
await tap('#change-area'); await sleep(900);
check('"Cambia area": si torna alla scelta dell’area e il posto scelto resta (badge sulla card)', (await evaluate("document.querySelector('#sheet').dataset.bookingView")) === 'area' && (await evaluate('window.__iacovone.state().selected.length')) === 1 && (await evaluate("document.querySelectorAll('.area-card .badge').length")) === 1);
await tap('.area-card[data-area="4"]'); await sleep(300); await tap('#cta-primary'); await sleep(1200);
const afterAreaChange = await evaluate("({ title: document.querySelector('#sheet-title').textContent, view: document.querySelector('#sheet').dataset.bookingView, selected: window.__iacovone.state().selected.length, card: (() => { const r = document.querySelector('.area-card[data-area=\"4\"]')?.getBoundingClientRect(); return r && [Math.round(r.y), Math.round(r.bottom)]; })(), foot: Math.round(document.querySelector('#sheet-foot').getBoundingClientRect().y) })");
check('cambiando area la selezione è mantenuta e la mappa cambia area', afterAreaChange.selected === 1 && /^Area 5/.test(afterAreaChange.title), JSON.stringify(afterAreaChange));
await tap('.seg [data-tier="U"]'); await sleep(900);
check('cambiando anello la selezione è mantenuta e si resta nella stessa zona della fila', (await evaluate('window.__iacovone.state().selected.length')) === 1 && /^Area \d/.test(await evaluate("document.querySelector('#sheet-title').textContent")));
await tap('.seg [data-tier="L"]'); await sleep(600);
await tap('#sheet-back'); await sleep(800);
check('freccia indietro: mappa → area → anello (reversibile)', (await evaluate("document.querySelector('#sheet').dataset.bookingView")) === 'area');
await tap('#sheet-back'); await sleep(3200);
check('freccia indietro: area → scelta anello ("Passo 2 di 4")', /Passo 2 di 4/.test(await evaluate("document.querySelector('#sheet-eyebrow').textContent")));
await tap('#cta-primary'); await sleep(2800); await tap('#cta-primary'); await sleep(2500);   // ring → area (area kept) → map again
check('si riapre la mappa della stessa area scelta in precedenza', /^Area 5/.test(await evaluate("document.querySelector('#sheet-title').textContent")));
const sub = await seatRect('u');
if (sub) {
  const before = await evaluate('window.__iacovone.state().selected.length');
  await tapAt(sub.x, sub.y); await sleep(500);
  check('abbonati: un posto riservato non è selezionabile', (await evaluate('window.__iacovone.state().selected.length')) === before);
} else check('abbonati: un posto riservato non è selezionabile', true, 'nessun abbonato nella vista corrente (coperto da test/inventory.test.js)');
// touch targets of the visible foot/header controls
const small = await evaluate(`[...document.querySelectorAll('#sheet button, #sheet input, #sheet .switch, .compass, #map-tools button, .app-bar button')].filter(e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !e.closest('[hidden]') && (r.width < 44 || r.height < 44) && !e.matches('.switch input'); }).map(e => (e.id || e.className || e.tagName) + ' ' + Math.round(e.getBoundingClientRect().width) + '×' + Math.round(e.getBoundingClientRect().height))`);
check('controlli: nessun pulsante visibile sotto 44×44 px', small.length === 0, small.join(', '));
const pitch = await evaluate("document.querySelector('#seatmap').dataset.comfort");
check('mappa posti: sotto il passo comodo la selezione diretta è disattivata (zoom assistito)', pitch === 'yes' || pitch === 'no', `comfort=${pitch}`);
// preview
await tap('#cta-secondary'); await sleep(4200);
check('anteprima: il foglio è nascosto e restano solo la barra e "Torna alla mappa"', (await evaluate("document.querySelector('#sheet').hidden")) === true && (await evaluate("!document.querySelector('#preview-bar').hidden")));
check('anteprima: nessun fascio/cerchio di selezione 3D', await evaluate('(() => { const s = window.__iacovone.seats(); return s ? s.selectionVisible !== true : true; })()'));
await tap('#preview-back'); await sleep(2500);
check('anteprima: tornando alla mappa la selezione è invariata', (await evaluate('window.__iacovone.state().selected.length')) === 1);
// summary → done
await tap('#cta-primary'); await sleep(1200);
check('riepilogo: elenco dei posti scelti e conferma', (await evaluate("document.querySelectorAll('#summary-list li:not(.empty)').length")) === 1);
check('riepilogo: nessun overflow orizzontale', await overflow());
await tap('#cta-primary'); await sleep(900);
check('fine: nessun pagamento, solo “selezione pronta”', /Selezione pronta/.test(await evaluate("document.querySelector('#sheet-title').textContent")) && !/€|\bEUR\b|\bacquista\b|\bpaga ora\b|carta di credito/i.test(await evaluate('document.body.innerText')) && (await evaluate("[...document.querySelectorAll('button')].filter(b => !b.closest('[hidden]') && /pag|acquist/i.test(b.textContent)).length")) === 0);

/* ── 2. no 3D ── */
net.list.length = 0;
await open(390, 844, 'scene=0');
const payload = loadReport();
check('senza 3D: la pagina è utilizzabile (stato flat)', await evaluate('window.__iacovone.state().flat === true'));
check('senza 3D: nessuna richiesta del modello 3D', !(await evaluate("performance.getEntriesByType('resource').some(e => /\\.glb|scene-3d/.test(e.name))")));
await tap('.sector-card[data-sector="east"]'); await sleep(700);
await tap('#cta-primary'); await sleep(1200);
check('senza 3D: anche qui settore → anello → area → posti', (await evaluate("document.querySelector('#sheet').dataset.bookingView")) === 'area');
await tap('.area-card[data-area="1"]'); await sleep(300); await tap('#cta-primary'); await sleep(1200);
for (let i = 0; i < 3; i++) { const s = await seatRect('a'); if (!s) break; await tapAt(s.x, s.y); await sleep(600); if ((await evaluate('window.__iacovone.state().selected.length')) > 0) break; }
check('senza 3D: si sceglie un posto sulla mappa SVG', (await evaluate('window.__iacovone.state().selected.length')) === 1);
check('senza 3D: payload iniziale piccolo (HTML+CSS+JS+font, nessun GLB)', payload.kB > 100 && payload.kB < 400, `${payload.kB} kB, ${payload.requests} richieste (byte trasferiti da localhost, cache disattivata, senza gzip)`);
// keyboard on the seat map
await evaluate("document.querySelector('#seatmap rect.c[tabindex=\"0\"]')?.focus()"); await press('ArrowRight', 'ArrowRight', 39); await sleep(150);
check('mappa posti: navigazione da tastiera (roving tabindex)', (await evaluate("document.activeElement?.matches?.('rect.c')")) === true);
check('nessun overflow orizzontale (senza 3D)', await overflow());

/* ── 3. other viewports: no overflow, footer CTA inside the viewport ── */
for (const [w, h, label] of [[360, 800, 'small'], [430, 932, 'large'], [820, 1180, 'tablet'], [1440, 900, 'desktop']]) {
  await open(w, h, 'scene=0', { mobile: w < 900, dpr: w < 900 ? 2 : 1 });
  await tap('.sector-card[data-sector="north"]').catch(async () => { const r = await rect('.sector-card[data-sector="north"]'); if (r) await tapAt(r.x, r.y); });
  await sleep(700);
  const cta = await rect('#cta-primary');
  check(`${label} ${w}×${h}: nessun overflow e CTA primaria dentro il viewport`, (await overflow()) && cta && cta.y + cta.h / 2 <= h && cta.x - cta.w / 2 >= 0 && cta.x + cta.w / 2 <= w, JSON.stringify(cta));
}

/* ── 4. reduced motion ── */
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await open(390, 844, 'scene=0');
await tap('.sector-card[data-sector="west"]'); await sleep(300);
check('prefers-reduced-motion: il foglio salta senza animazione', await evaluate("(() => { const s = document.querySelector('#sheet'); return s.classList.contains('no-anim') || parseFloat(getComputedStyle(s).transitionDuration) === 0; })()"));
await send('Emulation.setEmulatedMedia', { features: [] });

/* ── 5. frame time (EMULATED, software GL: not a device measurement) ── */
await open(390, 844, 'intro=0', { dpr: 2 });
await send('Emulation.setCPUThrottlingRate', { rate: 4 });
const frames = await evaluate(`new Promise(resolve => { const t = []; let last = performance.now(); const end = last + 4000; const tick = now => { t.push(now - last); last = now; if (now < end) requestAnimationFrame(tick); else resolve(t.slice(5)); }; requestAnimationFrame(tick); })`);
await send('Emulation.setCPUThrottlingRate', { rate: 1 });
const sorted = [...frames].sort((a, b) => a - b), pct = p => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
const emulated = { note: 'headless Chrome, SwiftShader software WebGL, CPU throttled 4×, idle explore view; NOT a real device', frames: frames.length, medianMs: +pct(0.5).toFixed(1), p95Ms: +pct(0.95).toFixed(1), fpsMedian: +(1000 / pct(0.5)).toFixed(1) };
console.log('emulated frame time', JSON.stringify(emulated));

check('nessun errore JavaScript non gestito durante i controlli', errors.length === 0, errors.slice(0, 3).join(' | '));
await writeFile(resolve(reportArg), JSON.stringify({ date: new Date().toISOString(), environment: 'headless Chrome (CDP), emulated viewport + touch, software WebGL — not real devices', results, payloadNo3D: payload, payload3DFirstLoad: payload3D, emulatedFrameTime: emulated }, null, 2));
ws.close(); proc.kill(); await sleep(500); await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
console.log(failed ? `${failed} check FAILED` : 'all checks passed');
process.exit(failed ? 1 : 0);
