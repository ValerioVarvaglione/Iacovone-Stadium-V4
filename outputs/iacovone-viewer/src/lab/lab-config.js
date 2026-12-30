// NX-3.2 · Photorealism Lab: what is compared. Every variant uses the same cameras and, from A on, the same corrected geometry; O is NX-2 as published, kept as the historical reference.
export const PIPELINES = {
  O: { label: 'NX-2 originale', geo: 'nx2', pipe: 'a', what: 'La versione attuale: modello e grafica NX-2, senza modifiche.' },
  A: { label: 'Grafica NX-2', geo: 'real', pipe: 'a', what: 'Geometria corretta con la grafica attuale.' },
  B: { label: 'PBR avanzato', geo: 'real', pipe: 'b', what: 'Geometria corretta, materiali e luci fisiche calcolati dal vivo.' },
  C: { label: 'Ibrido Blender', geo: 'real', pipe: 'c', what: 'Geometria corretta, luce precalcolata in Blender e riflessi dal vivo.' },
  N1: { label: 'Neutro prima', geo: 'nx2', pipe: 'n', what: 'Modello NX-2 in materiale neutro: si giudicano solo le proporzioni.' },
  N2: { label: 'Neutro dopo', geo: 'real', pipe: 'n', what: 'Modello corretto in materiale neutro: si giudicano solo le proporzioni.' },
};
export const LIGHTS = { day: 'Giorno', night: 'Notte' };
export const QUALITY = { high: 'Alta', mobile: 'Mobile' };
export const SIGNAGE = { off: 'Senza insegna', planned: 'Insegna di progetto' };
// COMMERCIAL cameras: what a buyer sees. Low, close, little context.
export const SCENES = {
  exterior: { label: 'Esterno', pos: [-112, 52, -184], look: [-14, 5, -12], fov: 44, portraitPos: [-345, 88, -118], portraitLook: [-6, -14, -4], portraitFov: 70 },
  interior: { label: 'Interno', pos: [-24, 8.3, -53.4], look: [4, 8.2, 40], fov: 58, portraitFov: 78 },
  seat: { label: 'Dal posto', seat: true, fov: 64, portraitFov: 82 },
};
// TECHNICAL cameras: solved from photographs, only to check the geometry (docs/nx3/GEOMETRIA.md). dir = view direction, fov = vertical degrees of the photo itself.
export const TECH = {
  foto9: { label: 'Foto 9 (drone da ovest)', pos: [-129.2, 98.1, -181.2], ypr: [56.9, -18.2, -0.1], fov: 41.8, size: [2048, 1152] },
  drone18: { label: 'Drone, secondo 18', pos: [5.6, 115.5, -27.6], ypr: [88.6, -72, -0.4], fov: 44.1, size: [1022, 577] },
  drone22: { label: 'Drone, secondo 22', pos: [-13.4, 122.2, -146.1], ypr: [82.4, -42.4, -1.3], fov: 41.3, size: [1022, 577] },
  foto11: { label: 'Foto 11 (drone da sud-est)', pos: [-207.5, 95.5, 176.4], ypr: [-37.43, -16.05, 0.7], fov: 52.9, size: [1179, 955] },
  foto1: { label: 'Foto 1 (da nord-est)', pos: [363.9, 51.1, 123.6], ypr: [-159.7, -6.42, 0.18], fov: 23.3, size: [1920, 1440] },
  campoNord: { label: 'Video dal campo, Curva Nord', pos: [10.4, 1.6, -34.4], ypr: [43.44, -8.98, 2.18], fov: 65.4, size: [1206, 2200] },
  campoEst: { label: 'Video dal campo, Tribuna Est', pos: [10.2, 1.6, -34.2], ypr: [69.74, -10.36, -0.13], fov: 65.6, size: [1206, 2200] },
  campoSud: { label: 'Video dal campo, Curva Sud', pos: [-14.1, 2.5, -21.6], ypr: [164.73, -7.35, -0.74], fov: 61.5, size: [1206, 2200] },
};
export const query = search => new URLSearchParams(search);   // the only place where lab pages read the address (test/r3-release.test.js)
export function readParams(search) {
  const q = new URLSearchParams(search), pick = (k, set, d) => (Object.hasOwn(set, q.get(k)) ? q.get(k) : d);
  return { p: pick('p', PIPELINES, 'A'), scene: pick('scene', SCENES, 'exterior'), light: pick('light', LIGHTS, 'day'), q: pick('q', QUALITY, 'high'), sign: pick('sign', SIGNAGE, 'off'), cam: pick('cam', TECH, null), bare: q.get('bare') === '1' };
}
export const toQuery = o => `?p=${o.p}&scene=${o.scene}&light=${o.light}&q=${o.q}&sign=${o.sign}`;
