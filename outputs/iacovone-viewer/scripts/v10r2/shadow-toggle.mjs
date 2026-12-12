// R2 / PERF: cost of turning the sun's castShadow OFF at runtime (what applyProfile() does when the AUTO governor drops MEDIUM -> LOW): every material program is rebuilt (numDirLightShadows is part of the cache key).
// Control = toggle cold; precompiled = renderer.compile() with castShadow=false once at boot, then toggle. In-page (no src/ edit). Fresh page per run, interleaved.
// Usage: node --experimental-websocket scripts/v10r2/shadow-toggle.mjs <url> <label> [--reps 3]
import { writeFile } from 'node:fs/promises'; import { resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../v9/cdp.mjs';
const args = process.argv.slice(2), [url0, label = 'shadow'] = args, REPS = Number(args.includes('--reps') ? args[args.indexOf('--reps') + 1] : 3);
const here = dirname(fileURLToPath(import.meta.url)), outDir = resolve(here, '../../../../docs/v10/r2/perf'), url = url0 + (url0.includes('?') ? '&' : '?') + 'intro=0&quality=MEDIUM';
const page = await launch({ width: 1440, height: 900, dpr: 1 }); const out = { schema: 'iacovone-shadow-toggle/1', url, date: new Date().toISOString(), machine: 'Apple M1, headless Chrome, desktop 1440x900 DPR1 (not a phone)', runs: [] };
try {
  for (let rep = 0; rep < REPS; rep++) for (const pre of [false, true]) {
    await page.send('Page.navigate', { url: 'about:blank' }); await sleep(300); await page.send('Network.enable'); await page.send('Network.setCacheDisabled', { cacheDisabled: true }); await page.send('Page.navigate', { url });
    const t0 = Date.now(); while (Date.now() - t0 < 120000) { if (await page.evaluate('window.__iacovone?.state?.().loaded === true')) break; await sleep(200); }
    await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.seek("explore"); 0'); await sleep(2500);
    const r = await page.evaluate(`(() => { const a = window.__iacovone, r = a.renderer, gl = r.getContext(), px = new Uint8Array(4); let sun = null; a.scene.traverse(o => { if (o.isDirectionalLight && o.castShadow) sun = o; });
      const frame = () => { const t = performance.now(); r.render(a.scene, a.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
      frame(); frame(); const p0 = r.info.programs.length; let preMs = null;
      if (${pre}) { const t = performance.now(); sun.castShadow = false; r.compile(a.scene, a.camera); sun.castShadow = true; preMs = performance.now() - t; frame(); }
      const p1 = r.info.programs.length; sun.castShadow = false; const first = frame(); const second = frame(); const p2 = r.info.programs.length; sun.castShadow = true; return { precompiled: ${pre}, precompileCostMs: preMs, programsBefore: p0, programsAfterPrecompile: p1, firstFrameAfterToggleOffMs: first, secondFrameMs: second, programsAfterToggle: p2 }; })()`);
    out.runs.push(r); console.log(JSON.stringify(r));
  }
  await writeFile(resolve(outDir, `shadow-toggle-${label}.json`), JSON.stringify(out, null, 1));
} finally { await page.close(); }
