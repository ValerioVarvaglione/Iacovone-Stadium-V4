import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildSeatLOD0, buildSeatLOD1, buildSeatLOD2, patchSeatMaterial } from './seat-geometry.js';
import { createSeatLayout, representativeSeat } from './seat-layout.js';
import { seatColorHex, inMosaicField } from './seat-paint.js';

// Seat colours come from the branding configuration (seat-paint.js): one white-based material, the colour of every seat is an
// instance colour, so the speckle and the TARANTO mosaic are made of real seats and cost no extra draw calls.

// Level of detail by distance from the focus point (the destination camera position):
//   LOD0 < 14 m  rounded ergonomic seat with steel supports (~700 triangles)
//   LOD1 < 70 m  two slabs + pedestal (36 triangles)
//   LOD2 beyond  two quads (4 triangles); the whole bowl in the exterior view
// One shared geometry per level, one InstancedMesh per (sector, tier, level); seat ids are preserved per mesh.
const RADII = { SEAT: [14, 70], SECTOR: [0, 70] };
const LEVELS = 3;
const NEAR_LOW = 30;                                         // metres around the eye seat that keep real (LOD1) seats on the LOW profile

export function createSeatRenderer(scene) {
  const seats = createSeatLayout();
  const byId = new Map(seats.map(seat => [seat.id, seat]));
  const groups = new Map();
  const lanes = new Map();                                    // sector|tier|row → seats ordered along the row
  for (const seat of seats) {
    const key = `${seat.sector}-${seat.tier}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(seat);
    const lane = `${seat.sector}|${seat.tier}|${seat.row}`;
    if (!lanes.has(lane)) lanes.set(lane, []);
    lanes.get(lane).push(seat);
  }
  for (const list of lanes.values()) list.sort((a, b) => a.index - b.index);

  const geometries = [buildSeatLOD0(), buildSeatLOD1(), buildSeatLOD2()];
  const seatMaterial = patchSeatMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.46, metalness: 0 }));
  const tint = new THREE.Color();
  for (const seat of seats) seat.paint = seatColorHex(seat);
  const dummy = new THREE.Object3D();
  const meshesByGroup = [];                                   // [group][level]
  const bodies = [];                                          // every instanced mesh (picking)
  for (const [key, groupSeats] of groups) {
    const levels = geometries.map((geometry, level) => {
      const mesh = new THREE.InstancedMesh(geometry, seatMaterial, groupSeats.length);
      mesh.name = `SEATS_${key}_LOD${level}`; mesh.userData.allSeats = groupSeats; mesh.userData.seatIds = []; mesh.userData.level = level;
      mesh.visible = false; mesh.count = 0; mesh.castShadow = level === 0; mesh.receiveShadow = true;
      scene.add(mesh); bodies.push(mesh); return mesh;
    });
    meshesByGroup.push(levels);
  }

  // Contact shadow under every seat that is close enough to be seen as a seat (levels 0 and 1).
  const blobTexture = (() => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
    const g = canvas.getContext('2d'), gradient = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gradient.addColorStop(0, 'rgba(0,0,0,0.75)'); gradient.addColorStop(0.55, 'rgba(0,0,0,0.35)'); gradient.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gradient; g.fillRect(0, 0, 64, 64);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; return texture;
  })();
  const blobGeometry = new THREE.PlaneGeometry(0.86, 0.86).rotateX(-Math.PI / 2);
  const blobs = new THREE.InstancedMesh(blobGeometry, new THREE.MeshBasicMaterial({ map: blobTexture, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: true }), seats.length);
  blobs.name = 'SEAT_contact_shadows'; blobs.count = 0; blobs.visible = false; blobs.frustumCulled = false; blobs.renderOrder = 1; scene.add(blobs);

  let detail = 'MEDIUM', levelCounts = [0, 0, 0];
  function populate(lod, profile, focus = null) {
    detail = profile;
    const [r0, r1] = RADII[lod] ?? RADII.SECTOR;
    const skip = profile === 'LOW' ? 2 : 1;                   // LOW thins the bowl, but never the mosaic: the artwork stays complete
    const useFocus = focus ? { x: focus.x, z: focus.z } : null;
    // Seat preview on LOW (phones, slow machines): the seats around the viewer must still be real seats. The cheap 36-triangle model
    // is used within NEAR_LOW m and the thinning/quad fallback only applies further away (before, every seat was a flat quad and half were missing).
    const nearLow = profile === 'LOW' && lod === 'SEAT' && useFocus;
    levelCounts = [0, 0, 0]; let blobCount = 0;
    meshesByGroup.forEach(levels => {
      const counts = [0, 0, 0], ids = [[], [], []];
      levels[0].userData.allSeats.forEach((seat, index) => {
        const dFocus = nearLow ? Math.hypot(seat.x - useFocus.x, seat.z - useFocus.z) : Infinity;
        if (index % skip !== 0 && !inMosaicField(seat) && dFocus > NEAR_LOW) return;
        let level = 2;
        if (nearLow) level = dFocus < NEAR_LOW ? 1 : 2;
        else if (profile !== 'LOW' && useFocus) {
          const d = Math.hypot(seat.x - useFocus.x, seat.z - useFocus.z);
          level = d < r0 ? 0 : d < r1 ? 1 : 2;
        } else if (profile !== 'LOW' && lod === 'SECTOR') level = 1;
        const floor = seat.floorY ?? seat.y - 0.12;
        dummy.position.set(seat.x, floor, seat.z); dummy.rotation.set(0, seat.yaw, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
        // the seat yaw is the row normal pointing away from the pitch; the geometry's +z (backrest side) follows it
        levels[level].setColorAt(counts[level], tint.setHex(seat.paint));
        levels[level].setMatrixAt(counts[level]++, dummy.matrix); ids[level].push(seat.id);
        if (level < 2) {
          dummy.position.y = floor + 0.015; dummy.rotation.set(0, seat.yaw, 0); dummy.updateMatrix();
          blobs.setMatrixAt(blobCount++, dummy.matrix);
        }
      });
      levels.forEach((mesh, level) => {
        mesh.count = counts[level]; mesh.userData.seatIds = ids[level]; levelCounts[level] += counts[level];
        mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; if (counts[level]) mesh.computeBoundingSphere();
      });
    });
    blobs.count = blobCount; blobs.instanceMatrix.needsUpdate = true;
  }
  populate('SECTOR', 'MEDIUM');

  // Selection marker: a ring on the cushion and a soft vertical beam.
  const marker = new THREE.Group(); marker.name = 'SEAT_marker'; marker.visible = false;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.12;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 7, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }));
  beam.position.y = 3.6;
  marker.add(ring, beam); scene.add(marker);

  // Highlight of the seats currently chosen in the seat map (never moves the camera).
  const selMax = 64;
  const selGeometry = mergeGeometries([new THREE.TorusGeometry(0.55, 0.05, 8, 28).rotateX(Math.PI / 2).translate(0, 0.12, 0),
    new THREE.CylinderGeometry(0.04, 0.04, 6, 8, 1, true).translate(0, 3.1, 0)]);
  const selMesh = new THREE.InstancedMesh(selGeometry, new THREE.MeshBasicMaterial({ color: 0xff3b52, toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false }), selMax);
  selMesh.name = 'SEAT_selection'; selMesh.count = 0; selMesh.frustumCulled = false; selMesh.visible = false; scene.add(selMesh);
  // Inside the immersive seat view the tall beam is an obstruction, so the chosen seats around the viewer get only a low ring (never the eye seat itself).
  const ringMesh = new THREE.InstancedMesh(new THREE.TorusGeometry(0.42, 0.04, 8, 24).rotateX(Math.PI / 2).translate(0, 0.62, 0),
    new THREE.MeshBasicMaterial({ color: 0xff3b52, toneMapped: false, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false }), selMax);
  ringMesh.name = 'SEAT_selection_eye'; ringMesh.count = 0; ringMesh.frustumCulled = false; ringMesh.visible = false; ringMesh.renderOrder = 5; scene.add(ringMesh);
  let selList = [], eyeId = null;
  function refreshEyeRings() {
    const list = eyeId ? selList.filter(seat => seat.id !== eyeId) : [];
    list.forEach((seat, i) => { dummy.position.set(seat.x, seat.floorY ?? seat.y - 0.12, seat.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); ringMesh.setMatrixAt(i, dummy.matrix); });
    ringMesh.count = list.length; ringMesh.instanceMatrix.needsUpdate = true; ringMesh.visible = list.length > 0;
  }
  function setSelection(list) {
    selList = list; refreshEyeRings();
    list = list.slice(0, selMax);
    list.forEach((seat, i) => { dummy.position.set(seat.x, seat.floorY ?? seat.y - 0.12, seat.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); selMesh.setMatrixAt(i, dummy.matrix); });
    selMesh.count = list.length; selMesh.instanceMatrix.needsUpdate = true; selShown = list.length > 0; selMesh.visible = selShown && selAllowed;
  }
  /* The red beam/ring is a map-level aid (sector views, flights). Inside the immersive seat view it is an obstruction: the caller switches it off. */
  let selShown = false, selAllowed = true;
  function setSelectionVisible(allowed, eyeSeatId = null) { selAllowed = !!allowed; selMesh.visible = selShown && selAllowed; marker.visible = marker.visible && selAllowed; eyeId = allowed ? null : eyeSeatId; refreshEyeRings(); }
  function setLOD(lod, profile, focus = null) {
    const visible = lod !== 'OVERVIEW' || profile !== 'LOW';
    if (visible) populate(lod, profile, focus);
    bodies.forEach(mesh => { mesh.visible = visible && mesh.count > 0; });
    blobs.visible = visible && blobs.count > 0;
  }
  function setSelected(seat, show) {
    if (!seat) { marker.visible = false; return; }
    marker.position.set(seat.x, seat.floorY ?? seat.y - 0.12, seat.z);
    marker.scale.setScalar(1);
    marker.visible = !!show;
  }
  function seatFromHit(hit) {
    if (!hit?.object?.isInstancedMesh || hit.instanceId == null) return null;
    return byId.get(hit.object.userData.seatIds?.[hit.instanceId]) ?? null;
  }
  function neighbour(seat, delta) {
    const lane = lanes.get(`${seat.sector}|${seat.tier}|${seat.row}`);
    if (!lane || lane.length < 2) return seat;
    const at = lane.findIndex(candidate => candidate.id === seat.id);
    // Step to the next seat that is actually rendered in the current profile.
    return lane[(at + delta + lane.length) % lane.length];
  }
  return { seats, bodies, byId, marker, setLOD, setSelected, setSelection, setSelectionVisible, seatFromHit, neighbour,
    get detail() { return detail; },
    get levelCounts() { return [...levelCounts]; },
    representative: sector => representativeSeat(seats, sector) };
}
