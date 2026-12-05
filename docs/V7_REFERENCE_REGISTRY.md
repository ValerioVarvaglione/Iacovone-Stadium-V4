# V7 — Registro dei riferimenti realmente usati e audit

Audit eseguito il 2026-12-05. Obiettivo: verificare **quali riferimenti fotografici/progettuali sono davvero entrati nel modello** dall'inizio del progetto, classificarli e non mescolare versioni di progetto diverse.

## Classi di riferimento

| Classe | Significato | Peso come prova |
|---|---|---|
| `AS_BUILT_PHOTO` | foto dell'opera finita/quasi finita (ago–set 2026) | massimo: prevale su tutto |
| `CONSTRUCTION_PHOTO` | foto di cantiere (2025–2026) | alto per struttura, quote, materiali; non per finiture |
| `EXECUTIVE_PROJECT` | render/descrizioni del progetto esecutivo (Cecchetto & Associati, Gaballo Engineering, 2026) | alto per forma e intento, non per colore reale |
| `HISTORICAL_CONCEPT` | concept GAU Arena 2022 (16.306 posti, UEFA 4) | **non usato** per la geometria: progetto diverso da quello costruito |
| `OLD_STADIUM` | stadio Iacovone prima della demolizione | non usato (tribune e copertura non esistono più) |
| `ESTIMATED` | ipotesi del generatore, nessuna prova | dichiarato come tale |

## Fonti consultate

| ID | Fonte (URL) | Data | Classe | Cosa informa nel modello | Usata? |
|---|---|---|---|---|---|
| CEC-1 | cecchettoassociati.com/news/stadio-taranto-giochi-mediterraneo-2026/ (testo + 4 immagini) | ago 2026 | EXECUTIVE_PROJECT | lamiera stirata forata d'acciaio con tagli inclinati, involucro a sezione variabile, "schermo urbano" al tramonto; forma generale dell'anello | sì: forma/ritmo del rivestimento (V5.1–V6) |
| GAB-1 | gaballoengineering.it/stadio-e-iacovone/ (testo + 8 immagini) | 2025-06 e 2026-09-23 | EXECUTIVE_PROJECT + CONSTRUCTION_PHOTO | primo anello ricostruito più vicino al campo; travature reticolari spaziali a sbalzo; copertura in pannelli metallici; pelle in lamiera stirata zincata; cartello di cantiere | sì: travature, profondità del primo anello |
| TSP-1 | sporteimpianti.it/…/speciale-gdm-taranto-stadio-iacovone/ (testo + 6 immagini, Bruno Grillini, 21/26 ago 2026) | ago 2026 | AS_BUILT_PHOTO | 20.049 posti tutti coperti; seggiolini rossi/blu con scritta TARANTO di fronte alla tribuna principale; tribune ≤ 7 m dal campo; lavori iniziati 18 mar 2025; Campo B sintetico scuro; **copertura azzurro-argento a doppia aggraffatura** (foto aerea) | sì: copertura V7, mosaico TARANTO, Campo B |
| GAU-1 | gauarena.com/progetti/nuovo-stadio-e-iacovone-taranto/ | 2022 | HISTORICAL_CONCEPT | solo testo (immagini vuote/non raggiungibili); 16.306 posti | **no** (non mischiato col progetto esecutivo) |
| YT-1 | youtube.com/watch?v=G4lr0gNBA2s | n.d. | non analizzabile | video non leggibile dagli strumenti disponibili (nessun fotogramma estratto) | no |
| COM-1 | Wikimedia Commons: `Stadio_Erasmo_Iacovone.jpg`, `…playoff3/4.jpg`, `Stadio_Iacovone,_planimetria1.jpg` | vari | OLD_STADIUM | stadio demolito; planimetria storica | no (solo confronto d'orientamento) |
| OSM-1 | OpenStreetMap (© contributors, ODbL), ritaglio `outputs/iacovone-osm-context-v4.geojson` | 2026 | footprint VERIFICATO | impronte edifici, strade, Campo B | sì (tutto il contesto urbano) |
| NF-1 | Studio 100 / Antenna Sud / telegiornali | — | non reperibili | nessun fotogramma o file scaricabile | no |
| NF-2 | Mapillary, KartaView, Pugliacon | — | non reperibili | pagine JS/token richiesti; nessun risultato utilizzabile per l'area | no |
| NF-3 | Google Maps/Earth/Street View | — | **mai usati** | ToS: nessuna estrazione; solo come indice eventuale per trovare originali | no |

## Verdetto dell'audit

1. **Modello dello stadio**: forma, ritmo di rivestimento, travature e seggiolini derivano da CEC-1, GAB-1 e TSP-1 (progetto esecutivo + foto di cantiere/as-built). Nessun elemento deriva da GAU-1 (concept 2022) né da OLD_STADIUM.
2. **Correzione V7 dall'audit**: la copertura era resa blu-navy (V5.1–V7 iniziale) per un bug di normal map (tangent frame) *e* perché i render esecutivi la mostrano scura. La foto aerea as-built TSP-1 (`img2`) la mostra azzurro-argento chiaro: ora `color 0xa3adb6`, rugosità 0.55, niente normal map. Questa è l'unica modifica di *aspetto dello stadio* di questa passata.
3. **Contesto urbano**: confermato che le facciate sono procedurali; **nessuna** foto stradale è riutilizzabile (vedi [V7_URBAN_REFERENCE_BOARD.md](V7_URBAN_REFERENCE_BOARD.md)). Le uniche immagini dell'intorno sono aeree (CEC-1 `hero`/`notte`, GAB-1 `foto1`, TSP-1 `img2`) e servono solo per la verosimiglianza di altezza/colore.
4. **Orientamento**: invariato (nord = +x, est = +z, firma lato ovest). Non toccato.

## Bacheca visiva

[`docs/reference-board/index.html`](reference-board/index.html) — miniature (360 px), URL, data, classe e parti del modello informate.

> Le miniature in `docs/reference-board/thumbs/` sono immagini di terzi (diritti dei rispettivi autori): **non sono nel repository** (`.gitignore`). Restano solo sul disco locale, per uso interno di riferimento; per ricrearle basta riscaricare dagli URL sopra.

## Cosa non è stato possibile verificare

- Nessuna fotografia a livello strada degli edifici adiacenti: altezze, piani, colori, balconi e tetti restano `ESTIMATED`.
- Nessun fotogramma da video (YouTube, Studio 100, Antenna Sud).
- Le foto aeree non permettono di associare con certezza un singolo edificio OSM a un edificio fotografato (angolo obliquo, nessun punto di controllo): nessun valore è stato "assegnato per somiglianza".
