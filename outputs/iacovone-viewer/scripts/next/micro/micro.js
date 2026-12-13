// NX0 micro-benchmark — same geometry (real seat LOD1), same instances (real seat layout, optionally ×k), same camera, same resolution, SAME lighting model.
//   A  three InstancedMesh + MeshStandardMaterial (stock PBR, hemisphere + directional light: what R3 renders seats with)
//   B  three InstancedMesh + ShaderMaterial running the "lite" shading below (specialised Three.js)
//   C  raw WebGL2, the identical "lite" GLSL, own buffers/VAO, one instanced draw (no library)
// Original implementations. B and C share the fragment/vertex body character by character, so B vs C isolates library overhead and A vs B isolates material cost.
import * as THREE from 'three';
import { createSeatLayout } from '../../../src/seat-layout.js';
import { buildSeatLOD1 } from '../../../src/seat-geometry.js';

const q = new URLSearchParams(location.search), W = +q.get('w') || 1440, H = +q.get('h') || 900, DPR = +q.get('dpr') || 1, MULT = +q.get('mult') || 1, FRAMES = +q.get('frames') || 40;
const canvas = document.getElementById('c'); canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR); canvas.style.width = W + 'px'; canvas.style.height = H + 'px';

// ── instances ──
const base = createSeatLayout(), N = base.length * MULT, mats = new Float32Array(N * 16), cols = new Float32Array(N * 3);
{ const d = new THREE.Object3D(), c = new THREE.Color(); let k = 0;
  for (let m = 0; m < MULT; m++) for (const s of base) { d.position.set(s.x + m * 0.001, s.floorY ?? s.y - 0.12, s.z); d.rotation.set(0, s.yaw, 0); d.updateMatrix(); d.matrix.toArray(mats, k * 16); c.setHex(k % 7 === 0 ? 0xd4f0ff : 0x1f4d7a); cols.set([c.r, c.g, c.b], k * 3); k++; } }
const geo = buildSeatLOD1(); const pos = geo.attributes.position.array, nor = geo.attributes.normal.array, idx = geo.index ? geo.index.array : null, vcount = geo.attributes.position.count, tris = (idx ? idx.length : vcount) / 3;
const aoArr = geo.attributes.aAO?.array ?? new Float32Array(vcount).fill(1);
const POSES = { hero: { p: [-430, 250, 430], t: [0, 0, 0], fov: 32 }, sector: { p: [0, 4, 0], t: [0, 9, -48], fov: 60 }, seat: { p: [1.5, 6.5, -39], t: [0, 2, 0], fov: 70 } };

// ── shared lite shading (GLSL body identical in B and C) ──
const VS_BODY = `
  vec4 wp = M * vec4(position, 1.0); vec3 wn = normalize(mat3(M) * normal);
  vNormal = wn; vColor = col; vAO = ao; vec4 mv = viewMatrix * wp; vDepth = -mv.z; gl_Position = projectionMatrix * mv;`;
const FS_BODY = `
  vec3 n = normalize(vNormal); vec3 L = normalize(vec3(0.35, 0.8, 0.45)); float hemi = n.y * 0.5 + 0.5; float dif = max(dot(n, L), 0.0);
  vec3 c = vColor * (mix(vec3(0.22, 0.24, 0.3), vec3(0.55, 0.58, 0.65), hemi) + vec3(0.85, 0.82, 0.78) * dif) * vAO; float f = 1.0 - exp(-vDepth * vDepth * 6.0e-6); c = mix(c, vec3(0.5, 0.58, 0.7), f); out_color = vec4(c, 1.0);`;

function cameraFor(pose) { const cam = new THREE.PerspectiveCamera(pose.fov, W / H, 0.3, 2000); cam.position.set(...pose.p); cam.lookAt(...pose.t); cam.updateMatrixWorld(); return cam; }

function makeThree(kind, canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' }); const r = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true }); r.setPixelRatio(1); r.setSize(canvas.width, canvas.height, false); r.setClearColor(0x0b1424);
  const scene = new THREE.Scene(); let mat;
  if (kind === 'A') { mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.46, metalness: 0 }); const sun = new THREE.DirectionalLight(0xfff2e0, 2.2); sun.position.set(0.35, 0.8, 0.45); scene.add(new THREE.HemisphereLight(0xaab8d0, 0x3a3d48, 1.0), sun); scene.fog = new THREE.FogExp2(0x7f94b3, 0.0025); }
  else mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: `in float aAO; out vec3 vNormal; out vec3 vColor; out float vAO; out float vDepth; void main(){ mat4 M = instanceMatrix; vec3 col = instanceColor; float ao = aAO;${VS_BODY} }`,
      fragmentShader: `precision highp float; in vec3 vNormal; in vec3 vColor; in float vAO; in float vDepth; out vec4 out_color; void main(){${FS_BODY}}` });
  const g = geo.clone(); g.setAttribute('aAO', new THREE.BufferAttribute(aoArr, 1)); const mesh = new THREE.InstancedMesh(g, mat, N); mesh.instanceMatrix.array.set(mats); mesh.instanceColor = new THREE.InstancedBufferAttribute(cols.slice(), 3); mesh.frustumCulled = false; scene.add(mesh);
  return { r, gl, draw: cam => { r.render(scene, cam); }, info: () => ({ calls: r.info.render.calls, tris: r.info.render.triangles, programs: r.info.programs.length }), dispose: () => r.dispose() };
}
function makeRaw(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
  const vs = `#version 300 es\nprecision highp float; layout(location=0) in vec3 position; layout(location=1) in vec3 normal; layout(location=2) in float aAO; layout(location=3) in vec4 m0; layout(location=4) in vec4 m1; layout(location=5) in vec4 m2; layout(location=6) in vec4 m3; layout(location=7) in vec3 instanceColor;
    uniform mat4 viewMatrix; uniform mat4 projectionMatrix; out vec3 vNormal; out vec3 vColor; out float vAO; out float vDepth; void main(){ mat4 M = mat4(m0, m1, m2, m3); vec3 col = instanceColor; float ao = aAO;${VS_BODY} }`;
  const fs = `#version 300 es\nprecision highp float; in vec3 vNormal; in vec3 vColor; in float vAO; in float vDepth; out vec4 out_color; void main(){${FS_BODY}}`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const buf = (data, loc, size, div = 0, stride = 0, offset = 0) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset); if (div) gl.vertexAttribDivisor(loc, div); return b; };
  buf(pos, 0, 3); buf(nor, 1, 3); buf(aoArr, 2, 1);
  const mb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, mb); gl.bufferData(gl.ARRAY_BUFFER, mats, gl.STATIC_DRAW); for (let k = 0; k < 4; k++) { gl.enableVertexAttribArray(3 + k); gl.vertexAttribPointer(3 + k, 4, gl.FLOAT, false, 64, k * 16); gl.vertexAttribDivisor(3 + k, 1); }
  buf(cols, 7, 3, 1);
  if (idx) { const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); }
  const uV = gl.getUniformLocation(prog, 'viewMatrix'), uP = gl.getUniformLocation(prog, 'projectionMatrix'); const itype = idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
  gl.enable(gl.DEPTH_TEST); gl.clearColor(0.043, 0.078, 0.141, 1);
  return { gl, draw: cam => { gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(prog); gl.bindVertexArray(vao); cam.updateMatrixWorld(); gl.uniformMatrix4fv(uV, false, cam.matrixWorldInverse.elements); gl.uniformMatrix4fv(uP, false, cam.projectionMatrix.elements);
    if (idx) gl.drawElementsInstanced(gl.TRIANGLES, idx.length, itype, 0, N); else gl.drawArraysInstanced(gl.TRIANGLES, 0, vcount, N); }, info: () => ({ calls: 1, tris: tris * N, programs: 1 }) };
}
async function measure(impl, poseName) {
  const cam = cameraFor(POSES[poseName]), gl = impl.gl, px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (let i = 0; i < 6; i++) impl.draw(cam); sync();
  const runs = [], cpu = [];
  for (let rep = 0; rep < 5; rep++) { const t0 = performance.now(); for (let i = 0; i < FRAMES; i++) impl.draw(cam); const t1 = performance.now(); sync(); const t2 = performance.now(); cpu.push((t1 - t0) / FRAMES); runs.push((t2 - t0) / FRAMES); }
  runs.sort((a, b) => a - b); cpu.sort((a, b) => a - b); return { msPerFrame: +runs[2].toFixed(3), msMin: +runs[0].toFixed(3), msMax: +runs[4].toFixed(3), cpuSubmitMs: +cpu[2].toFixed(3), info: impl.info() };
}
const out = { N, trianglesPerSeat: tris, canvas: [canvas.width, canvas.height], dpr: DPR, mult: MULT, frames: FRAMES, results: {} };
const gpuName = (() => { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; })(); out.gpu = gpuName;
for (const kind of ['A', 'B', 'C']) {
  const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; document.body.appendChild(c);
  const impl = kind === 'C' ? makeRaw(c) : makeThree(kind, c); out.results[kind] = {};
  for (const pose of Object.keys(POSES)) out.results[kind][pose] = await measure(impl, pose);
  impl.dispose?.(); c.remove();
}
window.__micro = out; document.title = 'done';
