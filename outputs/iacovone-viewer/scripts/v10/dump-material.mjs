// V10 diagnostic: dump the facade/roof material state actually used at run time (maps, colour spaces, anisotropy, mip filters, geometry attributes, programs).
// Usage: node --experimental-websocket scripts/v10/dump-material.mjs <url-with-?clad=X> [out.json]
import { writeFile } from 'node:fs/promises';
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const [url, out] = process.argv.slice(2); const page = await launch({ port: 9750, width: 1440, height: 900 });
await page.send('Page.navigate', { url: `${url}${url.includes('?') ? '&' : '?'}intro=0` }); await waitLoaded(page); await sleep(2500);
await page.evaluate('window.__iacovone.skipIntro(); window.__iacovone.go("explore", { instant: true });'); await sleep(1500);
const r = await page.evaluate(`(() => { const a = window.__iacovone, rows = [], T = a.THREE;
  a.renderer.render(a.scene, a.camera);
  a.scene.traverse(o => { if (!o.isMesh || !/^(FACADE_V51_panels|FACADE_V10_skin|ROOF_V51_panels|ROOF_V10_membrane)$/.test(o.name)) return; const m = o.material, g = o.geometry, props = a.renderer.properties.get(m);
    const tex = t => t ? { size: [t.image?.width, t.image?.height], colorSpace: t.colorSpace, anisotropy: t.anisotropy, minFilter: t.minFilter, generateMipmaps: t.generateMipmaps, flipY: t.flipY } : null;
    const u = props.uniforms?.uClRelief?.value;
    rows.push({ name: o.name, material: m.name, cladding: m.userData.cladding ?? null, side: m.side, metalness: m.metalness, roughness: m.roughness, color: m.color.getHexString(), map: tex(m.map), normalMap: tex(m.normalMap), roughnessMap: tex(m.roughnessMap), reliefUniform: tex(u),
      attributes: Object.keys(g.attributes), verts: g.attributes.position.count, tris: (g.index?.count ?? g.attributes.position.count) / 3, vertexColors: m.vertexColors, programKey: m.customProgramCacheKey?.() ?? null }); });
  return { rows, programs: a.renderer.info.programs.length, textures: a.renderer.info.memory.textures }; })()`);
if (out) await writeFile(out, JSON.stringify(r, null, 1)); console.log(JSON.stringify(r, null, 1));
await page.close();
