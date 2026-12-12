// Shared in-page toolkit for the R2 night scripts (luminance probe, ablation snapshot/restore, render hooks).
export const TOOLKIT = String.raw`(() => {
  const A = () => window.__iacovone, R = () => A().renderer;
  const T = window.__nd = { log: [], shadowRenders: 0, pmremCalls: 0, hooked: false };
  const sunOf = () => { let s = null; A().scene.traverse(o => { if (o.isDirectionalLight && o.castShadow !== undefined && o.shadow && o.intensity > 0.01 && !s) s = o; }); return s; };
  const dirLights = () => { const l = []; A().scene.traverse(o => { if (o.isDirectionalLight) l.push(o); }); return l; };
  const domeOf = () => A().scene.getObjectByName('SKY_dome');
  T.hook = () => {
    if (T.hooked) return; T.hooked = true; const r = R(), a = A();
    const orig = r.render.bind(r); T.inApp = true;
    r.render = (...x) => { const t = performance.now(); orig(...x); const ms = performance.now() - t;
      if (T.rec) T.log.push({ t, ms, tod: a.state().tod, programs: r.info.programs.length, shadowRenders: T.shadowRenders, envUuid: a.scene.environment?.uuid?.slice(0, 6) ?? null, envI: a.scene.environmentIntensity, domeUuid: domeOf()?.material?.uuid?.slice(0, 6) ?? null, castShadow: dirLights().map(l => l.castShadow ? 1 : 0).join(''), calls: r.info.render.calls, geos: r.info.memory.geometries, px: r.getPixelRatio() }); };
    const sm = r.shadowMap, so = sm.render.bind(sm);
    sm.render = (...x) => { const will = sm.enabled && (sm.autoUpdate || sm.needsUpdate); if (will) T.shadowRenders++; return so(...x); };
    const P = a.THREE.PMREMGenerator.prototype; for (const k of ['fromScene', 'fromEquirectangular', 'fromCubemap']) { const f = P[k]; P[k] = function (...x) { T.pmremCalls++; return f.apply(this, x); }; }
  };
  T.programs = () => R().info.programs.map(p => (p.name || '?') + '#' + p.id + ':' + (p.cacheKey || '').length);
  T.programNames = () => R().info.programs.map(p => p.name || '?');
  T.counts = () => { const i = R().info; return { programs: i.programs.length, geometries: i.memory.geometries, textures: i.memory.textures }; };
  /* luminance probe (the canvas only: UI excluded) */
  let buf = null, prevL = null;
  T.frame = (opts = {}) => { const r = R(), a = A(), gl = r.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; if (!buf || buf.length !== w * h * 4) { buf = new Uint8Array(w * h * 4); prevL = null; }
    const t0 = performance.now(); r.render(a.scene, a.camera); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); const ms = performance.now() - t0;
    const bands = new Float64Array(8), bn = new Float64Array(8), rowSum = new Float64Array(h), cur = new Uint8Array((w >> 1) * (h >> 1)); let sum = 0, n = 0, diff = 0, dn = 0;
    const c0 = Math.floor(w * 0.2), c1 = Math.floor(w * 0.8);
    for (let y = 0; y < h; y++) { const top = h - 1 - y, b = Math.min(7, (top * 8 / h) | 0); let rs = 0, rn = 0;
      for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 4, L = 0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2]; if (y % 2 === 0) { const k = (y >> 1) * (w >> 1) + (x >> 1); cur[k] = L; if (prevL) { diff += Math.abs(L - prevL[k]); dn++; } } bands[b] += L; bn[b]++; sum += L; n++; if (x >= c0 && x < c1) { rs += L; rn++; } }
      rowSum[top] = rs / Math.max(1, rn); }
    let gmax = 0, gi = 0; for (let y = 1; y < h; y++) { const g = Math.abs(rowSum[y] - rowSum[y - 1]); if (g > gmax) { gmax = g; gi = y; } }
    const out = { lum: sum / n, bands: Array.from(bands, (v, i) => v / bn[i]), meanAbsDiff: dn ? diff / dn : null, maxRowGrad: gmax, maxRowGradAtFrac: gi / h, ms };
    prevL = cur; return out; };
  T.resetDiff = () => { prevL = null; };
  /* state groups for ablation */
  T.snapshot = () => { const a = A(), sc = a.scene, s = { env: { map: sc.environment, i: sc.environmentIntensity }, fog: { c: sc.fog.color.clone(), d: sc.fog.density }, exposure: R().toneMappingExposure, lights: [], mats: new Map(), dome: null };
    sc.traverse(o => { if (o.isLight) s.lights.push([o, o.intensity, o.color.clone(), o.groundColor?.clone() ?? null, o.castShadow]);
      if (o.material) for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (!s.mats.has(m)) s.mats.set(m, { color: m.color?.clone(), emissive: m.emissive?.clone(), ei: m.emissiveIntensity, metal: m.metalness, rough: m.roughness, op: m.opacity }); });
    const d = domeOf(); s.dome = { mat: d.material, u: d.material.uniforms ? Object.fromEntries(Object.entries(d.material.uniforms).map(([k, v]) => [k, v.value?.clone ? v.value.clone() : v.value])) : null };
    return s; };
  T.restore = (s, group) => { const a = A(), sc = a.scene;
    if (group === 'env') { sc.environment = s.env.map; sc.environmentIntensity = s.env.i; }
    if (group === 'fog') { sc.fog.color.copy(s.fog.c); sc.fog.density = s.fog.d; }
    if (group === 'exposure') R().toneMappingExposure = s.exposure;
    if (group === 'lights') for (const [o, i, c, g, cs] of s.lights) { o.intensity = i; o.color.copy(c); if (g) o.groundColor.copy(g); o.castShadow = cs; }
    if (group === 'materials') for (const [m, v] of s.mats) { if (v.color) m.color.copy(v.color); if (v.emissive) m.emissive.copy(v.emissive); if (v.ei !== undefined) m.emissiveIntensity = v.ei; if (v.metal !== undefined) m.metalness = v.metal; if (v.rough !== undefined) m.roughness = v.rough; }
    if (group === 'dome') { const d = domeOf(); d.material = s.dome.mat; if (s.dome.u) for (const [k, v] of Object.entries(s.dome.u)) { const u = d.material.uniforms[k]; if (u) { if (v?.copy && u.value?.copy) u.value.copy(v); else u.value = v; } } } };
  T.view = js => { eval(js); };
  return true; })()`;

export const VIEWS = {
  hero: 'window.__iacovone.seek("explore"); window.__iacovone.snap?.();',
  sector: 'window.__iacovone.seek("sector",{sector:"west"}); window.__iacovone.snap?.();',
  seat: 'window.__iacovone.seek("seats",{sector:"west",view:"preview"}); window.__iacovone.snap?.();',
  horizon: `(() => { const a = window.__iacovone; a.director.cancel(); a.controls.minDistance = 0; a.controls.minPolarAngle = 0; a.controls.maxPolarAngle = Math.PI; a.camera.near = 0.5; a.camera.far = 2400; a.camera.position.set(-330, 14, -300); a.controls.target.set(-900, 22, -820); a.camera.fov = 40; a.camera.updateProjectionMatrix(); a.controls.update(); a.camera.lookAt(a.controls.target); a.snap?.(); })();`,
};

