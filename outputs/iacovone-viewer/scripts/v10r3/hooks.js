/* R3 / PERF: in-page instrumentation for stall attribution. Injected with Page.addScriptToEvaluateOnNewDocument (runs before the app, so the boot is covered).
   Nothing here changes what the app draws; it only wraps calls to time them. The wrappers add well under 1 ms per frame (a few hundred performance.now() pairs).
   Output: window.__st (read back as JSON by stall-trace.mjs).

   What is recorded
   - frames[]  one record per vsync batch of requestAnimationFrame callbacks: start, total JS ms, GL call buckets (compile/link/progQuery/tex/buf/draw/read/...),
               renderer.render ms, shadow-map ms and count, programs/geometries/textures (counts and deltas), draw calls, triangles, pixel ratio, sun.castShadow,
               seat LOD detail, heap (usedJSHeapSize), app phase
   - slow[]    every GL call >= 1.5 ms, anywhere (also outside rAF), with a time stamp
   - lt[] / loaf[]  PerformanceObserver 'longtask' and 'long-animation-frame' (script attribution) entries
   - progEvents[]   each new three.js program: when, name, cacheKey, which frame
   - events[]  setPixelRatio / setSize / compile / marks coming from scripts
   GC is not observable from the page: the analysis uses heap drops between frames and (optionally) a CDP trace. */
(() => {
  if (window.__st) return;
  const now = () => performance.now();
  const S = window.__st = { t0: now(), epoch: performance.timeOrigin, frames: [], slow: [], lt: [], loaf: [], progEvents: [], events: [], phase: 'boot', cur: null, seenProg: new Set(), hooked: false, glKinds: {}, overhead: 0 };
  const R = x => Math.round(x * 100) / 100;

  /* ───────── GL wrappers ───────── */
  const KIND = {
    compileShader: 'compile', linkProgram: 'link', attachShader: 'create', createProgram: 'create', createShader: 'create', shaderSource: 'create',
    getProgramParameter: 'progQuery', getShaderParameter: 'progQuery', getProgramInfoLog: 'progQuery', getShaderInfoLog: 'progQuery', getUniformLocation: 'progQuery', getActiveUniform: 'progQuery', getActiveAttrib: 'progQuery', getAttribLocation: 'progQuery', getUniformBlockIndex: 'progQuery', getActiveUniformBlockParameter: 'progQuery', getActiveUniforms: 'progQuery',
    useProgram: 'useProgram',
    texImage2D: 'tex', texImage3D: 'tex', texSubImage2D: 'tex', texSubImage3D: 'tex', texStorage2D: 'tex', texStorage3D: 'tex', compressedTexImage2D: 'tex', compressedTexSubImage2D: 'tex', copyTexSubImage2D: 'tex', generateMipmap: 'mip',
    bufferData: 'buf', bufferSubData: 'buf',
    readPixels: 'read', finish: 'finish', fenceSync: 'sync', clientWaitSync: 'sync', getSyncParameter: 'sync',
    drawElements: 'draw', drawArrays: 'draw', drawElementsInstanced: 'draw', drawArraysInstanced: 'draw', drawRangeElements: 'draw',
    blitFramebuffer: 'blit', renderbufferStorage: 'rb', renderbufferStorageMultisample: 'rb', clear: 'clear', createTexture: 'create', createBuffer: 'create', createFramebuffer: 'create', createVertexArray: 'create',
  };
  const progIds = new WeakMap(), shSrc = new WeakMap(), shProg = new WeakMap(), progShaders = new WeakMap(), linkRec = new Map(), linkById = new Map(); let progSeq = 0, curProg = null; const drawn = new Set();
  S.links = []; S.progId = glProgram => progIds.get(glProgram) ?? null;
  const bucket = () => S.cur ?? (S.cur = { gl: {} });
  const sizeOf = (kind, name, a) => {
    if (kind === 'buf') { const d = name === 'bufferData' ? a[1] : a[2]; return typeof d === 'number' ? d : (d?.byteLength ?? 0); }
    if (kind === 'tex') { if (name === 'texStorage2D') return (a[3] | 0) * (a[4] | 0) * 4; const src = a[a.length - 1]; if (src?.width) return src.width * src.height * 4; if (src?.byteLength) return src.byteLength; return (a[3] | 0) * (a[4] | 0) * 4; }
    return 0;
  };
  for (const Ctx of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    if (!Ctx) continue;
    for (const [name, kind] of Object.entries(KIND)) {
      const orig = Ctx.prototype[name]; if (typeof orig !== 'function') continue;
      Ctx.prototype[name] = function (...a) {
        const t = now(); let r;
        if (name === 'useProgram') { curProg = a[0]; if (a[0] && !progIds.has(a[0])) progIds.set(a[0], ++progSeq); }
        else if (name === 'linkProgram' && a[0] && !progIds.has(a[0])) progIds.set(a[0], ++progSeq);
        else if (name === 'shaderSource') shSrc.set(a[0], a[1]);
        else if (name === 'attachShader') { const l = progShaders.get(a[0]) ?? []; l.push(a[1]); progShaders.set(a[0], l); shProg.set(a[1], a[0]); }
        r = orig.apply(this, a);
        const d = now() - t;
        if (name === 'linkProgram') { const sh = progShaders.get(a[0]) ?? []; const rec = { t: R(t), id: progIds.get(a[0]), callMs: R(d), waitMs: 0, frame: S.frames.length, phase: S.phase, inRaf: S.inRaf === true, vs: shSrc.get(sh[0]), fs: shSrc.get(sh[1]) }; linkRec.set(a[0], rec); linkById.set(rec.id, rec); S.links.push(rec); }
        else if (name === 'getProgramParameter' || name === 'getProgramInfoLog' || name === 'getUniformLocation' || name === 'getActiveUniform' || name === 'getActiveAttrib') { const rec = linkRec.get(a[0]); if (rec) rec.waitMs = R(rec.waitMs + d); }
        else if (name === 'getShaderParameter' || name === 'getShaderInfoLog') { const pr = shProg.get(a[0]); const rec = pr && linkRec.get(pr); if (rec) rec.waitMs = R(rec.waitMs + d); }
        const b = (S.cur ?? (S.cur = { gl: {} })), k = b.gl[kind] ?? (b.gl[kind] = { n: 0, ms: 0, max: 0, bytes: 0 });
        k.n++; k.ms += d; if (d > k.max) k.max = d;
        if (kind === 'buf' || kind === 'tex') k.bytes += sizeOf(kind, name, a);
        if (kind === 'draw' && curProg && !drawn.has(curProg)) { drawn.add(curProg); (b.firstDraw ?? (b.firstDraw = [])).push({ prog: progIds.get(curProg), ms: R(d) }); }
        if (d >= 1.5) S.slow.push({ t: R(t), kind, name, ms: R(d), prog: kind === 'draw' ? (progIds.get(curProg) ?? null) : (kind === 'link' || kind === 'progQuery') ? (progIds.get(a[0]) ?? progIds.get(shProg.get(a[0])) ?? null) : null, phase: S.phase, inRaf: S.inRaf === true });
        return r;
      };
    }
  }

  /* ───────── rAF batching ───────── */
  const raf = window.requestAnimationFrame.bind(window);
  let batch = null, lastBatchStart = null;
  const finalize = () => { if (!batch) return; const f = batch; batch = null; const b = S.cur; S.cur = null; f.gl = b?.gl ?? {}; if (b?.firstDraw) f.firstDraw = b.firstDraw; S.frames.push(f); };
  S.flush = finalize;
  window.requestAnimationFrame = cb => raf(ts => {
    const t0 = now();
    if (!batch || batch.ts !== ts) { finalize(); batch = { ts: R(ts), t: R(t0), js: 0, phase: S.phase, n: 0 }; S.cur = { gl: {} }; hook(); }
    S.inRaf = true; batch.n++;
    try { cb(ts); } finally {
      S.inRaf = false; const dt = now() - t0; batch.js += dt; batch.end = R(now());
      const t1 = now(); sample(batch); S.overhead += now() - t1;
    }
  });

  /* ───────── renderer hooks (installed as soon as the scene API exists) ───────── */
  let R_ = null, sun = null, lastProg = 0, lastGeo = 0, lastTex = 0, shadowN = 0, shadowMs = 0, renderMs = 0, renderN = 0, lastRenderAt = 0;
  function hook() {
    if (S.hooked) return; const a = window.__iacovone; if (!a?.renderer || !a.scene) return; S.hooked = true; R_ = a.renderer;
    const r = R_; const render = r.render.bind(r);
    r.render = (...x) => { const t = now(); render(...x); const d = now() - t; renderMs += d; renderN++; lastRenderAt = t; };
    const sm = r.shadowMap, so = sm.render.bind(sm);
    sm.render = (...x) => { const will = sm.enabled && (sm.autoUpdate || sm.needsUpdate); const t = now(); const out = so(...x); if (will) { shadowN++; shadowMs += now() - t; } return out; };
    for (const m of ['setPixelRatio', 'setSize', 'compile', 'compileAsync']) { const f = r[m]?.bind(r); if (!f) continue; r[m] = (...x) => { const t = now(); const out = f(...x); S.events.push({ t: R(t), ms: R(now() - t), ev: m, arg: m === 'setPixelRatio' ? x[0] : m === 'setSize' ? [x[0], x[1]] : undefined, phase: S.phase }); return out; }; }
    const tag = p => { const id = progIds.get(p.program), rec = id && linkById.get(id); if (rec) rec.three = { name: p.name, key: p.cacheKey, id: p.id }; };
    const arr = r.info.programs; if (arr) { const push = arr.push.bind(arr); arr.push = (...ps) => { for (const p of ps) tag(p); return push(...ps); }; for (const p of arr) tag(p); }
    a.scene.traverse(o => { if (!sun && o.isDirectionalLight && o.castShadow && o.shadow?.mapSize?.x >= 1024 && o.intensity > 0.5) sun = o; });
    S.events.push({ t: R(now()), ev: 'hooked', phase: S.phase });
  }
  let lastSeatSig = '', lastPx = 0, lastCs = null;
  function sample(f) {
    if (!R_) return; const i = R_.info, a = window.__iacovone;
    const np = i.programs?.length ?? 0, ng = i.memory.geometries, nt = i.memory.textures;
    f.prog = np; f.dProg = np - lastProg; f.geo = ng; f.dGeo = ng - lastGeo; f.tex = nt; f.dTex = nt - lastTex;
    if (np !== lastProg) { for (const p of i.programs) if (!S.seenProg.has(p.id)) { S.seenProg.add(p.id); S.progEvents.push({ t: f.t, frame: S.frames.length, phase: S.phase, id: p.id, name: p.name, key: p.cacheKey }); } }
    lastProg = np; lastGeo = ng; lastTex = nt;
    f.calls = i.render.calls; f.tris = i.render.triangles; f.render = R(renderMs); f.renderN = renderN; renderMs = 0; renderN = 0; f.shadowN = shadowN; f.shadowMs = R(shadowMs); shadowN = 0; shadowMs = 0;
    const px = R_.getPixelRatio(); const cs = sun ? sun.castShadow : null; if (px !== lastPx || cs !== lastCs) { f.px = px; f.cs = cs; lastPx = px; lastCs = cs; try { f.profile = a.diagnostics?.().profile; } catch { /* ignore */ } }
    try { const seats = a.seats?.(); const sig = seats ? `${seats.detail}|${JSON.stringify(seats.levelCounts ?? null)}` : ''; if (sig !== lastSeatSig) { f.lod = sig; lastSeatSig = sig; } } catch { /* ignore */ }
    const m = performance.memory; if (m) f.heap = m.usedJSHeapSize;
    try { const st = a.state?.(); if (st) { f.tod = +st.tod?.toFixed?.(3); f.stp = `${st.step}/${st.view ?? ''}/${st.sectorFocus ?? ''}`; f.travelling = st.travelling === true; f.intro = st.intro === true; } } catch { /* ignore */ }
  }

  /* ───────── observers ───────── */
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) S.lt.push({ t: R(e.startTime), ms: R(e.duration), attr: (e.attribution || []).map(x => x.containerType || x.name).slice(0, 2) }); }).observe({ type: 'longtask', buffered: true }); } catch { /* unsupported */ }
  try {
    new PerformanceObserver(l => { for (const e of l.getEntries()) S.loaf.push({ t: R(e.startTime), ms: R(e.duration), renderStart: R(e.renderStart), styleLayout: R(e.styleAndLayoutStart), blocking: R(e.blockingDuration || 0), firstUI: R(e.firstUIEventTimestamp || 0),
      scripts: (e.scripts || []).map(s => ({ ms: R(s.duration), inv: s.invoker, type: s.invokerType, fn: s.sourceFunctionName, url: (s.sourceURL || '').split('/').slice(-2).join('/'), pos: s.sourceCharPosition, forced: R(s.forcedStyleAndLayoutDuration || 0), pause: R(s.pauseDuration || 0), exec: R(s.executionStart ? s.startTime - s.executionStart : 0) })) }); }).observe({ type: 'long-animation-frame', buffered: true });
  } catch { /* unsupported */ }
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.duration > 20) S.events.push({ t: R(e.startTime), ms: R(e.duration), ev: 'resource', name: e.name.split('/').slice(-2).join('/'), kb: Math.round((e.transferSize || e.encodedBodySize || 0) / 1024) }); }).observe({ type: 'resource', buffered: true }); } catch { /* unsupported */ }

  /* turn the kept shader sources into a name + define list (done at read time, never in the frame loop) */
  S.finish = () => { for (const l of S.links) { if (l.vs === undefined && l.fs === undefined) continue; const src = `${l.vs ?? ''}\n${l.fs ?? ''}`; const nm = /#define SHADER_NAME (\S+)/.exec(src); l.name = nm ? nm[1] : '?';
      const defs = new Set(); for (const m of src.matchAll(/^#define ([A-Z0-9_]+)(?: ([^\n/]*))?$/gm)) { if (m[1] === 'SHADER_NAME') continue; const v = (m[2] ?? '').trim(); defs.add(v && v.length <= 12 ? `${m[1]}=${v}` : m[1]); }
      l.defs = [...defs].sort().join(' '); l.vsLen = l.vs?.length ?? 0; l.fsLen = l.fs?.length ?? 0; delete l.vs; delete l.fs; } };
  S.mark = (label, extra) => { finalize(); S.phase = label; S.events.push({ t: R(now()), ev: 'mark', label, ...extra }); };
  S.reset = () => { finalize(); S.frames.length = 0; S.slow.length = 0; S.events.length = 0; S.progEvents.length = 0; S.loaf.length = 0; S.lt.length = 0; };
})();
