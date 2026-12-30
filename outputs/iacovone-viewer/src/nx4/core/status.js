// NX-4 · States of a seat. AVAILABILITY is one of these; accessibility is a separate attribute (model.access); «selected» belongs to the visitor, not to the seat. The first five codes are the ones the seat shader knows.
export const ST = Object.freeze({ FREE: 0, SOLD: 1, SUBSCRIBER: 2, CLOSED: 3, HELD: 4, UNMAPPED: 5 });
export const ST_LABEL = ['Disponibile', 'Occupato', 'Abbonato', 'Non in vendita', 'Riservato da altri', 'Mappatura da verificare'];
export const ST_WHY = ['', 'Già venduto per questa partita.', 'Riservato a un abbonato per questa partita.', 'Non in vendita per questa partita.', 'Qualcuno lo sta acquistando: può tornare libero tra pochi minuti.', 'La posizione reale di questo posto non è ancora verificata: non si può vendere.'];
