# V7 — Bacheca di riferimento urbano (edifici prioritari)

Per ogni edificio: cosa è **verificato** (impronta OSM), cosa è **stimato** e perché. Nessun dato è stato inventato dove esisteva un riferimento reale; dove non esiste lo diciamo.

## Ricerca fotografica: esito

| Fonte | Esito |
|---|---|
| Mapillary / KartaView | app JS con token: nessuna immagine recuperabile in modo legittimo per l'area |
| Pugliacon | nessun risultato utilizzabile per l'area |
| Wikimedia Commons | solo foto dello stadio demolito (OLD_STADIUM); nessuna foto di edifici adiacenti |
| OSM | impronte (VERIFICATE); nessun tag `height`/`building:levels` negli edifici scelti |
| Aeree (CEC-1 `hero`/`notte`, GAB-1 `foto1`, TSP-1 `img2`) | mostrano il quartiere circostante: palazzine di media altezza prevalentemente chiare con tetti piani (lettura qualitativa, non misurata); **non** consentono di leggere finestre/balconi per edificio |
| Google (Maps/Earth/Street View) | non usato, nessuna estrazione |

**Conclusione**: nessun edificio dell'intorno può essere promosso a `OBSERVED` con foto stradale. Le facciate restano atlanti procedurali (`PLACEHOLDER` coerente con l'area) e le altezze `ESTIMATED`.

## I 6 edifici più visibili (adiacenti, ≤ 100–200 m dal perimetro)

| OSM id | Posizione (x,z m) | Altezza modello | Colore | Dettagli modello | Impronta | Altezza/piani | Facciata/colore/balconi |
|---|---|---|---|---|---|---|---|
| 397710526 | 42, −157 | 9,3 m (3 piani) | bianco (URB_white) | tetto piano | VERIFICATA (OSM) | ESTIMATED | PLACEHOLDER |
| 397712252 | 188, 18 | 18,6 m (6) | perla | tetto piano | VERIFICATA | ESTIMATED | PLACEHOLDER |
| 397712292 | 100, 91 | 15,5 m (5) | crema | balconi | VERIFICATA | ESTIMATED | PLACEHOLDER (balconi: ipotesi) |
| 397709786 | 153, 118 | 18,6 m (6) | perla | tetto piano | VERIFICATA | ESTIMATED | PLACEHOLDER |
| 397711233 | 151, 57 | 15,5 m (5) | sabbia | balconi | VERIFICATA | ESTIMATED | PLACEHOLDER |
| 397710401 | 61, 163 | 6,2 m (2) | grigio | tetto piano | VERIFICATA | ESTIMATED | PLACEHOLDER |

Plausibilità: le altezze 6–19 m sono compatibili, in ordine di grandezza, con le palazzine di media altezza visibili nelle aeree (TSP-1 `img2`, CEC-1 `hero`); nessuna misura. Nessuna correzione è giustificata da prove: **non modificate**.

## Confronto fotografico

Non è possibile un confronto "foto stradale vs render" per nessuno dei sei. Il confronto onesto disponibile è aereo e qualitativo: [`docs/v7-environment/cmp_hero_west.jpg`](v7-environment/cmp_hero_west.jpg) (render) accanto alle aeree CEC-1/TSP-1 nella bacheca locale: massing, tonalità chiare e tetti piani coincidono; il dettaglio di facciata no.

## Azioni esterne per promuovere i dati

1. Foto di facciata con licenza (Commons/Mapillary originali) dei 5–8 edifici sopra → colore e ritmo delle aperture (`OBSERVED`).
2. Rilievo o catasto per piani/altezza (`VERIFIED`).
3. Rilievo drone a quota bassa sul fronte edificato adiacente.
