// NX-4 · Everything that belongs to THIS stadium in the interface: names, words, shield, colours (venue/iacovone.css). Another venue replaces this folder; ui/ and core/ do not know the name of the stadium.
export const VENUE = {
  id: 'iacovone', name: 'Iacovone Stadium', city: 'Taranto', disclaimer: 'Concept visivo non ufficiale', demo: 'Dimostrazione: nessuna vendita reale',
  sectors: ['Tribuna Ovest', 'Tribuna Est', 'Curva Nord', 'Curva Sud'], short: ['Ovest', 'Est', 'Nord', 'Sud'], slugs: ['ovest', 'est', 'nord', 'sud'], tiers: ['Anello inferiore', 'Anello superiore'], tierSlugs: ['inferiore', 'superiore'],
  about: ['Dietro le panchine, vista laterale sul campo', 'Di fronte alle panchine, con la scritta Taranto', 'Dietro la porta nord', 'Dietro la porta sud'],
  sign: 'L’insegna «Iacovone Stadium» sulla facciata est, verso il Campo B, è un progetto: oggi non è installata.',
  /* original mark: red and blue field, the two seas of the city. It is not the crest of a club */
  shield: '<svg class="shield" viewBox="0 0 40 46" aria-hidden="true"><path d="M2 3h36v22c0 9-8 15-18 19C10 40 2 34 2 25z" fill="#12348f"/><path d="M2 3h18v41C10 40 2 34 2 25z" fill="#c21d38"/><path d="M4 25c4-3 8-3 12 0s8 3 12 0 6-2.600 8-1.500M5 31c4-3 7.500-3 11 0s8 3 12 0 4.500-2 6-1.600" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/><path d="M8 17v-5c0-1.700 5.400-3 12-3s12 1.300 12 3v5" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/></svg>',
};
