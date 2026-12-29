// NX · UI shell: minimal chrome over a full-bleed canvas. No framework; one DOM tree built once, updated by small methods. Italian strings, venue words from config.
import { Status, STATUS_NAME } from '../core/seat-store.js';
const STATUS_LABEL = ['Libero', 'Venduto', 'Riservato abbonati', 'Non vendibile', 'Trattenuto'];
const eur = n => `${n.toLocaleString('it-IT')} €`;
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

export function createShell({ root, store, selection, config, actions }) {
  const where = i => `${config.sectorLabel[store.sectorName(i)]} · ${config.tierLabel[store.tierName(i)]}`;
  const seatName = i => `Fila ${store.row[i] + 1}, posto ${store.seatNo[i]}`;
  const label = i => `${where(i)}, ${seatName(i).toLowerCase()}`;
  root.innerHTML = '';
  const load = h('div', 'nx-load', `<div><b>IACOVONE</b><p>Carico lo stadio…</p><div class="nx-bar"><i></i></div></div>`);
  const top = h('div', 'nx-top'); const brand = h('div', 'nx-brand', `<b>Iacovone</b><span>${config.event.title}</span>`);
  const tools = h('div', 'nx-tools'); const bHome = h('button', 'nx-btn', 'Vista iniziale'); bHome.type = 'button'; const b2d = h('button', 'nx-btn', 'Pianta 2D'); b2d.type = 'button'; b2d.setAttribute('aria-label', 'Apri la pianta 2D accessibile');
  tools.append(bHome, b2d); top.append(brand, tools);
  const legend = h('div', 'nx-legend'); const legendBtn = h('button', 'nx-chip nx-legend-toggle', 'Legenda'); legendBtn.type = 'button'; legendBtn.setAttribute('aria-expanded', 'false'); const legendItems = h('div', 'nx-legend-items', `<span class="nx-chip"><i class="nx-dot free"></i>Libero (colori sociali)</span><span class="nx-chip"><i class="nx-dot sel"></i>Scelto</span><span class="nx-chip"><i class="nx-dot sold"></i>Venduto</span><span class="nx-chip"><i class="nx-dot res"></i>Abbonati</span><span class="nx-chip"><i class="nx-dot off"></i>Non vendibile</span><span class="nx-chip"><i class="nx-dot held"></i>Trattenuto</span>`); legend.append(legendBtn, legendItems); legendBtn.addEventListener('click', () => { const on = legend.classList.toggle('open'); legendBtn.setAttribute('aria-expanded', String(on)); });
  legend.setAttribute('role', 'group'); legend.setAttribute('aria-label', 'Legenda dei posti');
  const disclaimer = h('div', 'nx-disclaimer', `${config.disclaimer} · evento dimostrativo, nessun pagamento${config.credits ? ` · <a href="${config.credits.url}" target="_blank" rel="noreferrer">${config.credits.text}</a>` : ''}`);
  const hint = h('div', 'nx-hint', 'Trascina per esplorare · pizzica o ruota per avvicinarti · tocca un posto'); const tip = h('div', 'nx-tip'); tip.hidden = true;
  const whereChip = h('div', 'nx-where'); whereChip.hidden = true; whereChip.setAttribute('aria-live', 'off');
  const seatHud = h('div', 'nx-seathud'); const hudChip = h('span', 'nx-chip'); const hudNote = h('div', 'nx-note'); hudNote.hidden = true; seatHud.append(hudChip, hudNote);
  const seatBar = h('div', 'nx-seatbar'); const mk = (t, aria) => { const b = h('button', 'nx-btn', t); b.type = 'button'; if (aria) b.setAttribute('aria-label', aria); return b; };
  const bPrev = mk('‹', 'Posto precedente'), bNext = mk('›', 'Posto successivo'), bBehind = mk('▲', 'Una fila più indietro'), bAhead = mk('▼', 'Una fila più avanti'), bToggle = mk('Scegli posto'), bExit = mk('Esci');
  bToggle.classList.add('primary'); seatBar.append(bPrev, bAhead, bBehind, bNext, bToggle, bExit);
  const sheet = h('section', 'nx-sheet'); sheet.setAttribute('aria-label', 'Posti scelti'); const grab = h('div', 'nx-grab'); grab.setAttribute('role', 'button'); grab.tabIndex = 0; grab.setAttribute('aria-label', 'Apri o chiudi il riepilogo');
  const sumT = h('div', 't'), sumS = h('div', 's'); const sum = h('div', 'nx-sum'); const sumL = h('div'); sumL.append(sumT, sumS); sum.append(sumL);
  const acts = h('div', 'nx-acts'); const bSeeV = mk('Vedi dal posto'), bConfirm = mk('Conferma'); bConfirm.classList.add('primary'); acts.append(bSeeV, bConfirm);
  const more = h('div', 'nx-more'); const list = h('div', 'nx-list'); const moreActs = h('div', 'nx-acts'); const bAdj = mk('Aggiungi un posto accanto'), bClear = mk('Svuota'); moreActs.append(bAdj, bClear); more.append(list, moreActs);
  sheet.append(grab, sum, acts, more); sum.addEventListener('click', () => toggleSheet());
  const toast = h('div', 'nx-toast'); toast.setAttribute('role', 'status'); const live = h('div', 'nx-sr'); live.setAttribute('aria-live', 'polite');
  const modal = h('div', 'nx-modal'); modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-label', 'Riepilogo biglietti');
  root.append(top, whereChip, legend, disclaimer, hint, tip, seatHud, seatBar, sheet, toast, live, load, modal);

  let toastTimer = 0, openSheet = false;
  const say = msg => { live.textContent = ''; setTimeout(() => { live.textContent = msg; }, 30); };
  function flash(msg, ms = 2200) { toast.textContent = msg; toast.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('on'), ms); say(msg); }
  const warnLine = i => { const w = actions.warnOf?.(i); return w ? `<small class="nx-warn">⚠ ${w}</small>` : ''; };   // stays on the chosen seat until confirmation
  function renderSheet() {
    const ids = selection.list(), n = ids.length; sheet.classList.toggle('on', n > 0); legend.style.bottom = n > 0 ? `calc(var(--nx-safe-b) + ${openSheet ? 340 : 168}px)` : ''; if (n === 0) { openSheet = false; sheet.classList.remove('open'); }
    sumT.textContent = `${n} ${n === 1 ? 'posto' : 'posti'} · ${eur(selection.total())}`;
    sumS.textContent = n === 1 ? where(ids[0]) + ` · ${seatName(ids[0])}` : n > 1 ? `${[...new Set(ids.map(i => config.sectorLabel[store.sectorName(i)]))].join(', ')} · massimo ${selection.max}` : '';
    const limited = ids.filter(i => actions.warnOf?.(i)).length; if (limited) sumS.append(h('span', 'nx-warn', `⚠ ${n === 1 ? actions.warnOf(ids[0]) : `${limited} con visuale limitata`}`));
    list.innerHTML = ''; for (const i of ids) { const r = h('div', 'nx-seat-row', `<div>${seatName(i)}<small>${where(i)}</small>${warnLine(i)}</div><span>${eur(store.price[i])}</span>`); const v = mk('Vedi'); v.setAttribute('aria-label', `Vedi dal posto: ${label(i)}`); v.onclick = () => actions.enterSeat(i); const x = mk('✕'); x.setAttribute('aria-label', `Rimuovi: ${label(i)}`); x.onclick = () => actions.remove(i); r.append(v, x); r.style.gridTemplateColumns = '1fr auto auto auto'; list.append(r); }
    bSeeV.disabled = n === 0; bAdj.disabled = n === 0 || n >= selection.max;
  }
  selection.subscribe(() => renderSheet()); renderSheet();
  const toggleSheet = () => { openSheet = !openSheet; sheet.classList.toggle('open', openSheet); renderSheet(); };
  grab.onclick = toggleSheet; grab.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSheet(); } };
  bSeeV.onclick = () => { const l = selection.list(); if (l.length) actions.enterSeat(l[l.length - 1]); };
  bAdj.onclick = () => actions.addAdjacent(); bClear.onclick = () => actions.clear(); bHome.onclick = () => actions.home(); b2d.onclick = () => actions.openFallback();
  bPrev.onclick = () => actions.seatStep(0, -1); bNext.onclick = () => actions.seatStep(0, 1); bBehind.onclick = () => actions.seatStep(1, 0); bAhead.onclick = () => actions.seatStep(-1, 0); bExit.onclick = () => actions.exitSeat(); bToggle.onclick = () => actions.toggleCurrent();
  bConfirm.onclick = () => { const ids = selection.list(); modal.innerHTML = ''; const c = h('div', 'nx-card', `<h2>Riepilogo biglietti</h2><p>Anteprima dimostrativa: nessun pagamento viene effettuato. ${config.event.subtitle}.</p>`);
    const ul = h('ul'); for (const i of ids) ul.append(h('li', null, `<span>${label(i)}${warnLine(i)}</span><b>${eur(store.price[i])}</b>`)); c.append(ul, h('div', 'tot', `<span>Totale</span><span>${eur(selection.total())}</span>`));
    const row = h('div', 'nx-acts'); const back = mk('Modifica'), ok = mk('Procedi (demo)'); ok.classList.add('primary'); back.onclick = () => modal.classList.remove('on'); ok.onclick = () => { modal.classList.remove('on'); flash('Demo: il pagamento non è collegato.'); }; row.append(back, ok); c.append(row); modal.append(c); modal.classList.add('on'); ok.focus(); };
  modal.onclick = e => { if (e.target === modal) modal.classList.remove('on'); };
  addEventListener('keydown', e => { if (e.key === 'Escape') modal.classList.remove('on'); });
  return {
    els: { top, legend, sheet, tip, hint, load }, flash, say, label, where, seatName,
    setLoading(p, text) { load.querySelector('i').style.width = `${Math.round(p * 100)}%`; if (text) load.querySelector('p').textContent = text; },
    ready() { load.classList.add('gone'); setTimeout(() => load.remove(), 900); },
    hideHint() { hint.classList.add('gone'); },
    setWhere(t) { if (!t) { whereChip.hidden = true; return; } whereChip.hidden = false; if (whereChip.textContent !== t) whereChip.textContent = t; },
    setTip(i, x, y) { if (i < 0 || i == null) { tip.hidden = true; return; } const st = store.status[i]; tip.innerHTML = `<b>${config.sectorLabel[store.sectorName(i)]}</b><em>${config.tierLabel[store.tierName(i)]} · ${seatName(i)}</em><br><span class="st ${st === Status.AVAILABLE ? 'ok' : 'no'}">${STATUS_LABEL[st]}</span>${st === Status.AVAILABLE ? ` · ${eur(store.price[i])}` : ''}`; tip.hidden = false; tip.style.left = `${Math.min(x, innerWidth - 190)}px`; tip.style.top = `${Math.min(y, innerHeight - 110)}px`; },
    setSeatView(on, i, { note = '' } = {}) {
      root.classList.toggle('seatmode', on); seatHud.classList.toggle('on', on); seatBar.classList.toggle('on', on); tip.hidden = true; sheet.style.display = on ? 'none' : ''; legend.style.display = on ? 'none' : ''; top.style.display = on ? 'none' : '';
      if (on) { hudChip.textContent = `Vista dal posto · ${where(i)} · ${seatName(i)}`; hudNote.hidden = !note; hudNote.textContent = note; const sel = selection.has(i); bToggle.textContent = sel ? 'Togli posto' : 'Scegli posto'; bToggle.disabled = !sel && store.status[i] !== Status.AVAILABLE; if (bToggle.disabled) bToggle.textContent = ['', 'Occupato', 'Riservato abbonati', 'Non vendibile', 'Trattenuto'][store.status[i]] ?? 'Non disponibile'; bToggle.classList.toggle('primary', !sel); }
    },
    hideToast() { clearTimeout(toastTimer); toast.classList.remove('on'); },
    setSeatNote(note) { hudNote.hidden = !note; hudNote.textContent = note; },
    refreshSeatToggle(i) { bToggle.textContent = selection.has(i) ? 'Togli posto' : 'Scegli posto'; bToggle.classList.toggle('primary', !selection.has(i)); },
    renderSheet,
  };
}
