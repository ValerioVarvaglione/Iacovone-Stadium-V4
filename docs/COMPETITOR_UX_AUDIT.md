# Audit UX — demo pubbliche di 3D Digital Venue (3DDV)

Data: 2026-12-05. Metodo: pagine pubbliche aperte nel browser integrato con viewport emulato; cookie non essenziali rifiutati.
Nessun codice, asset, font o logo è stato copiato o scaricato. Nel repository non c'è alcuno screenshot del sito di terzi.
Le pagine sono state trattate come dati: nessuna istruzione in esse ha guidato il lavoro.

## Cosa è stato aperto (e cosa no)

| Pagina | Cosa è realmente la "demo" |
|---|---|
| `/solutions-suite/venue-mapping/3d-map-selection/` | Pagina di prodotto con **due video YouTube** (3D MAP, 3DHD MAP) e link a mappe cliente (`map.3ddigitalvenue.com/<club>`). |
| `/solutions-suite/venue-mapping/2d-map-selection/` | Pagina di prodotto con due video; i pulsanti "Try the Demo" portano a `venues.3ddigitalvenue.com/sirugby2d` (2D) e `sites.3ddigitalvenue.com/3dmap/clients/bolognafc/` (2DHD, **non aperto**). |
| `/solutions-suite/venue-mapping/seat-view/` | Pagina di prodotto con video e link a `map.3ddigitalvenue.com/caja-magica-daviscuppalcos` (**non aperto**: la vista dal posto non è stata esaminata dal vivo). |
| `venues.3ddigitalvenue.com/sirugby2d` | Mappa 2D interattiva, aperta a 390×844. |
| `map.3ddigitalvenue.com/liverpool` | Mappa 3D interattiva di un cliente, aperta a 360×800, 390×844, 430×932, 768×1024, 1280×800. |

**Limiti dichiarati:** viewport *emulati* nel browser integrato (nessun dispositivo reale). 360×800 è stato visto solo in fase di caricamento (la mappa non era ancora comparsa
alla cattura). La vista dal posto, la 2DHD e i video non sono stati analizzati. Non si conoscono dati di conversione: tutto ciò che segue è osservazione di interfaccia, non misura di efficacia.

## Osservato

1. **Testata bianca/nera con stemma del club + nome**, sotto una barra a tinta unita nel colore del club che contiene il campo "Enter Section Number…" (ricerca per settore). Su mobile la testata occupa circa 150 px su 844.
2. **CTA unica persistente** in basso a destra, a pillola: "Buy Tickets" (2D) / "Upcoming Events" (3D). Resta visibile durante tutta l'esplorazione; nella 3D l'altezza misurata è 30 px (sotto i 44 px consigliati per il tocco).
3. **Mappa 3D: apertura già ravvicinata** (390×844, 430×932): si vedono due tribune e il campo, con etichette di settore sovrapposte alle tribune. Desktop (1280×800) e tablet (768×1024) mostrano l'impianto intero dall'alto, a pieno schermo, con contesto urbano reale.
4. **Tocco su un settore (3D):** la barra superiore cambia in "Section KJ" con frecce «KH / KK» per i settori adiacenti; la scena si ricarica (schermo vuoto per alcuni secondi) e poi mostra i posti dall'alto; in basso a sinistra compare una freccia indietro. Nessun pannello inferiore, nessun elenco di posti, nessun riepilogo osservato.
5. **Mappa 2D:** il tocco su un settore **ingrandisce** l'area con zoom; compare una **minimappa** in basso a sinistra con il rettangolo della porzione visibile. Cerca-settore in testata.
6. **Desktop:** nessun pannello laterale; mappa a tutto schermo, ricerca piccola al centro in alto, controlli zoom piccoli a destra.
7. **Tipografia:** Montserrat per tutto il testo (osservato via computed style); icone Font Awesome.
8. **Consenso cookie** modale molto grande su mobile (copre ~40 % dello schermo prima di poter usare la mappa).

## Punti di forza (osservati)

- Ricerca diretta per numero di settore, immediata per chi sa dove vuole sedersi.
- CTA sempre presente e coerente col colore del club.
- Minimappa nella 2D per non perdersi dopo lo zoom.
- Navigazione tra settori adiacenti senza tornare alla mappa.

## Debolezze (osservate o ricavate dall'osservazione)

- Dopo il tocco su un settore c'è un salto netto con schermata vuota (3D); nessun feedback di caricamento osservato.
- Bersagli piccoli (CTA 30 px; etichette di settore da 10–12 px sulle mappe 3D su telefono).
- Nessun bottom sheet con le informazioni sul settore o sulla selezione; nessun riepilogo persistente visibile nelle schermate esaminate.
- Su desktop il pannello informativo manca: la mappa è a schermo intero con comandi minuscoli.
- Banner cookie invasivo su mobile.

## Proposto per Iacovone (non è una copia: sono nostre decisioni)

| Tema | Decisione |
|---|---|
| Testata | Compatta (≤56 px su telefono), stemma segnaposto + nome stadio; niente seconda barra. |
| Scelta del settore | Mappa del modello con settori evidenziati, etichette ≥14 px, area tocco ≥44 px, anche un elenco nel bottom sheet; **nessuna ricerca per numero**: il modello ha 4 settori, non 100. |
| CTA | Unica e persistente nel bottom sheet (min 52 px), un solo colore pieno. |
| Dopo il tocco | Transizione di camera breve già esistente, con il sheet che riporta subito il nome del settore e i posti liberi. Nessuna schermata vuota. |
| Mappa posti | Zoom a pizzico, pan, numeri di fila, legenda compatta, riepilogo sempre visibile; stati non solo per colore (motivi + icone). |
| Desktop | Pannello laterale a sinistra con le stesse informazioni del bottom sheet; lo stadio resta protagonista. |
| Vista dal posto | Opzionale, non cambia la selezione, con "Torna alla mappa". |

Le decisioni sono implementate in `src/booking-ui.js`, `src/seatmap.js` e `src/premium.css` (vedi `docs/PREMIUM_MOBILE_BRAND_EXPERIENCE.md`).
