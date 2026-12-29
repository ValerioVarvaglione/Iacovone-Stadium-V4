// NX · Words for the result of the seat-view analysis (render/sight.js). Pure functions: no DOM, no three.js, so they are unit tested.
// `note` = sentence shown in the seat view and in the selection toast. `warn` = short label that stays on the chosen seat (sheet + order summary) until confirmation; '' = no persistent warning.

export const LIMITS = { pitchMuch: 0.4, pitchPart: 0.1, pitchSmall: 0.03, coverMuch: 0.4, coverPart: 0.12, coverWarn: 0.25 };
const UNDER_DECK = /mezzanine|upper_stand|upper_rake|upper_back|rear_wall|lower_stand|mid_concourse/;

export function blockerPhrase(name = '') {
  if (/truss_masts/i.test(name)) return { da: 'da un pilone della copertura', short: 'pilone' };
  if (/truss/i.test(name)) return { da: 'dalle travature della copertura', short: 'travature' };
  if (/tunnel/i.test(name)) return { da: 'dal tunnel degli spogliatoi', short: 'tunnel' };
  if (/V10SB/.test(name)) return { da: 'dal tabellone', short: 'tabellone' };
  if (/back_screen/i.test(name)) return { da: 'dal fondale dietro l’ultima fila', short: 'fondale' };
  if (/front_wall/i.test(name)) return { da: 'dal muretto a bordo campo', short: 'muretto' };
  if (/roof/i.test(name)) return { da: 'dalla copertura', short: 'copertura' };
  if (/mezzanine|upper_stand|upper_rake/.test(name)) return { da: 'dal secondo anello', short: 'secondo anello' };
  return { da: 'da una struttura', short: 'struttura' };
}

/** a = { pitch (share of the playing area hidden), inFrame (the share is of the framed part only), pitchBlocker, cover (share of the frame taken by an obstacle), coverBlocker, mass } */
export function viewNote(a) {
  if (a.mass) return { note: 'Visuale molto limitata da una struttura del modello 3D (stima): la vista reale non è garantita.', warn: 'Visuale non garantita (stima)' };
  const pc = Math.round(a.pitch * 100), fc = Math.round(a.cover * 100), est = '(stima dal modello 3D)';
  if (a.pitch >= LIMITS.pitchPart) {
    const p = blockerPhrase(a.pitchBlocker || a.coverBlocker);
    return { note: `${a.pitch >= LIMITS.pitchMuch ? 'Visuale molto limitata' : 'Visuale parzialmente coperta'}: circa ${pc} % del campo ${a.inFrame ? 'inquadrato ' : ''}è coperto ${p.da} ${est}`, warn: `Campo coperto ~${pc} % (${p.short})` };
  }
  if (a.cover >= LIMITS.coverPart) {
    if (UNDER_DECK.test(a.coverBlocker) && a.pitch < LIMITS.pitchSmall) return { note: `Posto sotto il secondo anello: la struttura sopra di te copre circa ${fc} % dell’inquadratura, il campo resta visibile (stima dal modello 3D)`, warn: '' };
    const p = blockerPhrase(a.coverBlocker);
    return { note: `${a.cover >= LIMITS.coverMuch ? 'Visuale molto limitata' : 'Visuale parzialmente coperta'}: circa ${fc} % dell’inquadratura è coperto ${p.da} ${est}`, warn: a.cover >= LIMITS.coverWarn ? `Inquadratura coperta ~${fc} % (${p.short})` : '' };
  }
  if (a.pitch >= LIMITS.pitchSmall) return { note: `Una piccola parte del campo (circa ${pc} %) è coperta ${blockerPhrase(a.pitchBlocker).da} ${est}`, warn: '' };
  return { note: '', warn: '' };
}
