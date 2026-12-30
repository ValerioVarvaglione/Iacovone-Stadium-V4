// NX-3.4 · Variant E: cameras, contexts, light sets, intros. Desktop E1–E3 and phone M1–M3 are the same three ideas with their own position, lens and framing: the phone never gets a reduced desktop picture.
import { query } from '../lab-config.js';
export const EXPOSURE = { day: 1.0, night: 1.75 };
export const LIGHTS = { day: 'Giorno', night: 'Notte', golden: 'Tramonto' }, QUALITY = { high: 'Alta', mobile: 'Mobile' };
export const PROFILE = {
  high: { dprMax: 2, maxPixels: 4.2e6, msaa: 4, lod: [6, 20, 70], small: false },
  mobile: { dprMax: 1.5, maxPixels: 1.5e6, msaa: 4, lod: [4, 13, 46], small: true },
};
/** the two surroundings to compare. ground = metres of 3D ground (opaque up to, gone at) · pano = radius of the curved horizon picture · land = photograph laid on the open ground · all = every building, or only the ones near the stadium */
export const CONTEXTS = {
  e1: { label: 'Contesto E1 · terreno esteso', ground: [1290, 1400], pano: 2400, land: 0.9, all: true },
  e2: { label: 'Contesto E2 · fotografico', ground: [450, 560], pano: 1150, land: 0.92, all: false },
};
/** pos / look in metres (x north, y up, z east). fill = width of the stadium / width of the free area (over 1 = cropped on purpose); the lens is computed from it, so the framing holds on every screen. up = vertical place of the stadium in the free area (0 centre, + up). m = phone */
export const SCENES = {
  e1: { label: 'E1 · Principale', short: 'E1', ext: true, pos: [-120, 83, -174], look: [-6, 3, -6], fill: 0.86, up: -0.10, m: { label: 'M1 · Intero', pos: [-330, 128, -96], look: [0, 6, 0], fill: 0.97, up: -0.02 } },
  e2: { label: 'E2 · Immersiva', short: 'E2', ext: true, pos: [-128, 72, -122], look: [-4, 4, 0], fill: 0.98, up: 0, m: { label: 'M2 · Ravvicinata', pos: [-235, 96, -120], look: [0, 6, 0], fill: 1.42, up: 0 } },
  e3: { label: 'E3 · Cinematografica', short: 'E3', ext: true, pos: [-137, 14, -141], look: [-34, 12, -28], fill: 1.22, up: 0.02, m: { label: 'M3 · Obliqua', pos: [-168, 74, -150], look: [0, 2, 0], fill: 1.95, up: 0.03 } },
  interior: { label: 'Interno', pos: [-27, 8.3, -53.2], look: [2, 8.0, 40], fov: 58, pFov: 78 },
  seat: { label: 'Dal posto', seat: true, fov: 64, pFov: 82 },
  facade: { label: 'Facciata', pos: [-42, 7, -108], look: [-26, 12.5, -74], fov: 40, pFov: 58 },
  entrance: { label: 'Accesso', pos: [-52, 2.2, -92], look: [-37, 4.6, -70], fov: 58, pFov: 74 },
  gates: { label: 'Varchi', pos: [18, 3.2, -112], look: [38, 2.4, -90], fov: 48, pFov: 66 },
  pitch: { label: 'Campo', pos: [49, 1.7, 16], look: [40, 0.2, 0], fov: 50, pFov: 66 },
  vegetation: { label: 'Verde', pos: [-128, 4.2, 140], look: [-156, 4.6, 160], fov: 50, pFov: 62 },
  seats: { label: 'Sedili', pos: [9.6, 5.9, 48.2], look: [12.6, 5.0, 52.2], fov: 46, pFov: 60 },
};
export const ALIAS = { exterior: 'e1', d2: 'e1', d3: 'e3', m1: 'e1', m2: 'e2', m3: 'e3' };
export const INTROS = { 0: 'Nessuna', 1: 'Intro 1 · Rivelazione', 2: 'Intro 2 · Orbita', 3: 'Intro 3 · Ibrida' };
/** where the free area is while the future ticket panel is open: px on the right (desktop), share of the height at the bottom (phone) */
export const PANEL = { desktop: 372, phone: 0.40 };
export function readParams(search) { const q = query(search), pick = (k, set, d) => (Object.hasOwn(set, q.get(k)) ? q.get(k) : d), sc = ALIAS[q.get('scene')] ?? q.get('scene'); return { p: 'E', scene: Object.hasOwn(SCENES, sc) ? sc : 'e1', light: pick('light', LIGHTS, 'day'), q: pick('q', QUALITY, matchMedia('(pointer: coarse)').matches ? 'mobile' : 'high'), ctx: pick('ctx', CONTEXTS, 'e2'), pano: q.get('pano') === 'render' ? 'render' : 'foto', bare: q.get('bare') === '1', still: q.get('still') === '1', ui: q.get('ui') === '1', intro: Object.hasOwn(INTROS, q.get('intro')) ? +q.get('intro') : null, cam: q.get('cam') }; }
