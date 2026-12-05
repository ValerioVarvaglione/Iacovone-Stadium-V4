// Seat step UI: seat map, summary and confirmation panes inside the bottom sheet. Pure DOM; knows nothing about WebGL or the camera
// (the seat map works with or without the 3D scene). The footer (persistent CTA + selection chips) is rendered by main-premium.js from footer().
import { createSeatMap } from './seatmap.js';
import { SECTOR_LABEL, TIER_LABEL, seatLabel } from './seat-map-model.js';
import { STATUS_LABEL, SeatStatus } from './inventory.js';
import { suggestSeats } from './selection.js';

const $ = (root, selector) => root.querySelector(selector);

export function createBookingUI({ root, toast, index, provider, selection, callbacks }) {
  const ui = {
    panes: Object.fromEntries([...root.querySelectorAll('[data-pane]')].map(node => [node.dataset.pane, node])),
    tiers: [...root.querySelectorAll('[data-tier]')], onlyFree: $(root, '#only-free'),
    minus: $(root, '#count-minus'), plus: $(root, '#count-plus'), count: $(root, '#count-value'), suggest: $(root, '#suggest'),
    info: $(root, '#seat-info'), summary: $(root, '#summary-list'), doneText: $(root, '#done-text'),
  };
  const state = { sector: null, tier: 'L', view: 'map', count: 2, focus: null, cycle: 0, lastSuggestKey: '', assistShown: false };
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
  function setView(view) {
    state.view = view;
    for (const name of ['map', 'summary', 'done']) ui.panes[name].hidden = name !== view;
    root.dataset.bookingView = view;
    if (view === 'summary') renderSummary();
    if (view === 'done') ui.doneText.textContent = `${selection.size} ${selection.size === 1 ? 'posto' : 'posti'} · ${SECTOR_LABEL[state.sector]} · ${selection.seats().map(seatLabel).join(' · ')}`;
    callbacks.viewChanged?.(view);
  }
  function setTier(tier, { zoom = true } = {}) {
    state.tier = tier; state.cycle = 0;
    ui.tiers.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.tier === tier)));
    callbacks.tierChanged?.(tier);
    map.show(state.sector, tier);
    if (!zoom) return;
    const best = suggestSeats({ provider, index, sector: state.sector, tier, count: state.count, limit: 1 })[0];
    if (best) map.zoomToSeats(best.ids); else map.fit();
  }
  function suggestNow() {
    const options = suggestSeats({ provider, index, sector: state.sector, tier: state.tier, count: state.count, near: state.focus && state.focus.sector === state.sector && state.focus.tier === state.tier ? state.focus : null, limit: 4 });
    if (!options.length) { say(`Nessun blocco di ${state.count} posti liberi adiacenti in questo anello.`); return; }
    const key = `${state.tier}|${state.count}`;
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
  selection.subscribe(() => { renderInfo(); if (state.view === 'summary') renderSummary(); });
  setCount(2);

  const count = () => selection.size;
  return {
    open(sector, { view = 'map', tier = null } = {}) {
      const changed = state.sector !== sector;
      state.sector = sector;
      if (changed) { selection.clear(); state.focus = null; setTier(tier ?? 'L'); }
      else if (!map.tier) setTier(tier ?? state.tier);
      else if (tier && tier !== state.tier) setTier(tier);
      renderInfo(); setView(view);
    },
    setView,
    get view() { return state.view; }, get sector() { return state.sector; }, get tier() { return state.tier; },
    header() {
      const n = state.view;
      return { eyebrow: n === 'map' ? 'Passo 3 di 3' : n === 'summary' ? 'Passo 3 di 3 · Riepilogo' : 'Passo 3 di 3 · Fatto',
        title: n === 'map' ? SECTOR_LABEL[state.sector] : n === 'summary' ? 'La tua selezione' : 'Selezione pronta' };
    },
    /** Persistent footer for the current view: one primary CTA, an optional secondary one and the chips of the chosen seats. */
    footer() {
      const n = count(), canPreview = callbacks.canPreview?.() ?? false;
      if (state.view === 'map') return { primary: { label: n ? `Rivedi la selezione (${n})` : 'Scegli un posto', disabled: n === 0 }, secondary: canPreview ? { label: 'Anteprima visuale', disabled: !(state.focus || n) } : null, chips: selection.ids(), removable: true };
      if (state.view === 'summary') return { primary: { label: 'Conferma selezione', disabled: n === 0 }, secondary: { label: 'Modifica posti', disabled: false }, chips: selection.ids(), removable: true };
      return { primary: { label: 'Nuova selezione', disabled: false }, secondary: null, chips: [], removable: false };
    },
    primary() {
      if (state.view === 'map') setView('summary');
      else if (state.view === 'summary') setView('done');
      else { selection.clear(); setView('map'); }
    },
    secondary() {
      if (state.view === 'map') { const seat = state.focus && provider.statusOf(state.focus.id) === SeatStatus.AVAILABLE ? state.focus : selection.seats()[0] ?? state.focus; if (seat) callbacks.preview(seat); }
      else if (state.view === 'summary') setView('map');
    },
    /** Back arrow inside the seat step: summary → map; map → sector choice (handled by the caller). */
    back() { if (state.view === 'map') return false; setView('map'); return true; },
    focusSeat(seat) { state.focus = seat; renderInfo(); callbacks.footerChanged?.(); if (seat) { if (seat.tier !== state.tier) setTier(seat.tier, { zoom: false }); map.zoomAround(seat, map.comfortWidth()); map.focusSeat(seat.id); } },
    say, map, state,
  };
}
