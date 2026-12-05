import * as THREE from 'three';

/* V9 building pilot LOD. The pilot building ships as three nodes (URB_pilot_<osm id>_LOD0/1/2, Blender stage16) that are NOT merged into the urban batches:
   exactly one level is visible at a time, chosen from the camera distance with hysteresis so that a camera hovering around a threshold never flickers.
   LOD0 full detail (openings, balconies, shutters) · LOD1 decals and slabs · LOD2 block. The thresholds travel with the model (extras v9_lod_max_m). */
export const PILOT_NAME = /^URB_pilot_(\d+)_LOD(\d)/;
export const HYSTERESIS = 0.07;                            // ±7 % of the threshold

/** Pure: next level given the current one, the distance and the per-level maximum distances (last = Infinity). */
export function nextLevel(current, distance, maxima) {
  let level = current;
  while (level < maxima.length - 1 && distance > maxima[level] * (1 + HYSTERESIS)) level++;
  while (level > 0 && distance < maxima[level - 1] * (1 - HYSTERESIS)) level--;
  return level;
}

export function createPilotLod(root) {
  const pilots = new Map(); const point = new THREE.Vector3();
  root.traverse(object => {
    if (!object.isMesh) return;
    const m = PILOT_NAME.exec(object.name); if (!m) return;
    const [, id, lod] = m; const level = Number(lod);
    const pilot = pilots.get(id) ?? pilots.set(id, { id, byLevel: new Map(), centre: null, current: 0, box: new THREE.Box3() }).get(id);
    let node = object; while (node && !node.userData?.v9_lod_max_m && node !== root) node = node.parent;
    const max = node?.userData?.v9_lod_max_m ?? [280, 520, 99999][level];
    const entry = pilot.byLevel.get(level) ?? pilot.byLevel.set(level, { level, max: max >= 99999 ? Infinity : max, meshes: [] }).get(level);
    entry.meshes.push(object);
    pilot.box.union(new THREE.Box3().setFromObject(object));
    object.castShadow = object.receiveShadow = false;
  });
  // levels may be sparse (extensions ship LOD1 and LOD2 only): work on the ordered list of the levels that exist
  for (const pilot of pilots.values()) {
    pilot.levels = [...pilot.byLevel.values()].sort((a, b) => a.level - b.level); pilot.maxima = pilot.levels.map(l => l.max);
    pilot.centre = pilot.box.getCenter(new THREE.Vector3()); pilot.radius = pilot.box.getSize(new THREE.Vector3()).length() / 2;
  }
  const apply = pilot => pilot.levels.forEach((entry, index) => entry.meshes.forEach(mesh => { mesh.userData.lodOff = index !== pilot.current; }));
  for (const pilot of pilots.values()) apply(pilot);
  return {
    pilots,
    /** returns true when any level changed (the caller then refreshes visibility and asks for a frame) */
    update(cameraPosition) {
      let changed = false;
      for (const pilot of pilots.values()) {
        const distance = Math.max(0, point.copy(cameraPosition).distanceTo(pilot.centre) - pilot.radius * 0.5);
        const next = nextLevel(pilot.current, distance, pilot.maxima);
        if (next !== pilot.current) { pilot.current = next; apply(pilot); changed = true; }
      }
      return changed;
    },
    /** { osmId: shown LOD number } */
    currentLevels: () => Object.fromEntries([...pilots.values()].map(p => [p.id, p.levels[p.current].level])),
  };
}
