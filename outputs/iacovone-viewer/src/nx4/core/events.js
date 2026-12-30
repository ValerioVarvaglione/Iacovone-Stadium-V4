// NX-4 · Demo events. Opponents, dates and prices are invented; season-ticket validity and closed areas change per event on purpose, to exercise the flow.
export const EVENTS = [
  { id: 'campionato', kind: 'Campionato', home: 'Taranto', away: 'Città di Levante', when: '2027-02-14T15:00', light: 'day', factor: 1, seasonTickets: true, closed: [], demand: 1, note: 'Gli abbonamenti sono validi: i posti degli abbonati non sono in vendita.' },
  { id: 'coppa', kind: 'Coppa', home: 'Taranto', away: 'Virtus Ionio', when: '2027-02-24T20:45', light: 'night', factor: 0.8, seasonTickets: false, closed: [], demand: 0.7, note: 'Fuori abbonamento: tornano in vendita anche i posti degli abbonati.' },
  { id: 'amichevole', kind: 'Amichevole', home: 'Taranto', away: 'Selezione Magna Grecia', when: '2027-03-06T18:00', light: 'golden', factor: 0.5, seasonTickets: false, closed: ['U'], demand: 0.35, note: 'Anello superiore chiuso per questa partita.' },
];
export const eventById = id => EVENTS.find(e => e.id === id) ?? null;
const D = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }), S = new Intl.DateTimeFormat('it-IT', { day: '2-digit', month: 'short' });
export const eventDate = e => ({ long: D.format(new Date(e.when)), day: S.formatToParts(new Date(e.when)).find(p => p.type === 'day').value, month: S.formatToParts(new Date(e.when)).find(p => p.type === 'month').value.replace('.', ''), time: e.when.slice(11).replace(':', '.') });
