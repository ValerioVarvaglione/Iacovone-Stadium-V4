// Seat step UI: seat map, summary and confirmation panes inside the bottom sheet. Pure DOM; knows nothing about WebGL or the camera
// (the seat map works with or without the 3D scene). The footer (persistent CTA + selection chips) is rendered by main-premium.js from footer().
import { createSeatMap } from './seatmap.js';
import { SECTOR_LABEL, TIER_LABEL, seatLabel } from './seat-map-model.js';
import { STATUS_LABEL, SeatStatus } from './inventory.js';
import { suggestSeats } from './selection.js';
import { planAreas, matchingArea, areaStats, areaAria, AREA_NOTE, AREA_ORIENTATION } from './areas.js';

const $ = (root, selector) => root.querySelector(selector);

export function createBookingUI({ root, toast, index, provider, selection, callbacks }) {
  const ui = {
    panes: Object.fromEntries([...root.querySelectorAll('[data-pane]')].map(node => [node.dataset.pane, node])),
    tiers: [...root.querySelectorAll('[data-tier]')], onlyFree: $(root, '#only-free'),
    minus: $(root, '#count-minus'), plus: $(root, '#count-plus'), count: $(root, '#count-value'), suggest: $(root, '#suggest'),
    info: $(root, '#seat-info'), summary: $(root, '#summary-list'), doneText: $(root, '#done-text'),
    areaList: $(root, '#area-list'), areaStrip: $(root, '#area-strip'), areaCopy: $(root, '#area-copy'), areaNote: $(root, '#area-note'),
    areaName: $(root, '#area-name'), changeArea: $(root, '#change-area'),
  };
  // area: the chosen indicative area (see areas.js) of the current ring; memory: last area per sector+ring, so going back and forth keeps the choice.
  const state = { sector: null, tier: 'L', view: 'area', area: null, ready: false, mapKey: null, memory: new Map(), count: 2, focus: null, cycle: 0, lastSuggestKey: '', assistShown: false };
  const sets = new WeakMap(), setOf = area => { if (!sets.has(area)) sets.set(area, new Set(area.seatIds)); return sets.get(area); };
  const planOf = (sector = state.sector, tier = state.tier) => planAreas(index.seats, sector, tier);
  const statsOf = area => areaStats(area, { provider, selection, availableStatus: SeatStatus.AVAILABLE });
  const fmt = n => n.toLocaleString('it-IT');
  let toastTimer = 0;
  const say = message => { toast.textContent = message; toast.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('on'), 3400); };

  const map = createSeatMap({
    host: $(root, '#seatmap'), index, provider, selection,
    onFocusSeat(seat) { state.focus = seat; renderInfo(); callbacks.footerChanged?.(); },
    onReject(id, reason) {
      const status = provider.statusOf(id);
      say(reason === 'limit' ? `Puoi scegliere fino a ${selection.maxSeats} posti.` : status === SeatStatus.SUBSCRIBER_RESERVED ? 'Posto riservato agli abbonati.' : `Posto non disponibile: ${STATUS_LABEL[status].toLowerCase()}.`);
    },
    onZoomAssist() { if (!state.assistShown) { state.assistShown = true; say('Ingrandito: ora tocca un posto libero per sceglierlo.'); } },
  });

  const seatText = seat => `${SECTOR_LABEL[seat.sector]} · ${TIER_LABEL[seat.tier]} · ${seatLabel(seat)}`;
  function renderInfo() {
    const seat = state.focus;
    if (!seat) { ui.info.textContent = 'Tocca per ingrandire, poi tocca un posto libero per sceglierlo.'; return; }
    const status = provider.statusOf(seat.id), picked = selection.has(seat.id);
    const preview = callbacks.canPreview?.() ? `<button type="button" class="link" data-preview="${seat.id}">Vedi la visuale</button>` : '';
    ui.info.innerHTML = `<span><strong>${seatLabel(seat)}</strong> · ${picked ? 'Scelto' : STATUS_LABEL[status]}</span>${preview}`;
  }
  function renderSummary() {
    ui.summary.replaceChildren(...selection.seats().map(seat => {
      const li = document.createElement('li');
      const preview = callbacks.canPreview?.() ? `<button type="button" class="icon-btn quiet" data-preview="${seat.id}" aria-label="Anteprima visuale di ${seatLabel(seat)}"><svg aria-hidden="true"><use href="#i-seat"/></svg></button>` : '';
      li.innerHTML = `<div><strong>${seatLabel(seat)}</strong><span>${SECTOR_LABEL[seat.sector]} · ${TIER_LABEL[seat.tier]}</span></div>${preview}
        <button type="button" class="icon-btn quiet" data-remove="${seat.id}" aria-label="Rimuovi ${seatLabel(seat)}"><svg aria-hidden="true"><use href="#i-x"/></svg></button>`;
      return li;
    }));
    if (!selection.size) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'Nessun posto scelto.'; ui.summary.append(li); }
  }
  /* ── areas ── */
  function bestArea() {
    const plan = planOf(), here = state.focus && state.focus.sector === state.sector && state.focus.tier === state.tier ? plan.areas.find(a => setOf(a).has(state.focus.id)) : null;
    return here ?? plan.areas.reduce((best, a) => (statsOf(a).free > statsOf(best).free ? a : best), plan.areas[0]);
  }
  function renderAreas() {
    if (!state.sector) return;
    const plan = planOf();
    ui.areaCopy.textContent = `${plan.areas.length} aree. ${AREA_ORIENTATION}`;
    ui.areaNote.textContent = AREA_NOTE;
    ui.areaList.dataset.count = String(plan.areas.length);
    ui.areaList.replaceChildren(...plan.areas.map(area => {
      const { free, selected } = statsOf(area), button = document.createElement('button');
      button.type = 'button'; button.className = 'area-card'; button.dataset.area = String(area.index);
      button.setAttribute('aria-pressed', String(state.area?.id === area.id));
      button.setAttribute('aria-label', `${areaAria(area, free)}${selected ? `, ${selected} ${selected === 1 ? 'posto scelto' : 'posti scelti'}` : ''}`);
      button.innerHTML = `<strong>${area.name}</strong><span class="where">${area.position}</span><small>${fmt(free)} liberi</small><i class="meter" aria-hidden="true"><b style="width:${Math.round(free / area.count * 100)}%"></b></i>${selected ? `<em class="badge">${selected}</em>` : ''}<svg class="tick" aria-hidden="true"><use href="#i-check"/></svg>`;
      return button;
    }));
    ui.areaStrip.replaceChildren(...plan.areas.map(area => { const node = document.createElement('i'); node.classList.toggle('on', state.area?.id === area.id); node.style.flexGrow = String(area.count); return node; }));
    renderAreaBar();
  }
  function renderAreaBar() {
    const area = state.area; if (!area) { ui.areaName.textContent = ''; return; }
    const { free } = statsOf(area);
    ui.areaName.innerHTML = `<strong>${area.name}</strong> · ${area.position}<small>${fmt(free)} liberi · file ${area.rows[0]}–${area.rows[1]}</small>`;
  }
  function chooseArea(area) {
    state.area = area; state.memory.set(`${state.sector}|${state.tier}`, area?.index ?? null); state.mapKey = null; state.cycle = 0;
    renderAreas(); callbacks.areaChanged?.(area); callbacks.footerChanged?.();
  }
  /** Draws only the chosen area (a lateral slice of the ring) once the map pane is visible, so sizes are real. */
  function syncMap({ zoom = true } = {}) {
    if (!state.area) state.area = bestArea();
    const key = `${state.sector}|${state.tier}|${state.area.id}`;
    if (state.mapKey === key) return;
    state.mapKey = key;
    map.show(state.sector, state.tier, { only: setOf(state.area), label: `Mappa dei posti, ${state.area.label}, ${SECTOR_LABEL[state.sector]}, ${TIER_LABEL[state.tier].toLowerCase()}` });
    renderAreaBar();
    if (!zoom) return;
    const best = suggestSeats({ provider, index, sector: state.sector, tier: state.tier, count: state.count, limit: 1, within: setOf(state.area) })[0];
    if (best) map.zoomToSeats(best.ids); else map.fit();
  }

  const sectorsOf = seats => [...new Set(seats.map(seat => seat.sector))];
  function setView(view) {
    state.view = view;
    for (const name of ['area', 'map', 'summary', 'done']) ui.panes[name].hidden = name !== view;
    root.dataset.bookingView = view;
    if (view === 'area') renderAreas();
    if (view === 'map') syncMap();
    if (view === 'summary') renderSummary();
    if (view === 'done') ui.doneText.textContent = `${selection.size} ${selection.size === 1 ? 'posto' : 'posti'} · ${sectorsOf(selection.seats()).map(sector => SECTOR_LABEL[sector]).join(' · ')} · ${selection.seats().map(seatLabel).join(' · ')}`;
    callbacks.viewChanged?.(view);
  }
  function setTier(tier, { zoom = true } = {}) {
    const previous = state.area && state.area.sector === state.sector ? state.area : null;
    state.tier = tier; state.cycle = 0;
    ui.tiers.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.tier === tier)));
    const plan = planOf(), remembered = state.memory.get(`${state.sector}|${tier}`);
    // Changing ring keeps the same place along the row; a ring visited before comes back as it was left.
    state.area = previous && previous.tier !== tier ? matchingArea(plan, previous.index, planOf(previous.sector, previous.tier).areas.length) : remembered != null ? plan.areas[remembered] : previous && previous.tier === tier ? previous : null;
    if (state.area) state.memory.set(`${state.sector}|${tier}`, state.area.index);
    state.mapKey = null;
    callbacks.tierChanged?.(tier);
    renderAreas(); callbacks.areaChanged?.(state.area);
    if (state.view === 'map') syncMap({ zoom });
  }
  function suggestNow() {
    const within = state.area ? setOf(state.area) : null;
    const options = suggestSeats({ provider, index, sector: state.sector, tier: state.tier, count: state.count, near: state.focus && state.focus.sector === state.sector && state.focus.tier === state.tier ? state.focus : null, limit: 4, within });
    if (!options.length) { say(`Nessun blocco di ${state.count} posti liberi adiacenti in quest’area: prova un’altra area.`); return; }
    const key = `${state.area?.id}|${state.count}`;
    state.cycle = key === state.lastSuggestKey ? (state.cycle + 1) % options.length : 0; state.lastSuggestKey = key;
    const pick = options[state.cycle];
    selection.replace(pick.ids);
    map.zoomToSeats(pick.ids);
    state.focus = index.byId.get(pick.ids[0]); renderInfo();
    say(`Trovati ${pick.ids.length} ${pick.ids.length === 1 ? 'posto' : 'posti vicini'} in fila ${pick.row + 1}.${options.length > 1 ? ' Tocca Trova di nuovo per altre proposte.' : ''}`);
  }

  ui.tiers.forEach(button => button.addEventListener('click', () => { if (button.dataset.tier !== state.tier) setTier(button.dataset.tier); }));
  ui.onlyFree.addEventListener('change', () => map.setOnlyAvailable(ui.onlyFree.checked));
  const setCount = n => { state.count = Math.max(1, Math.min(selection.maxSeats, n)); ui.count.textContent = String(state.count); ui.minus.disabled = state.count <= 1; ui.plus.disabled = state.count >= selection.maxSeats; };
  ui.minus.addEventListener('click', () => setCount(state.count - 1));
  ui.plus.addEventListener('click', () => setCount(state.count + 1));
  ui.suggest.addEventListener('click', suggestNow);
  root.addEventListener('click', event => {
    const preview = event.target.closest('[data-preview]');
    if (preview) callbacks.preview(index.byId.get(preview.dataset.preview));
  });
  ui.areaList.addEventListener('click', event => {
    const card = event.target.closest('[data-area]'); if (!card) return;
    chooseArea(planOf().areas[Number(card.dataset.area)]);
  });
  ui.changeArea.addEventListener('click', () => setView('area'));
  selection.subscribe(() => { renderInfo(); if (state.view === 'summary') renderSummary(); if (state.view === 'area') renderAreas(); });
  setCount(2);

  const count = () => selection.size;
  return {
    open(sector, { view = 'area', tier = null } = {}) {
      const changed = state.sector !== sector;
      state.sector = sector;
      // The selection is kept when the sector changes: it is the user's, not the sector's.
      if (changed || !state.ready) { state.ready = true; state.focus = null; state.area = null; setTier(tier ?? state.tier); }
      else if (tier && tier !== state.tier) setTier(tier);
      renderInfo(); setView(view);
    },
    setView,
    get view() { return state.view; }, get sector() { return state.sector; }, get tier() { return state.tier; }, get area() { return state.area; },
    header() {
      const n = state.view, where = SECTOR_LABEL[state.sector];
      if (n === 'area') return { eyebrow: `Passo 3 di 4 · ${where}`, title: 'Scegli l’area' };
      if (n === 'map') return { eyebrow: `Passo 4 di 4 · ${where}`, title: state.area?.label ?? where };
      return { eyebrow: `Passo 4 di 4 · ${n === 'summary' ? 'Riepilogo' : 'Fatto'}`, title: n === 'summary' ? 'La tua selezione' : 'Selezione pronta' };
    },
    /** Persistent footer for the current view: one primary CTA, an optional secondary one and the chips of the chosen seats. */
    footer() {
      const n = count(), canPreview = callbacks.canPreview?.() ?? false;
      if (state.view === 'area') return { primary: state.area ? { label: `Vedi i posti · ${state.area.name}`, arrow: true } : { label: 'Scegli un’area', disabled: true }, secondary: n ? { label: `Riepilogo (${n})` } : null, chips: selection.ids(), removable: true };
      if (state.view === 'map') return { primary: { label: n ? `Rivedi la selezione (${n})` : 'Scegli un posto', disabled: n === 0 }, secondary: canPreview ? { label: 'Anteprima visuale', disabled: !(state.focus || n) } : null, chips: selection.ids(), removable: true };
      if (state.view === 'summary') return { primary: { label: 'Conferma selezione', disabled: n === 0 }, secondary: { label: 'Modifica posti', disabled: false }, chips: selection.ids(), removable: true };
      return { primary: { label: 'Nuova selezione', disabled: false }, secondary: null, chips: [], removable: false };
    },
    primary() {
      if (state.view === 'area') { if (state.area) setView('map'); }
      else if (state.view === 'map') setView('summary');
      else if (state.view === 'summary') setView('done');
      else { selection.clear(); setView('area'); }
    },
    secondary() {
      if (state.view === 'area') setView('summary');
      else if (state.view === 'map') { const seat = state.focus && provider.statusOf(state.focus.id) === SeatStatus.AVAILABLE ? state.focus : selection.seats()[0] ?? state.focus; if (seat) callbacks.preview(seat); }
      else if (state.view === 'summary') setView('map');
    },
    /** Back arrow inside the seat step: summary → map → area; the area view hands over to the caller (back to the ring choice). */
    back() { if (state.view === 'area') return false; setView(state.view === 'map' ? 'area' : 'map'); return true; },
    focusSeat(seat) {
      state.focus = seat; renderInfo(); callbacks.footerChanged?.();
      if (!seat) return;
      if (seat.tier !== state.tier) setTier(seat.tier, { zoom: false });
      const own = planOf().areas.find(area => setOf(area).has(seat.id));
      if (own && own !== state.area) chooseArea(own);
      if (state.view === 'area') setView('map'); else if (state.view === 'map') syncMap({ zoom: false });
      map.zoomAround(seat, map.comfortWidth()); map.focusSeat(seat.id);
    },
    say, map, state,
  };
}
