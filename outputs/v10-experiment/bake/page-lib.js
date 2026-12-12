/* R2 BAKING: in-page test rig, evaluated by the node scripts (NOT part of the viewer; src/ is untouched).  window.__bk.setVariant(name) switches the sample's material/mesh set,
   measure() reads renderer.info and times the frames.  Everything is built from the GLB that the viewer loaded (?glb=r2-bake) plus a few external files in public/v10/r2-bake-*. */
(() => {
  const A = window.__iacovone, THREE = A.THREE, scene = A.scene, renderer = A.renderer, camera = A.camera, gl = renderer.getContext();
  const lp = scene.getObjectByName('V10BK_atlas'), orig = lp.material;
  const T = { color: orig.map, normal: orig.normalMap, orm: orig.aoMap, lm0: orig.emissiveMap };
  const bk = { lp, T, variant: 'nao', cache: {}, extra: {} };
  lp.castShadow = lp.receiveShadow = true;
  const sync = () => { const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  const render = () => { renderer.render(scene, camera); };
  const mat = (name, f) => { const m = orig.clone(); m.emissiveMap = null; m.emissive.set(0x000000); m.aoMap = null; m.normalMap = null; f(m); m.name = name; m.needsUpdate = true; return m; };
  const V = {
    c0: () => mat('c0', m => { }),                                                          // LP + albedo + roughness/metal maps only (what a plain tiled-PBR LP has)
    n: () => mat('n', m => { m.normalMap = T.normal; }),
    nao: () => mat('nao', m => { m.normalMap = T.normal; m.aoMap = T.orm; m.aoMapIntensity = 1; }),
    ao_only: () => mat('ao_only', m => { m.aoMap = T.orm; }),
    lmsky_ao: () => mat('lmsky_ao', m => { m.normalMap = T.normal; m.aoMap = bk.extra.lmSky; bk.extra.lmSky.channel = 1; m.aoMapIntensity = 1; }),   // sky-visibility lightmap used as AO on UV1 (compatible: it only attenuates ambient)
    lm_dbl: () => mat('lm_dbl', m => { m.normalMap = T.normal; m.aoMap = T.orm; m.lightMap = bk.extra.lmSun; bk.extra.lmSun.channel = 1; m.lightMapIntensity = 2 * Math.PI; }),   // daylight lightmap ON TOP of dynamic sun/hemi/IBL: double counted
    lm_only: () => mat('lm_only', m => { m.normalMap = T.normal; m.aoMap = T.orm; m.lightMap = bk.extra.lmSun; bk.extra.lmSun.channel = 1; m.lightMapIntensity = 2 * Math.PI; }),   // same material; the caller switches the dynamic lights off
    probe: () => mat('probe', m => { m.normalMap = T.normal; m.aoMap = T.orm; m.envMap = bk.extra.probeEnv; m.envMapIntensity = scene.environmentIntensity; }),
  };
  bk.setMaterial = name => { bk.cache[name] ??= V[name](); lp.material = bk.cache[name]; bk.variant = name; };

  // ---- external textures (lightmaps), same files the GLB carries at 256 px
  bk.loadExtras = async () => {
    const L = new THREE.TextureLoader(); const ld = u => new Promise((res, rej) => L.load(u, res, undefined, rej));
    for (const [k, f] of [['lmSky', 'r2-bake-lm-sky.png'], ['lmSun', 'r2-bake-lm-sun.png']]) { const t = await ld('/v10/' + f); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.channel = 1; t.anisotropy = 4; bk.extra[k] = t; }
    return Object.keys(bk.extra);
  };

  // ---- geometry alternative (coarse HP, 12/8/6 mm) loaded from the raw Blender export
  bk.loadGeo = async () => {
    const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
    const g = await new GLTFLoader().loadAsync('/v10/r2-bake-geo.glb'); g.scene.name = 'V10BK_geo'; g.scene.visible = false;
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material.metalness = 0.6; o.material.roughness = 0.45; o.material.vertexColors = true; } }); scene.add(g.scene);
    let tris = 0, verts = 0; g.scene.traverse(o => { if (o.isMesh) { tris += o.geometry.index.count / 3; verts += o.geometry.attributes.position.count; } }); bk.geo = g.scene; return { tris, verts };
  };

  // ---- separate-texture version of the same sample: 3 meshes, 3 materials, crops of the atlas (same pixels)
  bk.buildSeparate = () => {
    const rg = { P1: [0, 256, 512, 1024], P2: [512, 512, 1024, 1024], P3: [512, 0, 1024, 512] }, N = 1024, group = new THREE.Group(); group.name = 'V10BK_sep'; group.visible = false;
    const crop = (img, r, srgb) => { const c = document.createElement('canvas'); c.width = r[2] - r[0]; c.height = r[3] - r[1]; const g = c.getContext('2d'); g.drawImage(img, r[0], N - r[3], c.width, c.height, 0, 0, c.width, c.height);
      const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.anisotropy = orig.map.anisotropy; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
    const geo = lp.geometry, pos = geo.attributes.position, uv = geo.attributes.uv, idx = geo.index, zc = i => -(pos.getZ(i) * 0 + pos.getZ(i));
    const pieceOf = tri => { const z = (pos.getZ(idx.getX(tri * 3)) + pos.getZ(idx.getX(tri * 3 + 1)) + pos.getZ(idx.getX(tri * 3 + 2))) / 3; return z > 2.5 ? 'P2' : z < -2.0 ? 'P3' : 'P1'; };
    const lists = { P1: [], P2: [], P3: [] }; for (let t = 0; t < idx.count / 3; t++) lists[pieceOf(t)].push(t);
    const info = {};
    for (const [k, tris] of Object.entries(lists)) {
      const g = new THREE.BufferGeometry(); const n = tris.length * 3, P = new Float32Array(n * 3), U = new Float32Array(n * 2), Nn = new Float32Array(n * 3), Tn = new Float32Array(n * 4), norm = geo.attributes.normal, tan = geo.attributes.tangent, r = rg[k];
      tris.forEach((t, a) => { for (let c = 0; c < 3; c++) { const i = idx.getX(t * 3 + c), o = a * 3 + c; P.set([pos.getX(i), pos.getY(i), pos.getZ(i)], o * 3); Nn.set([norm.getX(i), norm.getY(i), norm.getZ(i)], o * 3); Tn.set([tan.getX(i), tan.getY(i), tan.getZ(i), tan.getW(i)], o * 4);
        U.set([(uv.getX(i) * N - r[0]) / (r[2] - r[0]), (uv.getY(i) * N - (N - r[3])) / (r[3] - r[1])], o * 2); } });
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('tangent', new THREE.BufferAttribute(Tn, 4)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      const m = orig.clone(); m.emissiveMap = null; m.emissive.set(0); m.map = crop(T.color.image, r, true); m.normalMap = crop(T.normal.image, r, false); const orm = crop(T.orm.image, r, false); m.aoMap = m.roughnessMap = m.metalnessMap = orm; m.aoMapIntensity = 1; m.needsUpdate = true;
      const mesh = new THREE.Mesh(g, m); mesh.name = 'V10BK_sep_' + k; mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); info[k] = { tris: tris.length, px: [r[2] - r[0], r[3] - r[1]] };
    }
    scene.add(group); bk.sep = group; return info;
  };

  // ---- runtime reflection probe (CubeCamera + PMREM)
  bk.buildProbe = (size = 256, at = [-1.0, 1.8, 0.0]) => {
    const wasVis = lp.visible, geoVis = bk.geo?.visible, sepVis = bk.sep?.visible; lp.visible = false; if (bk.geo) bk.geo.visible = false; if (bk.sep) bk.sep.visible = false;
    const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false }); const cc = new THREE.CubeCamera(0.1, 2000, rt); cc.position.set(...at); scene.add(cc);
    const t0 = performance.now(); cc.update(renderer, scene); sync(); const tCube = performance.now() - t0;
    const pm = new THREE.PMREMGenerator(renderer); const t1 = performance.now(); const out = pm.fromCubemap(rt.texture); sync(); const tPm = performance.now() - t1;
    bk.extra.probeEnv = out.texture; bk.extra.probeRT = out; scene.remove(cc); rt.dispose(); pm.dispose(); lp.visible = wasVis; if (bk.geo) bk.geo.visible = geoVis; if (bk.sep) bk.sep.visible = sepVis;
    const im = out.texture.image ?? {}; const w = out.width ?? out.texture.image?.width, h = out.height ?? out.texture.image?.height;
    return { size, cube_ms: +tCube.toFixed(1), pmrem_ms: +tPm.toFixed(1), pmrem_px: [w, h], pmrem_bytes_halffloat_rgba: w * h * 8, cube_bytes_halffloat_rgba: size * size * 6 * 8 };
  };

  // ---- what is shown
  bk.show = mode => { lp.visible = mode === 'lp'; if (bk.geo) bk.geo.visible = mode === 'geo'; if (bk.sep) bk.sep.visible = mode === 'sep'; };
  bk.lights = () => { const L = []; scene.traverse(o => { if (o.isLight) L.push(o); }); return L; };
  bk.dyn = on => { bk.saved ??= bk.lights().map(l => [l, l.intensity]); for (const [l, i] of bk.saved) l.intensity = on ? i : 0; bk._env ??= scene.environmentIntensity; scene.environmentIntensity = on ? bk._env : 0; };   // note: applyTod() rewrites these: call dyn(false) AFTER setTod

  // ---- measure: renderer.info + frame times (A: whole scene; B: only the sample drawn)
  const frames = (n) => { const ts = []; for (let b = 0; b < 12; b++) { const t0 = performance.now(); for (let i = 0; i < n; i++) render(); sync(); ts.push((performance.now() - t0) / n); } ts.sort((a, b) => a - b); return { median: +ts[6].toFixed(3), min: +ts[0].toFixed(3), max: +ts[11].toFixed(3) }; };
  bk.measure = (n = 20) => {
    renderer.info.reset(); render(); sync(); const inf = renderer.info, one = { calls: inf.render.calls, triangles: inf.render.triangles, programs: inf.programs.length, textures: inf.memory.textures, geometries: inf.memory.geometries };
    const t = frames(n); return { ...one, frame_ms: t };
  };
  bk.measureIsolated = (n = 20) => {          // hide every other mesh: the cost of the sample itself (fill rate depends on the camera)
    const keep = new Set(); [bk.lp, bk.geo, bk.sep].forEach(r => r?.traverse(o => keep.add(o)));
    const hid = []; scene.traverse(o => { if (o.isMesh && o.visible && !keep.has(o)) { o.visible = false; hid.push(o); } });
    renderer.info.reset(); render(); sync(); const inf = renderer.info, one = { calls: inf.render.calls, triangles: inf.render.triangles }; const t = frames(n); hid.forEach(o => { o.visible = true; });
    return { ...one, frame_ms: t };
  };
  // screen rectangle of the sample bounding box (for crops)
  bk.rect = (box) => { const b = new THREE.Box3(new THREE.Vector3(...box[0]), new THREE.Vector3(...box[1])), pts = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) pts.push(new THREE.Vector3(x, y, z).project(camera));
    const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight; const xs = pts.map(p => (p.x * 0.5 + 0.5) * w), ys = pts.map(p => (1 - (p.y * 0.5 + 0.5)) * h); return [Math.max(0, Math.min(...xs)), Math.max(0, Math.min(...ys)), Math.min(w, Math.max(...xs)), Math.min(h, Math.max(...ys))].map(Math.round); };
  window.__bk = bk; return 'ok';
})();
