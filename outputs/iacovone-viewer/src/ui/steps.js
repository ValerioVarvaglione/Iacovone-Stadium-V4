// The four steps of the path, shared by the header stepper and the panel ("Passo n di 4" + progress bar), so both always say the same thing.
// Pure functions (no DOM): main-premium.js applies them, test/v10-ux-steps.test.js checks them.
export const STEP_COUNT = 4;
export const STEPS = [
  { key: 'explore', label: 'Esplora lo stadio' },
  { key: 'sector', label: 'Scegli il settore' },       // includes the ring choice ("Passo 2 di 4 · Anello")
  { key: 'area', label: 'Scegli l’area' },
  { key: 'seats', label: 'Scegli i posti' },           // seat map, summary, confirmation and the seat preview
];
export const STEP_LABEL = Object.fromEntries(STEPS.map(step => [step.key, step.label]));

/** 1 Esplora · 2 Settore/Anello · 3 Area · 4 Posti (map, summary, done, preview). `bookingView` is the booking sub-view, `key` the view key of the page. */
export function stepNumber({ step, bookingView, key }) {
  if (step === 'explore') return 1;
  if (step === 'sector') return 2;
  return bookingView === 'area' && key !== 'preview' ? 3 : 4;
}

/** State of every stepper button for the current step: exactly one current, all the earlier ones completed. */
export function stepperState(current) {
  return STEPS.map((step, i) => {
    const n = i + 1, status = n === current ? 'current' : n < current ? 'done' : 'todo';
    return { key: step.key, n, label: step.label, status, aria: `Passo ${n} di ${STEP_COUNT}: ${step.label}${status === 'current' ? ' (passo corrente)' : status === 'done' ? ' (completato)' : ''}` };
  });
}
