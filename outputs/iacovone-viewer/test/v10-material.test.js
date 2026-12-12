import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
// V10 material/lighting pilot: source-level guards (the visual evidence lives in docs/v10/refine/material). Nothing here renders.
const read = f => readFile(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('V10: le varianti del rivestimento sono A, B, C, U (riferimento) + P, Q (alluminio fisico, ciclo 3) e il default resta la pelle V9', async () => {
  const clad = await read('cladding-v10.js'), scene = await read('scene-3d.js');
  assert.match(clad, /variants: \['A', 'B', 'C', 'U', 'P', 'Q'\]/);
  assert.match(scene, /CLAD\.variants\.includes\(v\) \? v : null/, 'senza ?clad=… nessuna variante');
  assert.match(scene, /else \{ projectFacadeUVs\(object\.geometry\); applyExpandedMetal/, 'il ramo senza parametro applica ancora la lamiera stirata V9');
});
test('V10: la pelle continua del campione tiene le proprie UV (niente riproiezione) e il tangente GLB viene scartato per i moduli', async () => {
  const clad = await read('cladding-v10.js'), scene = await read('scene-3d.js');
  assert.match(scene, /FACADE_V10_skin[\s\S]{0,400}ownUV: true/);
  assert.doesNotMatch(scene, /FACADE_V10_skin[^\n]*projectCladdingUVs/);
  assert.match(clad, /deleteAttribute\('tangent'\)/);
});
test('V10: nessuna linea di cucitura è cotta in una mappa di colore; A, P e Q non campionano texture', async () => {
  const clad = await read('cladding-v10.js');
  assert.doesNotMatch(clad, /roughnessMap: maps|map: maps\.color/);
  assert.match(clad, /if \(variant === 'A' \|\| variant === 'P' \|\| variant === 'Q'\) return \{\};/);
});
test('V10: l\'ambiente V10 è governato dalla configurazione di release (R3), mai importato staticamente e mai fatale se il modulo non carica', async () => {
  // RIPUNTATO nel ciclo R3 (motivazione scritta): fino a R2 l'ambiente era «spento di default e limitato a dev/LAN» tramite `import.meta.env.DEV || VITE_PILOT_PREVIEW`.
  // Il proprietario (2026-12-12) ha deciso che le funzioni V10 approvate sono il DEFAULT del sito pubblicato e che l'indirizzo non va più riscritto:
  // il default sta in src/release-config.js (test/r3-release.test.js ne verifica default, vecchi link e override), qui resta la garanzia di isolamento del codice.
  const scene = await read('scene-3d.js');
  assert.match(scene, /CFG\.env === 'v10' \? optionalModule\('environment-v10', \(\) => import\('\.\/environment-v10\.js'\)\)/);
  assert.doesNotMatch(scene, /^import .*environment-v10/m, 'nessun import statico: il modulo è un chunk a parte, il caricamento è in try/catch');
  assert.doesNotMatch(scene, /new URLSearchParams\(location\.search\)/, 'nessuna lettura sparsa dell\'indirizzo: tutto passa da release-config.js');
});
test('V10 ciclo 3: P/Q sono analitiche (niente UV/tangenti/texture), metalness 1 e i dettagli sub-pixel diventano roughness; il codice di luce è solo dinamico', async () => {
  const clad = await read('cladding-v10.js'), env = await read('environment-v10.js'), light = await read('lighting-v10.js'), scene = await read('scene-3d.js');
  const alu = clad.slice(clad.indexOf('function applyAluminium'));
  assert.match(alu, /metalness: 1\.0/);
  assert.doesNotMatch(alu.slice(0, alu.indexOf('function applyRoofPhysical')), /texture2D|textureGrad|uClRelief/);
  assert.match(alu, /clLostRel/, 'slope variance -> roughness');
  assert.match(env, /import \{ createLightingV10 \} from '\.\/lighting-v10\.js'/);
  assert.doesNotMatch(scene, /^import .*(lighting-v10|environment-v10)/m, 'nessun import statico del codice sperimentale');
  assert.match(light, /LIGHT_PRESETS/);
  assert.match(light, /query\.get\('lp'\)/);
});
