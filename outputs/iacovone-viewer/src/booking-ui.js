// Step 3 UI: seat map drawer, summary and confirmation. Pure DOM; knows nothing about WebGL.
import { createSeatMap } from './seatmap.js';
import { SECTOR_LABEL, TIER_LABEL, seatLabel } from './seat-map-model.js';
import { STATUS_LABEL, SeatStatus } from './inventory.js';
import { suggestSeats } from './selection.js';

const $ = (root, selector) => root.querySelector(selector);

export function createBookingUI({ root, toast, index, provider, selection, callbacks }) {
  const ui = {
    back: $(root, '#drawer-back'), eyebrow: $(root, '#drawer-eyebrow'), title: $(root, '#drawer-title'),
    views: Object.fromEntries([...root.querySelectorAll('.drawer-view')].map(node => [node.dataset.view, node])),
    tiers: [...root.querySelectorAll('[data-tier]')], onlyFree: $(root, '#only-free'),
    minus: $(root, '#count-minus'), plus: $(root, '#count-plus'), count: $(root, '#count-value'), suggest: $(root, '#suggest'),
    info: $(root, '#seat-info'), chips: $(root, '#sel-chips'), primary: $(root, '#foot-primary'), secondary: $(root, '#foot-secondary'),
    summary: $(root, '#summary-list'), doneText: $(root, '#done-text'),
  };
  const state = { sector: null, tier: 'L', view: 'map', count: 2, focus: null, cycle: 0, lastSuggestKey: '' };
  let toastTimer = 0;
  const say = message => { toast.textContent = message; toast.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('on'), 3200); };

  const map = createSeatMap({
    host: $(root, '#seatmap'), index, provider, selection,
    onFocusSeat(seat) { state.focus = seat; renderInfo(); },
    onReject(id, reason) {
      const status = provider.statusOf(id);
      say(reason === 'limit' ? `Puoi scegliere fino a ${selection.maxSeats} posti.` : status === SeatStatus.SUBSCRIBER_RESERVED ? 'Posto riservato agli abbonati.' : `Posto non disponibile: ${STATUS_LABEL[status].toLowerCase()}.`);
    },
  });

  const seatText = seat => `${SECTOR_LABEL[seat.sector]} · ${TIER_LABEL[seat.tier]} · ${seatLabel(seat)}`;
  function renderInfo() {
    const seat = state.focus;
    if (!seat) { ui.info.textContent = 'Tocca un posto libero per sceglierlo. Pizzica o usa + e − per ingrandire.'; return; }
    const status = provider.statusOf(seat.id), picked = selection.has(seat.id);
    ui.info.innerHTML = `<span><strong>${seat.id}</strong> · ${seatLabel(seat)} · ${picked ? 'Scelto' : STATUS_LABEL[status]}</span><button type="button" class="link" data-preview="${seat.id}">Vedi la visuale</button>`;
  }
  function renderChips(container, ids, { removable, current = null, action = 'remove' }) {
    container.replaceChildren(...ids.map(id => {
      const seat = index.byId.get(id), chip = document.createElement('button');
      chip.type = 'button'; chip.className = 'chip-seat'; chip.dataset[action] = id;
      chip.setAttribute('aria-label', removable ? `Rimuovi ${seatLabel(seat)}` : `Visuale da ${seatLabel(seat)}`);
      if (current === id) chip.setAttribute('aria-pressed', 'true');
      chip.innerHTML = `<span>${seat.id}</span>${removable ? '<svg aria-hidden="true"><use href="#i-x"/></svg>' : ''}`;
      return chip;
    }));
  }
  function renderFooter() {
    const n = selection.size;
    renderChips(ui.chips, selection.ids(), { removable: state.view !== 'done' });
    ui.chips.hidden = n === 0 || state.view === 'done';
    if (state.view === 'map') {
      ui.primary.textContent = n ? `Riepilogo (${n})` : 'Scegli un posto'; ui.primary.disabled = n === 0;
      ui.secondary.hidden = false; ui.secondary.textContent = 'Anteprima'; ui.secondary.disabled = !(state.focus || n);
    } else if (state.view === 'summary') {
      ui.primary.textContent = 'Conferma selezione'; ui.primary.disabled = n === 0;
      ui.secondary.hidden = false; ui.secondary.textContent = 'Modifica posti'; ui.secondary.disabled = false;
    } else {
      ui.primary.textContent = 'Nuova selezione'; ui.primary.disabled = false; ui.secondary.hidden = true;
    }
  }
  function renderSummary() {
    ui.summary.replaceChildren(...selection.seats().map(seat => {
      const li = document.createElement('li');
      li.innerHTML = `<div><strong>${seat.id}</strong><span>${seatText(seat)}</span></div>
        <button type="button" class="icon-btn" data-preview="${seat.id}" aria-label="Anteprima visuale di ${seatLabel(seat)}"><svg aria-hidden="true"><use href="#i-seat"/></svg></button>
        <button type="button" class="icon-btn" data-remove="${seat.id}" aria-label="Rimuovi ${seatLabel(seat)}"><svg aria-hidden="true"><use href="#i-x"/></svg></button>`;
      return li;
    }));
    if (!selection.size) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'Nessun posto scelto.'; ui.summary.append(li); }
  }
  function setView(view) {
    state.view = view;
    for (const [name, node] of Object.entries(ui.views)) node.hidden = name !== view;
    root.dataset.drawerView = view;
    ui.eyebrow.textContent = view === 'map' ? 'Passo 3 · Scegli i posti' : view === 'summary' ? 'Passo 3 · Riepilogo' : 'Passo 3 · Fatto';
    ui.title.textContent = view === 'map' ? SECTOR_LABEL[state.sector] : view === 'summary' ? 'La tua selezione' : 'Selezione pronta';
    if (view === 'summary') renderSummary();
    if (view === 'done') ui.doneText.textContent = `${selection.size} ${selection.size === 1 ? 'posto' : 'posti'} · ${SECTOR_LABEL[state.sector]} · ${selection.ids().join(', ')}`;
    renderFooter();
    callbacks.viewChanged?.(view);
  }
  function setTier(tier) {
    state.tier = tier; state.cycle = 0;
    ui.tiers.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.tier === tier)));
    map.show(state.sector, tier);
    const best = suggestSeats({ provider, index, sector: state.sector, tier, count: state.count, limit: 1 })[0];
    if (best) map.zoomToSeats(best.ids, innerWidth < 760 ? 170 : 320); else map.fit();
  }
  function suggestNow() {
    const options = suggestSeats({ provider, index, sector: state.sector, tier: state.tier, count: state.count, near: state.focus && state.focus.sector === state.sector && state.focus.tier === state.tier ? state.focus : null, limit: 4 });
    if (!options.length) { say(`Nessun blocco di ${state.count} posti liberi adiacenti in questo anello.`); return; }
    const key = `${state.tier}|${state.count}`;
    state.cycle = key === state.lastSuggestKey ? (state.cycle + 1) % options.length : 0; state.lastSuggestKey = key;
    const pick = options[state.cycle];
    selection.replace(pick.ids);
    map.zoomToSeats(pick.ids, innerWidth < 760 ? 170 : 320);
    state.focus = index.byId.get(pick.ids[0]); renderInfo();
    say(`Suggeriti ${pick.ids.length} ${pick.ids.length === 1 ? 'posto vicino' : 'posti vicini'} in fila ${pick.row + 1}.${options.length > 1 ? ' Tocca di nuovo per altre proposte.' : ''}`);
    callbacks.selectionChanged?.();
  }

  ui.tiers.forEach(button => button.addEventListener('click', () => { if (button.dataset.tier !== state.tier) setTier(button.dataset.tier); }));
  ui.onlyFree.addEventListener('change', () => map.setOnlyAvailable(ui.onlyFree.checked));
  const setCount = n => { state.count = Math.max(1, Math.min(selection.maxSeats, n)); ui.count.textContent = String(state.count); ui.minus.disabled = state.count <= 1; ui.plus.disabled = state.count >= selection.maxSeats; };
  ui.minus.addEventListener('click', () => setCount(state.count - 1));
  ui.plus.addEventListener('click', () => setCount(state.count + 1));
  ui.suggest.addEventListener('click', suggestNow);
  ui.back.addEventListener('click', () => { if (state.view === 'map') callbacks.backToSectors(); else if (state.view === 'summary') setView('map'); else setView('map'); });
  ui.primary.addEventListener('click', () => {
    if (state.view === 'map') setView('summary');
    else if (state.view === 'summary') setView('done');
    else { selection.clear(); setView('map'); }
  });
  ui.secondary.addEventListener('click', () => {
    if (state.view === 'map') { const seat = state.focus && provider.statusOf(state.focus.id) === SeatStatus.AVAILABLE ? state.focus : selection.seats()[0] ?? state.focus; if (seat) callbacks.preview(seat); }
    else if (state.view === 'summary') setView('map');
  });
  root.addEventListener('click', event => {
    const preview = event.target.closest('[data-preview]'), remove = event.target.closest('[data-remove]');
    if (preview) callbacks.preview(index.byId.get(preview.dataset.preview));
    else if (remove) { selection.toggle(remove.dataset.remove); if (state.view === 'summary') renderSummary(); }
  });
  selection.subscribe(() => { renderFooter(); renderInfo(); if (state.view === 'summary') renderSummary(); callbacks.selectionChanged?.(); });
  setCount(2);

  return {
    open(sector, view = 'map') {
      const changed = state.sector !== sector;
      state.sector = sector; root.hidden = false;
      if (changed) { selection.clear(); state.focus = null; setTier('L'); }
      else if (!map.tier) setTier(state.tier);
      renderInfo(); setView(view);
    },
    close() { root.hidden = true; },
    setView, get view() { return state.view; }, get sector() { return state.sector; },
    focusSeat(seat) { state.focus = seat; renderInfo(); renderFooter(); if (seat) { if (seat.tier !== state.tier) setTier(seat.tier); map.zoomAround(seat, innerWidth < 760 ? 170 : 320); map.focusSeat(seat.id); } },
    say, map,
  };
}
