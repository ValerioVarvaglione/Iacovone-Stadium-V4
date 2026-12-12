import { launch, sleep } from '../v9/cdp.mjs';
const url = process.argv[2]; const page = await launch({ width: 1440, height: 900, dpr: 1 });
await page.send('Page.navigate', { url });
for (let i = 0; i < 120; i++) { const ok = await page.evaluate('window.__iacovone?.assets?.complete === true'); if (ok === true) break; await sleep(500); }
await sleep(5000);
console.log(await page.evaluate(`JSON.stringify((() => { const a = window.__iacovone, sc = a.scene; const rows = []; sc.traverse(o => { if (o.isMesh && /^URBAN_BATCH|URB_pilot_\\d+_LOD|URB_terrain|URB_backdrop/.test(o.name)) { let vis = true, p = o; while (p) { if (!p.visible) { vis = false; } p = p.parent; } rows.push([o.name, o.visible, vis, o.userData.hold ?? null, o.userData.lodOff ?? null, o.material.color.getHexString(), o.material.opacity, o.parent?.name]); } }); return rows.slice(0, 40); })())`));
await page.close(); process.exit(0);
