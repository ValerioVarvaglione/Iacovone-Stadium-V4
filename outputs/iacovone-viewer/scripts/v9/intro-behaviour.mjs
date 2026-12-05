// V9 intro behaviour checks (headless Chrome, real input events through CDP): interruption by mouse / wheel / touch, selecting a sector mid-intro,
// no replay on return to the exterior view, no auto-rotation and 0 idle frames after the intro, prefers-reduced-motion.
// Usage: node --experimental-websocket scripts/v9/intro-behaviour.mjs <baseUrl> <outJson>
import { writeFile } from 'node:fs/promises'; import { resolve } from 'node:path';
import { launch, sleep } from './cdp.mjs';
const [base, outArg] = process.argv.slice(2); const out = resolve(outArg);
const results = {}; const check = (name, ok, detail) => { results[name] = { ok: !!ok, ...detail }; console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? {})); };
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
async function fresh({ mobile = false, reduced = false, port = 9660 } = {}) {
  const page = await launch({ port, width: mobile ? 390 : 1440, height: mobile ? 844 : 900, dpr: mobile ? 2 : 1, mobile });
  if (reduced) await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await page.send('Page.navigate', { url: base });
  for (let i = 0; i < 400; i++) { await sleep(40); if (await page.evaluate('window.__iacovone && window.__iacovone.state().intro')) break; if (reduced && await page.evaluate('window.__iacovone && window.__iacovone.state().loaded && window.__iacovone.state().introDone')) break; }
  return page;
}
const st = page => page.evaluate('JSON.stringify(window.__iacovone.state())').then(JSON.parse);
const idleFrames = async (page, ms = 2000) => { await page.evaluate('(() => { const r = window.__iacovone.renderer, o = r.render.bind(r); window.__n = 0; r.render = (s, c) => { window.__n++; o(s, c); }; 0; })()'); await sleep(ms); return page.evaluate('window.__n'); };

// 1) mouse press on the 3D view interrupts the intro and keeps the camera where it is
{ const page = await fresh({ port: 9660 }); await sleep(1500); const a = await st(page);
  await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 900, y: 450, button: 'left', clickCount: 1 }); await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 900, y: 450, button: 'left', clickCount: 1 });
  await sleep(120); const b = await st(page); await sleep(400); const c = await st(page);
  check('mouse-interrupts-intro', a.intro && !b.intro && !b.travelling, { before: a.intro, after: b.intro });
  check('camera-holds-after-interrupt', dist(b.camera, c.camera) < 1.5 && dist(a.camera, b.camera) < 40, { jumpMetres: +dist(a.camera, b.camera).toFixed(1), driftAfterMs400: +dist(b.camera, c.camera).toFixed(2) });
  const rep = await page.evaluate('window.__iacovone.introReport()'); check('interrupt-recorded', rep?.interrupted === true, { rep });
  // drag works afterwards (controls enabled)
  await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 900, y: 450, button: 'left', clickCount: 1 });
  for (let i = 1; i <= 8; i++) { await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 900 + i * 25, y: 450, button: 'left', buttons: 1 }); await sleep(20); }
  await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 1100, y: 450, button: 'left', clickCount: 1 }); await sleep(300);
  const d = await st(page); check('manual-orbit-after-interrupt', dist(c.camera, d.camera) > 10, { movedMetres: +dist(c.camera, d.camera).toFixed(1) });
  await page.close(); }
// 2) wheel interrupts
{ const page = await fresh({ port: 9661 }); await sleep(1200);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 900, y: 450, deltaX: 0, deltaY: -120 }); await sleep(150); const s = await st(page);
  check('wheel-interrupts-intro', !s.intro, { intro: s.intro }); await page.close(); }
// 3) touch interrupts on a phone viewport
{ const page = await fresh({ mobile: true, port: 9662 }); await sleep(1000);
  await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: 260 }] }); await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(150); const s = await st(page);
  check('touch-interrupts-intro-mobile', !s.intro, { intro: s.intro }); await page.close(); }
// 4) selecting a sector from the UI mid-intro blends into the sector flight (no stop-and-go, no replay)
{ const page = await fresh({ port: 9663 }); await sleep(1300);
  await page.evaluate('window.__iacovone.go("sector", {}); 0'); await sleep(200); const s1 = await st(page);
  check('sector-selection-mid-intro', s1.step === 'sector' && !s1.intro && s1.travelling, { step: s1.step, intro: s1.intro, travelling: s1.travelling });
  for (let i = 0; i < 100 && (await st(page)).travelling; i++) await sleep(100);
  // 5) back to the exterior: no new intro, no auto-rotation, camera at rest -> 0 frames
  await page.evaluate('window.__iacovone.go("explore", {}); 0'); await sleep(300); const s2 = await st(page);
  check('return-explore-does-not-replay-intro', !s2.intro, { intro: s2.intro });
  for (let i = 0; i < 100 && (await st(page)).travelling; i++) await sleep(100);
  await sleep(600); const frames = await idleFrames(page, 2500);
  check('render-on-demand-after-return (no auto-rotate)', frames === 0, { framesIn2500ms: frames });
  const rep = await page.evaluate('window.__iacovone.introReport()'); check('intro-report-unchanged-after-return', rep && rep.interrupted === true, { rep });
  await page.close(); }
// 6) natural end: camera rests exactly on the hero pose, 0 idle frames, no auto-rotation
{ const page = await fresh({ port: 9664 });
  for (let i = 0; i < 200 && (await st(page)).intro; i++) await sleep(50); await sleep(400);
  const end = await st(page), plan = await page.evaluate('JSON.stringify(window.__iacovone.introPlan().end.position.toArray())').then(JSON.parse);
  check('intro-ends-on-hero-pose', dist(end.camera, plan) < 1.5, { metresFromHero: +dist(end.camera, plan).toFixed(2) });
  const frames = await idleFrames(page, 3000); check('no-auto-rotation-0-idle-frames-after-intro', frames === 0, { framesIn3s: frames });
  const rep = await page.evaluate('window.__iacovone.introReport()'); check('intro-duration-3-4s', rep && rep.durationMs >= 3000 && rep.durationMs <= 4200 && !rep.interrupted, { rep });
  await page.close(); }
// 7) prefers-reduced-motion: no sequence, camera on the hero immediately
{ const page = await fresh({ reduced: true, port: 9665 }); await sleep(2500); const s = await st(page);
  const plan = await page.evaluate('JSON.stringify(window.__iacovone.introPlan().end.position.toArray())').then(JSON.parse);
  check('reduced-motion-skips-intro', !s.intro && dist(s.camera, plan) < 1.5, { intro: s.intro, metresFromHero: +dist(s.camera, plan).toFixed(2) }); await page.close(); }
await writeFile(out, JSON.stringify({ schema: 'iacovone-intro-behaviour/1', date: new Date().toISOString(), base, results }, null, 2));
console.log(Object.values(results).every(r => r.ok) ? 'ALL PASS' : 'SOME FAILED');
