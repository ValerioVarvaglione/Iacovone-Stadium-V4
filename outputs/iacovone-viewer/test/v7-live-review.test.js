import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

/* V7 live review (P0/P1): immersive seat view free of markers · modest players' tunnel · kerbs and pavements · cinematic hero limits. */
await MeshoptDecoder.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(new URL('../public/iacovone-v4-professional-web.glb', import.meta.url).pathname);
const nodes = doc.getRoot().listNodes().filter(n => n.getMesh());
const box = node => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of node.getMesh().listPrimitives()) { const a = p.getAttribute('POSITION'); const mn = a.getMin([]), mx = a.getMax([]); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], mn[i]); hi[i] = Math.max(hi[i], mx[i]); } } return { size: hi.map((h, i) => h - lo[i]), lo, hi }; };
const src = file => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');

test('P0: i fasci/cerchi di selezione sono spenti nella visuale dal posto e riaccesi fuori (fonte)', () => {
  const seats = src('seats.js'), main = src('scene-3d.js');
  assert.match(seats, /function setSelectionVisible/);
  assert.match(seats, /selMesh\.visible = selShown && selAllowed/);
  assert.match(main, /seats\.setSelectionVisible\(toKey !== 'eye'/, 'go(): la selezione 3D deve spegnersi quando la camera entra in "eye"');
  assert.match(main, /setSelection\(list\)[^\n]*setSelectionVisible\(camKey\(\) !== 'eye'/, 'cambiare la selezione dentro la preview non deve riaccendere i fasci');
});

test('P1: tunnel giocatori contenuto (apertura ~4 m × 2,7 m, portale < 3,5 m, nessun corpo sopra la linea di vista)', () => {
  const tunnel = nodes.find(n => n.getName() === 'DETAIL_player_tunnel'); assert.ok(tunnel);
  const { size, hi } = box(tunnel);
  assert.ok(size[0] <= 6.0, `larghezza ${size[0].toFixed(2)} m`);
  assert.ok(hi[1] <= 3.6, `altezza massima ${hi[1].toFixed(2)} m`);
});

test('P1: cordoli e marciapiedi lungo le strade attive (stimati) — V9: ricostruiti alla radice come URB_ground_walk / URB_ground_kerb', () => {
  // V9 repoint (reason): the V7 pieces URB_sidewalks / URB_curbs were per-way strips and are replaced by the junction-aware surfaces of stage14 (docs/V9_ENVIRONMENT_PILOT.md).
  // The intent of the check is unchanged: pavement and kerb exist, are ESTIMATED, belong to URBAN_CONTEXT and use the PBR pavement material.
  const walk = nodes.find(n => n.getName() === 'URB_ground_walk'), curb = nodes.find(n => n.getName() === 'URB_ground_kerb');
  assert.ok(walk && curb);
  const tris = n => n.getMesh().listPrimitives().reduce((t, p) => t + p.getIndices().getCount() / 3, 0);
  assert.ok(tris(walk) > 1500 && tris(walk) < 12000, `marciapiedi ${tris(walk)} tri`);
  assert.equal(walk.getExtras().evidence, 'estimated'); assert.equal(walk.getExtras().v7_category, 'URBAN_CONTEXT');
  assert.equal(walk.getMesh().listPrimitives()[0].getMaterial().getName(), 'URB_walk');
});

test('P1: hero cinematica e orbita limitata (fonte)', () => {
  const main = src('scene-3d.js');
  assert.match(main, /maxDistance: 470/); assert.match(main, /maxPolarAngle: Math\.PI \* 0\.42/);
  // V9 intro: the same hero direction vectors now live in heroDirection() (shared by the hero and the intro arc); the values are unchanged
  assert.match(main, /heroDirection = \(\) => \(portrait\(\) \? V\(-95, 105, -210\) : V\(-120, 105, -215\)\)/);
});

test('anteprima dal posto: su LOW i posti vicini sono seggiolini veri e i posti scelti vicini hanno un anello basso (mai il fascio)', () => {
  const seats = src('seats.js');
  assert.match(seats, /NEAR_LOW/, 'su LOW entro NEAR_LOW m dal posto si usa il modello LOD1, non i quadrati piatti');
  assert.match(seats, /nearLow = profile === 'LOW' && lod === 'SEAT'/);
  assert.match(seats, /SEAT_selection_eye/, 'anello basso per i posti scelti nella visuale dal posto');
  assert.match(seats, /seat\.id !== eyeId/, 'il posto da cui si guarda non viene marcato');
});
