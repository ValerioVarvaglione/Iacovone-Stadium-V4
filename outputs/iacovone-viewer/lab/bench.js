/* V9 renderer laboratory (isolated: not imported by the production viewer, not in its bundle).
   ?lib=three-webgl | three-webgpu | three-webgpu-webgl2 | babylon-webgpu    &glb=plain.glb | etc1s-all.glb | uastc-normals.glb    &frames=60    &tsl=1 (three-webgpu*: TSL ground-softening prototype)
   Same GLB, same cameras, same canvas (1440x900 @1), one directional light + hemisphere ambient, NO shadows, neutral-ish tone mapping: an equal-input comparison of the
   renderers, not of the app (the app's shader patches are not ported; see docs/V9_RENDERER_COMPARISON.md). Each frame is fenced (GPU queue drained) so the time is real, not vsync. */
const q = new URLSearchParams(location.search), lib = q.get('lib') ?? 'three-webgl', glbName = q.get('glb') ?? 'plain.glb', FRAMES = Number(q.get('frames') ?? 60), TSL = q.get('tsl') === '1';
const canvas = document.getElementById('c'), log = document.getElementById('log'), say = t => { log.textContent = t; };
const W = 1440, H = 900; canvas.width = W; canvas.height = H; canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
const VIEWS = {
  hero:   { position: [-330, 210, 330], target: [0, 0, 0], fov: 38 },
  street: { position: [-20, 14, -215], target: [42, 5, -157], fov: 50 },
  bowl:   { position: [0, 14, -42], target: [0, 9, 60], fov: 58 },
};
const stats = a => { const s = [...a].sort((x, y) => x - y), p = f => +s[Math.min(s.length - 1, Math.floor(f * (s.length - 1) + 0.5))].toFixed(2); return { p50: p(0.5), p95: p(0.95), p99: p(0.99), mean: +(a.reduce((t, v) => t + v, 0) / a.length).toFixed(2) }; };
const result = { lib, glb: glbName, frames: FRAMES, tsl: TSL, canvas: [W, H], views: {} };
window.__lab = { done: false, result };
const t0 = performance.now();

async function runThree() {
  const webgpu = lib.startsWith('three-webgpu');
  const T = webgpu ? await import('three/webgpu') : await import('three');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
  const { KTX2Loader } = await import('three/addons/loaders/KTX2Loader.js');
  const renderer = webgpu ? new T.WebGPURenderer({ canvas, antialias: true, forceWebGL: lib === 'three-webgpu-webgl2' }) : new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.toneMapping = T.NeutralToneMapping; renderer.outputColorSpace = T.SRGBColorSpace;
  if (webgpu) await renderer.init();
  result.backend = webgpu ? (renderer.backend?.isWebGPUBackend ? 'WebGPU' : renderer.backend?.isWebGLBackend ? 'WebGL2 (via WebGPURenderer fallback)' : 'unknown') : 'WebGL2';
  result.initMs = +(performance.now() - t0).toFixed(0);
  const scene = new T.Scene(); scene.background = new T.Color(0xaec3d4); scene.fog = new T.Fog(0xaec3d4, 420, 1500);
  const sun = new T.DirectionalLight(0xfff1dc, 2.6); sun.position.set(-120, 141, -90); scene.add(sun, new T.HemisphereLight(0xbcd3ee, 0x6b6a52, 1.1));
  const camera = new T.PerspectiveCamera(40, W / H, 0.5, 4000);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  if (/etc1s|uastc/.test(glbName)) { const k = new KTX2Loader().setTranscoderPath('/'); k.detectSupport(renderer); loader.setKTX2Loader(k); }
  const tl = performance.now(); const gltf = await loader.loadAsync(`/${glbName}`); result.loadMs = +(performance.now() - tl).toFixed(0);
  scene.add(gltf.scene);
  if (TSL && webgpu) { const m = await import('./tsl-materials.js'); result.tslApplied = m.applyGroundSoftening(T, gltf.scene); }
  const tc = performance.now(); await (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera))); result.compileMs = +(performance.now() - tc).toFixed(0);
  const gl = !webgpu ? renderer.getContext() : renderer.backend?.gl; const px = new Uint8Array(4);
  const fence = async () => { if (renderer.backend?.device) await renderer.backend.device.queue.onSubmittedWorkDone(); else if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  const frame = async () => { webgpu ? await renderer.renderAsync(scene, camera) : renderer.render(scene, camera); };
  const holdForShot = async (name, draw) => { window.__lab.awaitingShot = name; while (window.__lab.shotTaken !== name) { await draw(); await new Promise(r => requestAnimationFrame(r)); } };
  for (const [name, v] of Object.entries(VIEWS)) {
    camera.fov = v.fov; camera.position.set(...v.position); camera.lookAt(...v.target); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    for (let i = 0; i < 6; i++) await frame(); await fence();
    const cpu = [], total = []; let draw = 0, tri = 0;
    for (let i = 0; i < FRAMES; i++) { if (i === FRAMES - 1) renderer.info.reset?.(); const a = performance.now(); await frame(); const b = performance.now(); if (i === FRAMES - 1) { draw = renderer.info.render.drawCalls ?? renderer.info.render.calls; tri = renderer.info.render.triangles; } await fence(); cpu.push(b - a); total.push(performance.now() - a); }
    result.views[name] = { total: stats(total), submit: stats(cpu), draw, tri };
    say(`${lib} ${name} ${JSON.stringify(result.views[name].total)}`); await holdForShot(name, frame);
  }
  result.geometries = renderer.info.memory.geometries; result.textures = renderer.info.memory.textures;
}

async function runBabylon() {
  const B = await import('@babylonjs/core'); await import('@babylonjs/loaders/glTF');
  const engine = new B.WebGPUEngine(canvas, { antialias: true }); await engine.initAsync(); engine.setSize(W, H); engine.setHardwareScalingLevel(1);
  result.backend = 'WebGPU (Babylon.js)'; result.initMs = +(performance.now() - t0).toFixed(0);
  const scene = new B.Scene(engine); scene.useRightHandedSystem = true; scene.clearColor = new B.Color4(0.682, 0.765, 0.831, 1);
  scene.fogMode = B.Scene.FOGMODE_LINEAR; scene.fogStart = 420; scene.fogEnd = 1500; scene.fogColor = new B.Color3(0.682, 0.765, 0.831);
  const hemi = new B.HemisphericLight('h', new B.Vector3(0, 1, 0), scene); hemi.intensity = 1.1; hemi.diffuse = new B.Color3(0.74, 0.83, 0.93); hemi.groundColor = new B.Color3(0.42, 0.42, 0.32);
  const sun = new B.DirectionalLight('s', new B.Vector3(120, -141, 90).normalize(), scene); sun.intensity = 2.6; sun.diffuse = new B.Color3(1, 0.95, 0.86);
  scene.imageProcessingConfiguration.toneMappingEnabled = true; scene.imageProcessingConfiguration.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL ?? 3;
  const cam = new B.FreeCamera('c', new B.Vector3(0, 0, 0), scene); cam.minZ = 0.5; cam.maxZ = 4000; cam.inputs.clear();
  const tl = performance.now(); await B.SceneLoader.ImportMeshAsync('', '/', glbName, scene); result.loadMs = +(performance.now() - tl).toFixed(0);
  const tc = performance.now(); await scene.whenReadyAsync(); result.compileMs = +(performance.now() - tc).toFixed(0);
  const inst = new B.SceneInstrumentation(scene); inst.captureFrameTime = false; inst.captureRenderTime = false; inst.captureActiveMeshesEvaluationTime = false;
  window.__bjs = { B, scene, engine, cam };
  const device = engine._device, frame = () => { engine.beginFrame(); scene.render(); engine.endFrame(); };   // WebGPU needs the explicit frame cycle outside runRenderLoop
  for (const [name, v] of Object.entries(VIEWS)) {
    cam.fov = v.fov * Math.PI / 180; cam.position.set(...v.position); cam.setTarget(new B.Vector3(...v.target)); // vertical fov like three
    for (let i = 0; i < 6; i++) frame(); await device.queue.onSubmittedWorkDone();
    const cpu = [], total = []; for (let i = 0; i < FRAMES; i++) { const a = performance.now(); frame(); const b = performance.now(); await device.queue.onSubmittedWorkDone(); cpu.push(b - a); total.push(performance.now() - a); }
    result.views[name] = { total: stats(total), submit: stats(cpu), draw: engine._drawCalls?.current ?? scene.getActiveMeshes().length, tri: Math.round(scene.getActiveIndices() / 3) };
    say(`${lib} ${name} ${JSON.stringify(result.views[name].total)}`);
    window.__lab.awaitingShot = name; while (window.__lab.shotTaken !== name) { frame(); await new Promise(r => requestAnimationFrame(r)); }
  }
  result.textures = scene.textures.length; result.geometries = scene.geometries.length;
}

try { await (lib === 'babylon-webgpu' ? runBabylon() : runThree()); } catch (e) { result.error = String(e?.stack ?? e); console.error(e); }
result.totalMs = +(performance.now() - t0).toFixed(0); window.__lab.done = true; say(result.error ? `ERROR ${result.error.slice(0, 300)}` : `done ${lib}`);
