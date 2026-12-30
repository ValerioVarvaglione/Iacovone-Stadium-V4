// NX-4.1 · Where to stand to choose a block or a seat. A long stand (134 × 14 m) seen from the front is a thin strip on an upright phone: what helps is height, a diagonal, and using exactly the part of the screen that is free.
// Three ways, compared with the user: A close from the front, B raised, C oblique with depth. The candidates were searched offline (scripts/nx4/camera-search.mjs): none crosses roof or concrete, none hides seats, none is wider than 46° off the axis. Here only the choice for the free area of this screen.
import * as THREE from 'three';
const UP = new THREE.Vector3(0, 1, 0), t = new THREE.Vector3(), m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), rq = new THREE.Quaternion(); export const FACE = [[0, 1], [0, -1], [-1, 0], [1, 0]];   // west, east, north, south → towards the pitch
export const STYLES = ['a', 'b', 'c'];
/** up vector turned around the line of sight: a map-like tilt, only for cameras that look down */
export const upOf = (pos, look, roll) => (roll ? UP.clone().applyQuaternion(rq.setFromAxisAngle(t.copy(look).sub(pos).normalize(), roll)) : UP.clone());
/** directions of the points as tangents, seen from a camera */
export function tangents(P, pos, look, up = UP) { m4.lookAt(pos, look, up); qt.setFromRotationMatrix(m4).invert(); return P.map(p => { t.copy(p).sub(pos).applyQuaternion(qt); const z = Math.max(1, -t.z); return [t.x / z, t.y / z]; }); }
/** pixels per tangent that fit all points in the free area */
export function scaleOf(T, a, fill = 1) { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const [x, y] of T) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return fill * Math.min((a.w - (a.left ?? 0) - (a.right ?? 0)) / (x1 - x0), (a.h - (a.top ?? 0) - (a.bottom ?? 0)) / (y1 - y0)); }
/** how thick a block looks: smallest distance between two parallel lines around it */
const SPIN = Array.from({ length: 12 }, (_, k) => [Math.cos(k * Math.PI / 12), Math.sin(k * Math.PI / 12)]);
export const thickness = T => { let best = 9; for (const [c, s] of SPIN) { let a = 9, b = -9; for (const [x, y] of T) { const v = x * c + y * s; a = Math.min(a, v); b = Math.max(b, v); } best = Math.min(best, b - a); } return best; };
/** corners of every block: enough to judge a camera */
export function corners(m, blocks) { return blocks.map(b => { const rows = new Map(); for (const i of b.seats) { const r = m.row[i], o = rows.get(r) ?? [i, i]; if (m.number[i] < m.number[o[0]]) o[0] = i; if (m.number[i] > m.number[o[1]]) o[1] = i; rows.set(r, o); } const K = [...rows.keys()].sort((x, y) => x - y), pick = [K[0], K[Math.floor(K.length / 2)], K.at(-1)]; return pick.flatMap(r => rows.get(r)).map(i => new THREE.Vector3(m.x[i], m.y[i] + 0.5, m.z[i])); }); }
/** thickness of the blocks in pixels: the typical one and the small ones count, one tiny block cannot be saved by any camera */
export const judge = list => { const L = [...list].sort((x, y) => x - y); return L[Math.min(1, L.length - 1)] + L[0] * 0.4 + L[Math.floor(L.length / 2)] * 0.5; };
export function standAt(c, sector, [along, away, y, f, roll]) { const [nx, nz] = FACE[sector], pos = nz ? new THREE.Vector3(c.x + along, y, c.z + nz * away) : new THREE.Vector3(c.x + nx * away, y, c.z + along), look = c.clone(); if (nz) look.x += along * f; else look.z += along * f; return { pos, look, up: upOf(pos, look, roll / 57.2958) }; }
