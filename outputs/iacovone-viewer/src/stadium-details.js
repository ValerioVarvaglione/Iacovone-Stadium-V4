import * as THREE from 'three';

/*
 Sports details added at load time on top of the exported model (the .blend/GLB sources are not modified):
   - the player tunnel: concrete portal, lit corridor and a bright far end, replacing the featureless dark box of the export
   - corner flags
 All dimensions are in metres and follow the ARCH_player_tunnel_void footprint of the export (x ±3.5, z 38.4–41.6).
*/
const standard = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...options });
function box(w, h, d, x, y, z, material, name) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z); mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}

export function buildTunnel() {
  const group = new THREE.Group(); group.name = 'DETAIL_player_tunnel';
  const concrete = standard(0xc7c8c3), floorMat = standard(0x3b3f43, { roughness: 0.55 }), wall = standard(0xd7d8d4), ceiling = standard(0xa9acaf);
  const blue = standard(0x1d4fa8, { roughness: 0.5 }), white = standard(0xf2f2ee), red = standard(0xb3142b, { roughness: 0.5 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff6e0, toneMapped: false });
  const zMouth = 38.0, depth = 4.4, zBack = zMouth + depth;
  group.add(box(7, 0.12, depth, 0, 0.1, zMouth + depth / 2, floorMat, 'tunnel_floor'));
  for (const side of [-1, 1]) group.add(box(0.3, 3.4, depth, side * 3.65, 1.75, zMouth + depth / 2, wall, 'tunnel_wall'));
  group.add(box(7.6, 0.3, depth, 0, 3.6, zMouth + depth / 2, ceiling, 'tunnel_ceiling'));
  for (const z of [zMouth + 1.0, zMouth + 2.2, zMouth + 3.4]) group.add(box(4.6, 0.04, 0.22, 0, 3.4, z, lamp, 'tunnel_light'));
  // far end: the corridor continues into the stand, lit warm instead of a black void
  const glowCanvas = document.createElement('canvas'); glowCanvas.width = 64; glowCanvas.height = 128;
  const g = glowCanvas.getContext('2d'), gradient = g.createLinearGradient(0, 0, 0, 128);
  gradient.addColorStop(0, '#fff3d6'); gradient.addColorStop(0.55, '#e9c07d'); gradient.addColorStop(1, '#6a5030'); g.fillStyle = gradient; g.fillRect(0, 0, 64, 128);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glowCanvas), toneMapped: false }));
  glow.position.set(0, 1.8, zBack - 0.02); glow.rotation.y = Math.PI; glow.name = 'tunnel_far_end'; group.add(glow);
  // portal frame towards the pitch (club colours on the lintel)
  for (const side of [-1, 1]) group.add(box(0.9, 4.1, 0.7, side * 4.1, 2.05, zMouth - 0.1, concrete, 'tunnel_pier'));
  group.add(box(9.1, 0.8, 0.7, 0, 4.1, zMouth - 0.1, blue, 'tunnel_lintel'));
  group.add(box(9.12, 0.12, 0.72, 0, 3.78, zMouth - 0.1, white, 'tunnel_lintel_band'));
  group.add(box(9.14, 0.1, 0.74, 0, 4.4, zMouth - 0.1, red, 'tunnel_lintel_band_red'));
  return group;
}

export function buildCornerFlags(halfLength = 52.7, halfWidth = 33.9) {
  const group = new THREE.Group(); group.name = 'DETAIL_corner_flags';
  const pole = new THREE.CylinderGeometry(0.018, 0.018, 1.55, 8).translate(0, 0.775, 0);
  const flag = new THREE.BufferGeometry(); flag.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.5, 0, 0, 1.15, 0, 0.42, 1.32, 0], 3)); flag.computeVertexNormals();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.5 }), flagMat = new THREE.MeshStandardMaterial({ color: 0xd6a414, roughness: 0.8, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const flagGroup = new THREE.Group(); flagGroup.position.set(sx * halfLength, 0, sz * halfWidth);
    flagGroup.add(new THREE.Mesh(pole, poleMat), new THREE.Mesh(flag, flagMat));
    flagGroup.rotation.y = sx > 0 ? Math.PI : 0; flagGroup.traverse(o => { if (o.isMesh) o.castShadow = true; });
    group.add(flagGroup);
  }
  return group;
}
