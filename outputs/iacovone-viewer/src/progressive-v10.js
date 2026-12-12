/* V10 R3 ASSET — progressive (mobile-first) loading of the stadium model.

   The model ships as a priority-ordered set of GLBs described by a manifest (scripts/v10r3-asset/split-glb.mjs, schema `iacovone-assets/1`):
     core     stadium + forecourt + road mesh   -> the ONLY file the UI / seat selection / first 3D frame wait for
     ground   terrain, walks, kerbs, markings   -> fetched at low priority after the core, adopted when the scene is idle, fades in
     context  buildings, pilot, backdrop, Campo B (same)
   Rules (owner brief "Mobile-first loading"): the experience is available as soon as the core is ready; secondary parts are never adopted during a camera flight, an intro,
   or while the user is orbiting; a failing secondary part is recorded (window.__iacovone.assets.failed, ?debug=1) and the stadium stays fully usable; parts are cancellable.
   This file is pure loading logic: it knows nothing about the scene. The scene passes callbacks (onPart ...). Nothing here changes seat ids or the layout. */

export const MANIFEST_SCHEMA = 'iacovone-assets/1';

/** the live state, exposed as window.__iacovone.assets (plain data, JSON-serialisable except `cancel`) */
export function createAssetState(mode = 'single') {
  return { mode, manifest: null, core: { url: null, bytes: null, loaded: false, downloadedAt: null, readyAt: null }, secondary: [], failed: [], timings: {}, complete: false, cancelled: false };
}

/** manifest next to the model: dev / LAN `<base>v10/<glb>-manifest.json`; production: VITE_RELEASE_MANIFEST (path relative to the base, set by the build). null = no progressive loading */
export function manifestUrlFor(CFG, base, env = {}) {
  if (CFG.prog === 'off' || CFG.recoveryLevel > 0) return null;
  const release = env.VITE_RELEASE_MANIFEST;
  if (release && (CFG.production || (env.VITE_RELEASE_MODEL_FILE && CFG.modelUrl(base).includes(env.VITE_RELEASE_MODEL_FILE)))) return `${base}${release}`;
  if (CFG.production) return null;
  return CFG.glb && /^[\w-]+$/.test(CFG.glb) ? `${base}v10/${CFG.glb}-manifest.json` : null;
}

/** manifest or null (missing file, SPA fallback html, wrong schema): the caller then loads the single GLB as before */
export async function fetchManifest(url, { signal, fetchImpl = globalThis.fetch } = {}) {
  if (!url) return null;
  try {
    const response = await fetchImpl(url, { signal, cache: 'no-cache' });          // tiny file, always revalidated: it points to the (versioned) parts
    if (!response.ok) return null;
    const manifest = JSON.parse(await response.text());
    if (manifest?.schema !== MANIFEST_SCHEMA || !Array.isArray(manifest.parts) || manifest.parts[0]?.name !== 'core') return null;
    return manifest;
  } catch { return null; }
}

const idle = (callback, timeout = 1500) => (globalThis.requestIdleCallback ? globalThis.requestIdleCallback(callback, { timeout }) : setTimeout(() => callback({ timeRemaining: () => 8, didTimeout: true }), 120));
const now = () => Math.round(performance.now());

/** Rebinds the 4x4 stubs (`@shared/<name>`) of a secondary part to the already decoded core textures of the same name. Returns the number of rebound slots. */
export function rebindSharedTextures(root, coreTextures) {
  let count = 0; const dispose = new Set();
  root.traverse(object => {
    if (!object.isMesh) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) {
        const texture = material?.[key]; if (!texture?.name?.startsWith('@shared/')) continue;
        const real = coreTextures.get(texture.name.slice(8)); if (!real) continue;
        material[key] = real; dispose.add(texture); count++; material.needsUpdate = true;
      }
    }
  });
  dispose.forEach(texture => texture.dispose());
  return count;
}
/** name -> texture of every material slot of the core (the textures later parts may share) */
export function collectTextures(root, into = new Map()) {
  root.traverse(object => {
    if (!object.isMesh) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) { const t = material?.[key]; if (t?.name && !into.has(t.name)) into.set(t.name, t); }
  });
  return into;
}

/**
 * @param o.manifest   result of fetchManifest
 * @param o.baseUrl    absolute or relative URL the manifest `url` values are relative to (the manifest directory)
 * @param o.makeLoader () => GLTFLoader with the meshopt decoder set
 * @param o.state      createAssetState()
 * @param o.diag       { asset(), mark(), error() } (diagnostics.js), optional
 * @param o.onCore     async (gltf) => void   the scene adopts the core; the loader never waits for it to start fetching the secondary parts
 * @param o.onPart     async (gltf, part) => void   adopt a secondary part (called only when `isBusy()` is false and the core is adopted)
 * @param o.onSettled  () => void   every secondary part is adopted or failed
 * @param o.isBusy     () => boolean   camera flight / intro / user interaction in progress
 * @param o.onProgress (fraction 0..1 of the core) => void ; o.heartbeat(loadedBytes)
 */
export function createProgressiveLoader(o) {
  const { manifest, baseUrl, makeLoader, state, diag, onCore, onPart, onSettled, isBusy = () => false, onProgress, heartbeat, retryDelayMs = 2500 } = o;
  const abort = new AbortController(), parts = manifest.parts, resolveUrl = part => new URL(part.url, new URL(baseUrl, location.href)).href;
  state.mode = 'progressive'; state.manifest = { schema: manifest.schema, model: manifest.model, parts: parts.map(p => ({ name: p.name, priority: p.priority, bytes: p.bytes, gzipBytes: p.gzipBytes })) };
  state.timings.manifestAt = now();
  state.secondary = parts.slice(1).map(p => ({ name: p.name, priority: p.priority, bytes: p.bytes, gzipBytes: p.gzipBytes, status: 'queued', fetched: false, adopted: false, fetchMs: null, adoptMs: null, attempts: 0 }));
  let coreTextures = new Map(), coreAdopted = false;
  const buffers = new Map(), waiting = new Map();

  const fail = (name, error, phase) => { state.failed.push({ part: name, phase, error: String(error?.message ?? error).slice(0, 200), at: now() }); diag?.asset({ url: name, kind: 'glb-part', ok: false, error }); };

  async function fetchPart(part, entry) {
    for (let attempt = 1; attempt <= 2 && !abort.signal.aborted; attempt++) {
      entry.attempts = attempt; entry.status = 'fetching'; const t0 = performance.now();
      try {
        const response = await fetch(resolveUrl(part), { signal: abort.signal, priority: 'low', cache: 'default' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const buffer = await response.arrayBuffer();
        if (part.bytes && Math.abs(buffer.byteLength - part.bytes) > 0) throw new Error(`size ${buffer.byteLength} != manifest ${part.bytes}`);       // truncated / stale file: never parse it
        entry.fetched = true; entry.fetchMs = Math.round(performance.now() - t0); entry.status = 'fetched'; state.timings[`${part.name}FetchedAt`] = now();
        diag?.asset({ url: part.url, kind: 'glb-part', ok: true, ms: entry.fetchMs, bytes: buffer.byteLength });
        return buffer;
      } catch (error) {
        if (abort.signal.aborted) return null;
        if (attempt === 2) { entry.status = 'failed'; fail(part.name, error, 'fetch'); return null; }
        await new Promise(resolve => setTimeout(resolve, retryDelayMs));
      }
    }
    return null;
  }
  const quiet = () => new Promise(resolve => {            // resolves when the scene may be touched: idle callback AND not busy; polls, never blocks the first interactive frames
    const tick = () => { if (abort.signal.aborted) return resolve(false); if (isBusy()) return void setTimeout(tick, 250); idle(deadline => (deadline.timeRemaining() > 4 || deadline.didTimeout ? resolve(true) : setTimeout(tick, 120))); };
    tick();
  });
  async function adopt(part, entry, buffer) {
    if (!await quiet()) return;
    const t0 = performance.now(); entry.status = 'adopting';
    try {
      const gltf = await new Promise((resolve, reject) => makeLoader().parse(buffer, resolveUrl(part).replace(/[^/]*$/, ''), resolve, reject));
      rebindSharedTextures(gltf.scene, coreTextures);
      await onPart(gltf, part);
      entry.adopted = true; entry.status = 'adopted'; entry.adoptMs = Math.round(performance.now() - t0); state.timings[`${part.name}AdoptedAt`] = now(); diag?.mark(`part_${part.name}`);
    } catch (error) { entry.status = 'failed'; fail(part.name, error, 'adopt'); console.warn('secondary part skipped', part.name, error); }
  }

  async function run() {
    const corePart = parts[0]; state.core.url = corePart.url; state.core.bytes = corePart.bytes;
    const coreStart = performance.now();
    const gltf = await new Promise((resolve, reject) => makeLoader().load(resolveUrl(corePart), resolve,
      event => { heartbeat?.(event.loaded); if (event.total) onProgress?.(event.loaded / event.total); }, reject));
    state.core.downloadedAt = now(); state.timings.coreDownloadMs = Math.round(performance.now() - coreStart); diag?.asset({ url: corePart.url, kind: 'glb-core', ok: true, ms: state.timings.coreDownloadMs, bytes: corePart.bytes });
    const downloader = (async () => { for (let i = 0; i < parts.length - 1 && !abort.signal.aborted; i++) { const part = parts[i + 1], buffer = await fetchPart(part, state.secondary[i]); buffers.set(part.name, buffer); waiting.get(part.name)?.(); } })();
    collectTextures(gltf.scene, coreTextures);
    await onCore(gltf); coreAdopted = true; state.core.loaded = true; state.core.readyAt = now(); diag?.mark('coreReady');
    for (let i = 0; i < parts.length - 1 && !abort.signal.aborted; i++) {
      const part = parts[i + 1], entry = state.secondary[i];
      if (!buffers.has(part.name)) await new Promise(resolve => waiting.set(part.name, resolve));
      const buffer = buffers.get(part.name); buffers.delete(part.name);
      if (buffer) await adopt(part, entry, buffer);
    }
    await downloader.catch(() => {});
    state.complete = !abort.signal.aborted; state.timings.completeAt = now(); diag?.mark('assetsComplete');
    onSettled?.(state);
  }
  return {
    start: () => run(),
    cancel() { abort.abort(); state.cancelled = true; for (const resolve of waiting.values()) resolve(); },
    state,
  };
}
