// Bottom sheet controller: compact / intermediate / expanded snaps, drag handle, keyboard, iOS safe area.
//
//  - Phones and portrait tablets (< 900 px): the element is a bottom sheet whose HEIGHT is animated (the footer with the persistent CTA stays at the bottom edge).
//  - Desktop (>= 900 px): CSS turns the same element into a fixed side panel; this controller then only reports its geometry.
//  - Dragging only moves the sheet. The camera is told about the new height once, when the sheet settles (see layout()), so a drag never moves the 3D scene.
//  - Only the grab handle and the header start a drag; the body scrolls on its own (overscroll-behavior: contain), so scrolling or panning inside never drags the sheet.
export const SNAPS = ['compact', 'intermediate', 'expanded'];
export const SNAP_LABEL = { compact: 'Compatto', intermediate: 'Intermedio', expanded: 'Esteso' };
const DESKTOP = matchMedia('(min-width: 900px)');

export function createSheet({ app, root, grab, head, body, foot, appbar, onSettle }) {
  let snap = 'compact', height = 0, dragging = null, raf = 0, hidden = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const isPanel = () => DESKTOP.matches;
  const chrome = () => grab.offsetHeight + head.offsetHeight + (root.querySelector('.sheet-progress')?.offsetHeight ?? 0) + foot.offsetHeight;
  const bounds = () => {
    const viewport = app.clientHeight, top = appbar.getBoundingClientRect().bottom;
    const pad = parseFloat(getComputedStyle(body).paddingTop) + parseFloat(getComputedStyle(body).paddingBottom);   // the body cannot shrink below its padding: without it the footer was pushed under the screen edge
    const compact = Math.ceil(chrome() + pad + 2);
    const expanded = Math.max(compact + 120, Math.floor(viewport - top - 8));
    // data-fit="content": the pane (e.g. the area choice) wants its whole content visible; capped at 62 % of the screen, the body scrolls beyond that
    const fit = root.dataset.fit === 'content' ? Math.min(Math.round(viewport * 0.62), Math.ceil(chrome() + body.scrollHeight + 2)) : 0;
    const intermediate = Math.min(expanded - 40, Math.max(compact + 150, Math.round(viewport * 0.5), fit));
    return { compact, intermediate, expanded };
  };
  const targetHeight = name => bounds()[name];

  function paint(h) {
    height = h; root.style.height = `${Math.round(h)}px`;
    app.style.setProperty('--sheet-h', `${Math.round(h)}px`);
  }
  function setSnapAttrs() {
    root.dataset.snap = snap;
    const index = SNAPS.indexOf(snap);
    grab.setAttribute('aria-valuenow', String(index)); grab.setAttribute('aria-valuetext', SNAP_LABEL[snap]);
    body.inert = !isPanel() && snap === 'compact';            // nothing in the clipped body may take focus while it is hidden
    body.toggleAttribute('aria-hidden', body.inert);
  }
  function snapTo(name, { instant = false, silent = false } = {}) {
    snap = name; setSnapAttrs();
    if (isPanel()) { root.style.height = ''; app.style.setProperty('--sheet-h', '0px'); if (!silent) onSettle?.(layout()); return; }
    root.classList.toggle('no-anim', instant || reduced.matches);
    paint(targetHeight(name));
    if (!silent) settleSoon(instant || reduced.matches ? 0 : 300);
  }
  let settleTimer = 0;
  function settleSoon(delay) { clearTimeout(settleTimer); settleTimer = setTimeout(() => onSettle?.(layout()), delay); }
  /** Geometry the 3D scene needs: where the free canvas area is. */
  function layout() {
    const top = appbar.getBoundingClientRect().bottom;
    if (hidden) return { mode: isPanel() ? 'panel' : 'sheet', top, bottom: 0, left: 0 };   // immersive seat preview: nothing covers the canvas
    if (isPanel()) return { mode: 'panel', top, bottom: 0, left: root.getBoundingClientRect().right };
    return { mode: 'sheet', top, bottom: height, left: 0 };
  }
  /** Content changed (footer grew, chips appeared): keep the current snap but recompute its pixel height. */
  function refresh() { if (!dragging) snapTo(snap, { instant: true, silent: true }); }

  /** The immersive preview replaces the sheet with its own small bar: hide the sheet and let the scene use the whole canvas. */
  function setHidden(on) { if (on === hidden) return; hidden = on; root.hidden = on; if (!on) snapTo(snap, { instant: true, silent: true }); onSettle?.(layout()); }

  const step = delta => { const next = SNAPS[Math.max(0, Math.min(SNAPS.length - 1, SNAPS.indexOf(snap) + delta))]; if (next !== snap) snapTo(next); };

  /* drag */
  function down(event) {
    if (isPanel() || event.button > 0 || event.target.closest('button, a, input, label')) return;
    dragging = { id: event.pointerId, startY: event.clientY, startH: height, lastY: event.clientY, lastT: performance.now(), v: 0 };
    root.classList.add('dragging', 'no-anim');
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }
  function move(event) {
    if (!dragging || event.pointerId !== dragging.id) return;
    const now = performance.now(), dy = event.clientY - dragging.lastY, dt = Math.max(1, now - dragging.lastT);
    dragging.v = 0.8 * dragging.v + 0.2 * (dy / dt);                      // px/ms, positive = downwards
    dragging.lastY = event.clientY; dragging.lastT = now;
    const b = bounds(), next = Math.min(b.expanded, Math.max(b.compact - 24, dragging.startH - (event.clientY - dragging.startY)));
    cancelAnimationFrame(raf); raf = requestAnimationFrame(() => paint(next));
  }
  function up(event) {
    if (!dragging || event.pointerId !== dragging.id) return;
    const moved = Math.abs(event.clientY - dragging.startY) > 4, v = dragging.v;
    dragging = null; root.classList.remove('dragging', 'no-anim');
    cancelAnimationFrame(raf);
    if (!moved) { step(snap === 'expanded' ? -1 : 1); return; }            // a tap on the handle toggles
    const b = bounds(), projected = height - v * 180;                      // let a flick carry the sheet
    const nearest = SNAPS.reduce((best, name) => (Math.abs(b[name] - projected) < Math.abs(b[best] - projected) ? name : best), 'compact');
    snapTo(nearest);
  }
  for (const handle of [grab, head]) {
    handle.addEventListener('pointerdown', down); handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
  }
  grab.addEventListener('keydown', event => {
    if (isPanel()) return;
    if (event.key === 'ArrowUp') { event.preventDefault(); step(1); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); step(-1); }
    else if (event.key === 'Home') { event.preventDefault(); snapTo('compact'); }
    else if (event.key === 'End') { event.preventDefault(); snapTo('expanded'); }
    else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); step(snap === 'expanded' ? -2 : 1); }
  });
  new ResizeObserver(() => refresh()).observe(foot);
  new ResizeObserver(() => refresh()).observe(head);
  addEventListener('resize', () => { snapTo(snap, { instant: true }); });
  DESKTOP.addEventListener('change', () => snapTo(snap, { instant: true }));
  snapTo('compact', { instant: true, silent: true });

  return { snapTo, setHidden, refresh, layout, get snap() { return snap; }, get height() { return height; }, isPanel };
}
