/*
 Isolated graphics benchmark (dev only, not part of the production build).
 Same GLB, same stadium portion (no neighbourhood), same seats, same camera shots, same lights, same canvas size.
   mode=A  WebGLRenderer, the current pipeline
   mode=B  WebGLRenderer + GTAO ambient occlusion (three/addons, no extra dependency)
   mode=C  Three.js WebGPURenderer (falls back to its WebGL2 backend when WebGPU is unavailable: reported)
 Run with scripts/bench/run-bench.mjs, which loads each mode in headless Chrome and writes docs/benchmark/results.json.
*/
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { batchStatic, instanceColumns } from './batch-static.js';
import { createSeatRenderer } from './seats.js';

const params = new URLSearchParams(location.search);
const mode = (params.get('mode') || 'A').toUpperCase();
const W = 1280, H = 720;
const t00 = performance.now();
const host = document.getElementById('c');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xb9d3ea);
scene.fog = new THREE.FogExp2(0xb9d3ea, 0.0005);
const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 2400);
scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x8d8a7a, 2.4));
const sun = new THREE.DirectionalLight(0xfff1dc, 2.8); sun.position.set(120, 170, 90);
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 130, bottom: -130, near: 20, far: 460 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6; sun.castShadow = true; scene.add(sun);

let renderer, composer = null, backend = 'webgl2', note = '';
let render = () => renderer.render(scene, camera);
let sync = async () => { const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); };

async function makeRenderer() {
  if (mode === 'C') {
    const { WebGPURenderer } = await import('three/webgpu');
    renderer = new WebGPURenderer({ antialias: true, forceWebGL: params.get('force') === 'webgl' });
    await renderer.init();
    backend = renderer.backend?.isWebGPUBackend ? 'webgpu' : 'webgl2-fallback';
    if (backend !== 'webgpu') note = 'WebGPU non disponibile in questo browser: WebGPURenderer usa il backend WebGL2';
    sync = async () => { const device = renderer.backend?.device; if (device) await device.queue.onSubmittedWorkDone(); };
  } else {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  }
  renderer.setPixelRatio(1); renderer.setSize(W, H);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  host.append(renderer.domElement);
}

async function makeComposer() {
  const [{ EffectComposer }, { RenderPass }, { GTAOPass }, { OutputPass }] = await Promise.all([
    import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'),
    import('three/addons/postprocessing/GTAOPass.js'), import('three/addons/postprocessing/OutputPass.js')]);
  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }));
  composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, W, H);
  ao.output = GTAOPass.OUTPUT.Default;
  ao.updateGtaoMaterial({ radius: 2.2, distanceExponent: 1.4, thickness: 1.2, scale: 1.2, samples: 16, distanceFallOff: 1, screenSpaceRadius: false });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  ao.blendIntensity = 1.0;
  composer.addPass(ao); composer.addPass(new OutputPass());
  render = () => composer.render();
}

const shots = {
  overview: { position: [150, 80, 190], target: [0, 8, 0], fov: 36 },
  sector: { position: [26, 66, -60], target: [0, 5, 60], fov: 40 },
  seat: null,   // filled once seats exist (an eye-height seat in the east lower tier)
};

async function boot() {
  await makeRenderer();
  await MeshoptDecoder.ready;
  const gltf = await new Promise((resolve, reject) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('/iacovone-v5-1-web.glb', resolve, undefined, reject));
  const tGlb = performance.now() - t00;
  const stadium = gltf.scene; scene.add(stadium);
  stadium.traverse(object => {
    if (object.isLight) { object.visible = false; return; }
    if (!object.isMesh) return;
    if (object.name.startsWith('URB_') || object.name.startsWith('CTX_') && false) { object.visible = false; return; }
    if (object.name.startsWith('ARCH_') || object.name.startsWith('BASE_V51')) { object.castShadow = true; object.receiveShadow = true; }
    if (object.name.startsWith('ROOF_') || object.name.startsWith('TRUSS_V51_')) { object.castShadow = true; object.material.side = THREE.DoubleSide; }
    if (object.name.startsWith('PITCH_') || object.name.includes('_ROW_') || object.name.startsWith('ENV_')) object.receiveShadow = true;
  });
  batchStatic(stadium, scene); instanceColumns(stadium, scene);
  const seats = createSeatRenderer(scene);
  seats.setLOD('SECTOR', 'MEDIUM');
  const eyeSeat = seats.seats.find(s => s.sector === 'east' && s.tier === 'L' && s.row === 9) ?? seats.seats[0];
  const floor = eyeSeat.floorY ?? eyeSeat.y - 0.12;
  shots.seat = { position: [eyeSeat.x, floor + 1.18, eyeSeat.z], target: [eyeSeat.x * 0.3, 2, -eyeSeat.z * 0.4], fov: 64 };
  if (mode === 'B') await makeComposer();
  renderer.shadowMap.needsUpdate = true;
  await setShot('overview');
  for (let i = 0; i < 6; i++) { render(); await new Promise(r => requestAnimationFrame(r)); }
  const tReady = performance.now() - t00;
  window.__bench.loadMs = { glb: Math.round(tGlb), ready: Math.round(tReady) };
  window.__bench.ready = true;
}

async function setShot(name) {
  const shot = shots[name];
  camera.position.set(...shot.position); camera.fov = shot.fov; camera.updateProjectionMatrix();
  camera.lookAt(...shot.target);
  if (name === 'seat') seatsNearLOD(); else seatsFarLOD();
  renderer.shadowMap.needsUpdate = true;
}
let seatsRef = null;
function seatsNearLOD() {}
function seatsFarLOD() {}

const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
async function measure(name, frames = 120) {
  await setShot(name);
  for (let i = 0; i < 20; i++) { render(); await sync(); }
  // 1) throughput: back-to-back renders, GPU synchronised after each
  const costs = [];
  for (let i = 0; i < frames; i++) { const t = performance.now(); render(); await sync(); costs.push(performance.now() - t); renderer.shadowMap.needsUpdate = false; }
  // 2) paced: requestAnimationFrame (what the user actually gets), camera drifting so nothing is cached
  const paced = []; let last = null, jitter = 0;
  for (let i = 0; i < frames; i++) {
    await new Promise(r => requestAnimationFrame(r));
    const now = performance.now(); if (last !== null) paced.push(now - last); last = now;
    jitter += 0.002; camera.position.x += Math.sin(jitter) * 0.02; render();
  }
  const info = renderer.info; info.autoReset = false; info.reset(); render(); await sync(); info.autoReset = true;
  return {
    shot: name,
    throughputMsMedian: +pct(costs, 0.5).toFixed(2), throughputMsP95: +pct(costs, 0.95).toFixed(2), throughputFps: +(1000 / (costs.reduce((a, b) => a + b, 0) / costs.length)).toFixed(1),
    pacedMsMedian: +pct(paced, 0.5).toFixed(2), pacedMsP95: +pct(paced, 0.95).toFixed(2), pacedFps: +(1000 / (paced.reduce((a, b) => a + b, 0) / paced.length)).toFixed(1),
    drawCalls: info.render?.drawCalls ?? info.render?.calls, triangles: info.render?.triangles,
    geometries: info.memory?.geometries, textures: info.memory?.textures,
    jsHeapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null,
  };
}

window.__bench = {
  mode, ready: false, measure, setShot,
  get backend() { return backend; }, get note() { return note; },
  get gpu() { try { const gl = renderer.getContext?.(); const ext = gl?.getExtension?.('WEBGL_debug_renderer_info'); return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null; } catch { return null; } },
  loadMs: null,
};
document.getElementById('log').textContent = `mode ${mode}`;
boot().catch(error => { window.__bench.error = String(error?.stack ?? error); console.error(error); });
