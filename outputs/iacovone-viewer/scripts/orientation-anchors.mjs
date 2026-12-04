/* Writes docs/v6-orientation-anchors.json: named streets of the official sources, Campo B and the main stadium elements in the model plan frame. */
import { writeFileSync } from 'node:fs';
import { GEO, loadDoc, registerContext, enuPoint, ring, featureId, byId, enuCentroid, findNode, centroidXYZ, compassOf } from './geo-fit.mjs';
const doc = await loadDoc(), { fit, pairs, toModel } = await registerContext(doc);
const pitch = toModel(enuCentroid(byId.get('298330262')));
const roads = {};
for (const name of ['Via Ancona', 'Via Lago Maggiore', "Via Maestri del Lavoro d'Italia", 'Viale Maestri del Lavoro', 'Via Lago Alimini Grande', 'Via Lago di Como', 'Via Erasmo Iacovone']) {
  roads[name] = GEO.features.filter(f => f.properties.name === name && f.properties.highway).map(f => ring(f).map(p => { const m = toModel(enuPoint(p)); return [+(m.x - pitch.x).toFixed(1), +(m.z - pitch.z).toFixed(1)]; }));
}
const rel = m => ({ x: +(m.x - pitch.x).toFixed(1), z: +(m.z - pitch.z).toFixed(1) });
const campoB = rel(toModel(enuCentroid(byId.get('85729793'))));
const el = n => { const node = findNode(doc, n); if (!node) return null; const c = centroidXYZ(node); return { x: +c[0].toFixed(1), z: +c[2].toFixed(1) }; };
const out = { fit: { buildings: pairs.length, rmsM: +fit.rms.toFixed(2), rotationDeg: +fit.thetaDeg.toFixed(1) }, pitchCentreModel: { x: +pitch.x.toFixed(1), z: +pitch.z.toFixed(1) }, campoB: { ...campoB, compass: compassOf(campoB) },
  sign: el('SIGN_IACOVONE_STADIUM'), campoBTurf: el('URB_campoB_turf'), roads };
writeFileSync(new URL('../../../docs/v6-orientation-anchors.json', import.meta.url), JSON.stringify(out));
console.log(JSON.stringify({ ...out, roads: Object.fromEntries(Object.entries(roads).map(([k, v]) => [k, v.length + ' ways'])) }));
