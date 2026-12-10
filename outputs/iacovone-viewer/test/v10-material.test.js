import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
// V10 material/lighting pilot: source-level guards (the visual evidence lives in docs/v10/refine/material). Nothing here renders.
const read = f => readFile(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('V10: le varianti del rivestimento sono A, B, C, U e il default resta la pelle V9', async () => {
  const clad = await read('cladding-v10.js'), scene = await read('scene-3d.js');
  assert.match(clad, /variants: \['A', 'B', 'C', 'U'\]/);
  assert.match(scene, /CLAD\.variants\.includes\(v\) \? v : null/, 'senza ?clad=… nessuna variante');
  assert.match(scene, /else \{ projectFacadeUVs\(object\.geometry\); applyExpandedMetal/, 'il ramo senza parametro applica ancora la lamiera stirata V9');
});
test('V10: la pelle continua del campione tiene le proprie UV (niente riproiezione) e il tangente GLB viene scartato per i moduli', async () => {
  const clad = await read('cladding-v10.js'), scene = await read('scene-3d.js');
  assert.match(scene, /FACADE_V10_skin[\s\S]{0,400}ownUV: true/);
  assert.doesNotMatch(scene, /FACADE_V10_skin[^\n]*projectCladdingUVs/);
  assert.match(clad, /deleteAttribute\('tangent'\)/);
});
test('V10: nessuna linea di cucitura è cotta in una mappa di colore e la variante A non campiona texture', async () => {
  const clad = await read('cladding-v10.js');
  assert.doesNotMatch(clad, /roughnessMap: maps|map: maps\.color/);
  assert.match(clad, /if \(variant === 'A'\) return \{\};/);
});
test('V10: l\'ambiente ?env=v10 è spento di default e limitato a dev server / build LAN', async () => {
  const scene = await read('scene-3d.js');
  assert.match(scene, /import\.meta\.env\.DEV \|\| import\.meta\.env\.VITE_PILOT_PREVIEW === '1'\) && new URLSearchParams\(location\.search\)\.get\('env'\) === 'v10' \? await import\('\.\/environment-v10\.js'\) : null/);
  assert.doesNotMatch(scene, /^import .*environment-v10/m, 'nessun import statico: il codice non entra nel bundle pubblico');
});
