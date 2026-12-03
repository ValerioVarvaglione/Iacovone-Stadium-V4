import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createSeatLayout, representativeSeat } from './seat-layout.js';

// Club colours as measured on sstarantocalcio.it (crimson #980719, blue #2569b2),
// lifted slightly so tiers read clearly from the sector camera.
const SEAT_COLORS = { red: 0xa80f26, blue: 0x2468b0 };

// One shared geometry for every seat: cushion plus a slightly reclined backrest.
// Seat positions and ids come untouched from seat-layout.js.
function buildSeatGeometry(withBack) {
  const cushion = new THREE.BoxGeometry(0.5, 0.14, 0.46);
  if (!withBack) return cushion;
  const back = new THREE.BoxGeometry(0.5, 0.5, 0.085);
  back.rotateX(0.14); back.translate(0, 0.3, 0.215);
  const merged = mergeGeometries([cushion, back], false);
  cushion.dispose(); back.dispose();
  return merged;
}

// Bevelled side profile extruded across the seat width: soft edges for close views.
function buildDetailGeometry() {
  const shape = new THREE.Shape();
  [[-0.24, -0.07], [0.25, -0.07], [0.3, 0.58], [0.205, 0.58], [0.165, 0.1], [-0.24, 0.1]].forEach(([z, y], i) => (i ? shape.lineTo(z, y) : shape.moveTo(z, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.46, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 1 });
  geometry.rotateY(-Math.PI / 2);                 // extrusion axis → seat width (x), profile x → depth (z)
  geometry.translate(0.23, 0, 0);
  geometry.computeVertexNormals();
  return geometry;
}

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

  const geometries = { full: buildSeatGeometry(true), light: buildSeatGeometry(false), detail: buildDetailGeometry() };
  const materials = {
    red: new THREE.MeshStandardMaterial({ color: SEAT_COLORS.red, roughness: 0.55, metalness: 0 }),
    blue: new THREE.MeshStandardMaterial({ color: SEAT_COLORS.blue, roughness: 0.55, metalness: 0 }),
  };
  const dummy = new THREE.Object3D();
  const bodies = [];
  let detail = 'full';
  for (const [key, groupSeats] of groups) {
    const mesh = new THREE.InstancedMesh(geometries.full, materials[groupSeats[0].color], groupSeats.length);
    mesh.name = `SEATS_${key}`; mesh.userData.allSeats = groupSeats; mesh.userData.seatIds = [];
    mesh.visible = false; mesh.castShadow = false; mesh.receiveShadow = true;
    scene.add(mesh); bodies.push(mesh);
  }

  // Close-up copies (bevelled geometry) for seats near the viewer in SEAT mode.
  const closeups = bodies.map(mesh => {
    const near = new THREE.InstancedMesh(geometries.detail, mesh.material, mesh.userData.allSeats.length);
    near.name = mesh.name.replace('SEATS_', 'SEATS_NEAR_'); near.count = 0; near.visible = false; near.receiveShadow = true;
    scene.add(near); return near;
  });
  const NEAR_RADIUS = 34;

  function populate(profile, focus = null) {
    const skip = profile === 'LOW' ? 2 : 1;
    detail = profile === 'LOW' ? 'light' : 'full';
    bodies.forEach((mesh, g) => {
      mesh.geometry = geometries[detail];
      const near = closeups[g];
      let count = 0, nearCount = 0;
      const ids = [];
      mesh.userData.allSeats.forEach((seat, index) => {
        if (index % skip !== 0) return;
        dummy.position.set(seat.x, seat.y, seat.z);
        dummy.rotation.set(0, seat.yaw, 0);
        dummy.updateMatrix();
        if (focus && profile !== 'LOW' && Math.hypot(seat.x - focus.x, seat.z - focus.z) < NEAR_RADIUS) near.setMatrixAt(nearCount++, dummy.matrix);
        else { mesh.setMatrixAt(count++, dummy.matrix); ids.push(seat.id); }
      });
      mesh.count = count; mesh.userData.seatIds = ids;
      near.count = nearCount;
      mesh.instanceMatrix.needsUpdate = true; near.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere(); if (nearCount) near.computeBoundingSphere();
    });
  }
  populate('MEDIUM');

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
  function setSelection(list) {
    list = list.slice(0, selMax);
    list.forEach((seat, i) => { dummy.position.set(seat.x, seat.floorY ?? seat.y - 0.12, seat.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); selMesh.setMatrixAt(i, dummy.matrix); });
    selMesh.count = list.length; selMesh.instanceMatrix.needsUpdate = true; selMesh.visible = list.length > 0;
  }
  function setLOD(lod, profile, focus = null) {
    if (lod !== 'OVERVIEW') populate(profile, lod === 'SEAT' ? focus : null);
    bodies.forEach((mesh, g) => { mesh.visible = lod !== 'OVERVIEW'; closeups[g].visible = lod === 'SEAT' && closeups[g].count > 0; });
  }
  function setSelected(seat, show) {
    if (!seat) { marker.visible = false; return; }
    marker.position.set(seat.x, seat.y, seat.z);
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
  return { seats, bodies, byId, marker, setLOD, setSelected, setSelection, seatFromHit, neighbour,
    get detail() { return detail; },
    representative: sector => representativeSeat(seats, sector) };
}
