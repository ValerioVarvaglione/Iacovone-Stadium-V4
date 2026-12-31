import { openNx, settle } from '/Users/valerio/Desktop/Iacovone/02-Worktrees/Iacovone-Next/outputs/iacovone-viewer/scripts/next/nx-lib.mjs';
import { sleep } from '/Users/valerio/Desktop/Iacovone/02-Worktrees/Iacovone-Next/outputs/iacovone-viewer/scripts/v9/cdp.mjs';
const OUT = '/private/tmp/claude-501/pg/qa3r';
for (const mobile of [false, true]) {
  const T = mobile ? 'm' : 'd'; const { page, errors } = await openNx({ uncapped: false, mobile }); const ev = e => page.evaluate(e);
  if (!mobile) console.log('sightV10SB', await ev(`JSON.stringify({ sight: window.__nx.sight.filter(o => /V10SB/.test(o.name)).map(o => o.name), occl: window.__nx.occluders.filter(o => /V10SB/.test(o.name)).map(o => o.name), scene: (() => { const a = []; window.__nx.scene.traverse(o => { if (o.isMesh && /V10SB/.test(o.name)) a.push(o.name); }); return a; })() })`));
  const ui = await ev(`(() => { const q = s => document.querySelector(s); const r = e => e ? (b => ({ w: Math.round(b.width), h: Math.round(b.height), x: Math.round(b.x), y: Math.round(b.y) }))(e.getBoundingClientRect()) : null;
    const nx = window.__nx; nx.selection.clear(); nx.selection.toggle(nx.store.ids.findIndex((id, i) => nx.store.status[i] === 0)); return new Promise(res => setTimeout(() => res({ grab: r(q('.nx-grab')), legendBtn: r(q('.nx-legend-toggle')), legendBtnVisible: !!q('.nx-legend-toggle')?.offsetParent, legendItems: [...document.querySelectorAll('.nx-legend-items .nx-chip')].map(e => e.textContent.trim() + ':' + Math.round(e.getBoundingClientRect().height) + 'px' + (e.offsetParent ? '' : '(hidden)')), disclaimerFs: getComputedStyle(q('.nx-disclaimer')).fontSize, disclaimer: r(q('.nx-disclaimer')), vw: innerWidth }), 700)); })()`);
  console.log(T, 'ui', JSON.stringify(ui));
  // seat view: note vs disclaimer overlap, disclaimer overflow
  await ev(`window.__nx.selection.clear(); window.__nx.enterSeat(window.__nx.store.indexOf('L-16-0375')); 0`); await settle(page, 15000); await sleep(600);
  const sv = await ev(`(() => { const els = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && e.children.length === 0); const note = els.find(e => /secondo anello|coperto|limitata/.test(e.textContent)); const disc = document.querySelector('.nx-disclaimer'); const R = e => e && e.getBoundingClientRect(); const a = R(note), b = R(disc); const ov = a && b ? Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) : null; return { note: note?.textContent, noteRect: a && [a.left, a.top, a.right, a.bottom].map(Math.round), discRect: b && [b.left, b.top, b.right, b.bottom].map(Math.round), overlapPx2: ov && Math.round(ov), discOverflow: b ? (b.left < 0 || b.right > innerWidth) : null }; })()`);
  console.log(T, 'seatview', JSON.stringify(sv)); await page.shot(`${OUT}/ui-${T}-seat-L-16-0375.jpg`, 85);
  await ev(`window.__nx.exitSeat(); 0`); await settle(page, 15000);
  // where-chip staleness: go to upper view then lowrows view
  await ev(`window.__nx.focusSeat(window.__nx.store.indexOf('U-06-0256'), ${mobile ? 46 : 40}); 0`); await settle(page, 15000); await sleep(800);
  const w1 = await ev(`document.querySelector('.nx-where')?.hidden ? '(hidden)' : document.querySelector('.nx-where')?.textContent`);
  await ev(`window.__nx.focusSeat(window.__nx.store.indexOf('L-15-0088'), ${mobile ? 30 : 26}); 0`); await settle(page, 15000); await sleep(900);
  const w2 = await ev(`document.querySelector('.nx-where')?.hidden ? '(hidden)' : document.querySelector('.nx-where')?.textContent`);
  const truth = await ev(`(() => { const nx = window.__nx, r = nx.picker.pickGrid(nx.interaction.projectView(), innerWidth, innerHeight, innerWidth / 2, innerHeight / 2, { tolPx: 16, minHitPx: 3, filter: i => nx.instances.visibleSeat(i), out: {} }); const p = nx.interaction.pick(innerWidth / 2, innerHeight / 2); return { centreNoOcc: r.index >= 0 ? nx.shell.where(r.index) : null, centrePick: p.index >= 0 ? nx.shell.where(p.index) : 'none' }; })()`);
  console.log(T, 'where', JSON.stringify({ afterUpper: w1, afterLowrows: w2, ...truth })); await page.shot(`${OUT}/ui-${T}-where-stale.jpg`, 85);
  console.log(T, 'errors', JSON.stringify(errors())); await page.close();
}
// look=b
{ const { page, errors } = await openNx({ uncapped: false, query: 'look=b' }); console.log('look=b', await page.evaluate(`JSON.stringify({ ready: window.__nx?.ready, info: window.__nx?.info() })`), JSON.stringify(errors())); await page.shot(`${OUT}/ui-lookb.jpg`, 80); await page.close(); }
process.exit(0);
