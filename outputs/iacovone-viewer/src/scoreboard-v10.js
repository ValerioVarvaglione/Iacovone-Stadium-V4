/* V10 R2 — scoreboard / LED video board (?sb=v10, dev server / LAN preview only). Viewer-side companion of outputs/v10-experiment/stages/stage22_scoreboard_v10.py.
   Hook in scene-3d.js (one line, after the model is prepared): `SB_V10?.createScoreboard({ stadium, getTod: () => tod, requestRender })`.

   What it does
   - finds the meshes `V10SB_display*` (R3: two quads, one per end of the east stand, sharing one material; each one quad, UV 0..1, u = left→right seen from the pitch) and gives it ONE CanvasTexture (default 640×360 = the 16:9 of the board), used as emissiveMap;
   - the canvas is rendered when the content CHANGES (createScoreboard, setContent, fonts ready): there is NO animation loop, no video, no per-frame draw. Render-on-demand is preserved
     (`requestRender()` is called once after a redraw);
   - emissive intensity is "controlled": daylight value / night value, interpolated with the time of day. The value is synchronised from `mesh.onBeforeRender` (cheap, only touches a uniform), so no
     hook in applyTod is needed;
   - visibility: the board and its frame carry v7_category SCOREBOARD (host ROOF); scene-3d.js already fades/hides every roof-channel object together with the roof, nothing to do here.
   Content is configurable (SCOREBOARD_CONFIG / setContent). Default is NEUTRAL: «Concept visivo non ufficiale», generic team names, no club or sponsor logo of any kind. */
import * as THREE from 'three';

export const SCOREBOARD_CONFIG = {
  size: [640, 360],                                    // canvas pixels (16:9)
  fontFamily: "'Barlow Condensed','Arial Narrow','Helvetica Neue',Arial,sans-serif",
  background: '#04070d', panel: '#0b1424', accent: '#2d7be5', text: '#f4f7fb', dim: '#8fa3bd',
  headline: 'Concept visivo non ufficiale',          // top strip; set '' to hide
  home: { name: 'SQUADRA A', badge: 'A', score: 0, color: '#c8102e' },     // «loghi testuali»: the badge is a coloured disc with an initial, never a real emblem
  away: { name: 'SQUADRA B', badge: 'B', score: 0, color: '#1c4fa0' },
  clock: "00:00", period: '1° TEMPO',
  lines: [],                                           // extra free lines: { text, size (px), color, y (0..1), align: 'left'|'center'|'right', weight }
  sponsorStrip: ['Spazio sponsor', 'Contenuto personalizzabile', 'Spazio sponsor'],   // bottom strip, text only
  emissive: { day: 0.9, night: 1.8 },                  // emissiveIntensity by daylight / by night (tod 0 → 1)
};

const merge = (base, patch) => {
  if (patch === undefined) return base;
  if (Array.isArray(patch) || patch === null || typeof patch !== 'object') return patch;
  const out = { ...base };
  for (const k of Object.keys(patch)) out[k] = merge(base?.[k], patch[k]);
  return out;
};

/** Draws the board content into a 2D context. Pure function of the config (no state, no time). */
export function drawScoreboard(ctx, cfg) {
  const [W, H] = cfg.size, F = cfg.fontFamily, px = (n, w = 700) => `${w} ${n}px ${F}`;
  ctx.save(); ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = cfg.background; ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'middle';
  // top strip
  const topH = cfg.headline ? 38 : 0;
  if (topH) {
    ctx.fillStyle = cfg.accent; ctx.fillRect(0, 0, W, topH);
    ctx.fillStyle = cfg.text; ctx.font = px(30, 600); ctx.textAlign = 'center'; ctx.fillText(cfg.headline.toUpperCase(), W / 2, topH / 2 + 1);
  }
  // sponsor strip
  const botH = cfg.sponsorStrip?.length ? 44 : 0;
  if (botH) {
    ctx.fillStyle = cfg.panel; ctx.fillRect(0, H - botH, W, botH);
    ctx.font = px(28, 600); ctx.fillStyle = cfg.dim; ctx.textAlign = 'center';
    const n = cfg.sponsorStrip.length; cfg.sponsorStrip.forEach((t, i) => ctx.fillText(String(t).toUpperCase(), (W / n) * (i + 0.5), H - botH / 2 + 1));
  }
  // match block
  const top = topH, bottom = H - botH, mid = (top + bottom) / 2;
  const badge = (x, side) => {
    const r = 34; ctx.fillStyle = side.color; ctx.beginPath(); ctx.arc(x, mid - 22, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = cfg.text; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = cfg.text; ctx.font = px(44, 800); ctx.textAlign = 'center'; ctx.fillText(String(side.badge ?? '').slice(0, 2).toUpperCase(), x, mid - 20);
    ctx.font = px(46, 700); ctx.fillText(String(side.name).toUpperCase(), x, mid + 50);
  };
  badge(W * 0.17, cfg.home); badge(W * 0.83, cfg.away);
  ctx.fillStyle = cfg.panel; ctx.fillRect(W * 0.31, mid - 70, W * 0.38, 118);
  ctx.fillStyle = cfg.text; ctx.font = px(110, 800); ctx.textAlign = 'center';
  ctx.fillText(`${cfg.home.score}`, W * 0.39, mid - 8); ctx.fillText(`${cfg.away.score}`, W * 0.61, mid - 8);
  ctx.fillStyle = cfg.dim; ctx.font = px(70, 700); ctx.fillText('–', W * 0.5, mid - 12);
  ctx.fillStyle = cfg.accent; ctx.font = px(54, 700); ctx.fillText(cfg.clock, W * 0.5, mid + 72);
  if (cfg.period) { ctx.fillStyle = cfg.dim; ctx.font = px(28, 600); ctx.fillText(String(cfg.period).toUpperCase(), W * 0.5, mid + 106); }
  for (const line of cfg.lines ?? []) {
    ctx.fillStyle = line.color ?? cfg.text; ctx.font = px(line.size ?? 28, line.weight ?? 600); ctx.textAlign = line.align ?? 'center';
    const x = line.align === 'left' ? 24 : line.align === 'right' ? W - 24 : W / 2; ctx.fillText(String(line.text), x, (line.y ?? 0.5) * H);
  }
  ctx.restore();
}

export function createScoreboard({ stadium, getTod = () => 0, requestRender = () => {}, config = {} } = {}) {
  const meshes = []; stadium.traverse(o => { if (o.isMesh && /^V10SB_display/.test(o.name)) meshes.push(o); });   // R3: two boards (SE and NE ends of the east stand) share ONE material and ONE texture
  if (!meshes.length) return null;
  const mesh = meshes[0];                                // old GLB without the board: nothing to do
  let cfg = merge(SCOREBOARD_CONFIG, config), lastKey = '', tod = -1;
  const canvas = document.createElement('canvas'); [canvas.width, canvas.height] = cfg.size;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.flipY = false;                  // glTF UV convention: v = 0 is the top of the image
  texture.anisotropy = 4; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true;
  const material = mesh.material;
  // the roof channel of scene-3d re-derives colour/metalness from these every applyTod: keep the glass dark and non-metallic
  for (const m of meshes) { m.userData.dayColor = new THREE.Color(0x0a0b0d); m.userData.dayMetalness = 0; }
  material.map = null; material.normalMap = null; material.metalnessMap = null; material.roughnessMap = null;
  material.color.set(0x0a0b0d); material.metalness = 0; material.roughness = 0.55; material.envMapIntensity = 0.12;
  material.emissive.set(0xffffff); material.emissiveMap = texture; material.needsUpdate = true;

  const intensityAt = t => THREE.MathUtils.lerp(cfg.emissive.day, cfg.emissive.night, THREE.MathUtils.clamp(t, 0, 1));
  const setNight = t => { if (t === tod) return; tod = t; material.emissiveIntensity = intensityAt(t); };
  const redraw = (force = false) => {
    const key = JSON.stringify(cfg);
    if (!force && key === lastKey) return false;           // identical content: no canvas work, no texture upload
    lastKey = key;
    if (canvas.width !== cfg.size[0] || canvas.height !== cfg.size[1]) [canvas.width, canvas.height] = cfg.size;
    drawScoreboard(ctx, cfg); texture.needsUpdate = true; setNight(getTod()); tod = -1; setNight(getTod()); requestRender(); return true;
  };
  for (const m of meshes) m.onBeforeRender = () => setNight(getTod());          // only a uniform; no allocation
  redraw(true);
  document.fonts?.ready?.then(() => redraw(true));          // webfont arrives late: one extra redraw, never a loop

  const api = {
    mesh, meshes, texture, canvas,
    get config() { return cfg; },
    /** Replaces part of the content (deep merge; arrays are replaced). Redraws once, only if something changed. */
    setContent(patch) { cfg = merge(cfg, patch); return redraw(); },
    /** Back to the neutral default content. */
    reset() { cfg = merge(SCOREBOARD_CONFIG, {}); return redraw(); },
    /** Emissive level by time of day (0 = day, 1 = night). Also synchronised automatically before each draw of the mesh. */
    setNight,
    redrawCount() { return redraws; },
    dispose() { texture.dispose(); for (const m of meshes) m.onBeforeRender = () => {}; material.emissiveMap = null; },
  };
  let redraws = 0; const base = redraw; // count real redraws for the budget report
  api.setContent = patch => { cfg = merge(cfg, patch); const did = base(); if (did) redraws++; return did; };
  if (typeof window !== 'undefined') window.__scoreboard = api;
  return api;
}
