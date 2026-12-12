# V10 R2 — Parere QA visivo indipendente (sola lettura; parere, non approvazione)

Materiale: `docs/v10/r2/final/boards/confronto-1…9`, `final/threejs__*`, `exterior/`, `night/`, `ux/`. Stesse camere, Three.js 1440×900; PRIMA = V10 pubblicata, DOPO = `r2-all`. Foto reali (private, non riprodotte): 1, 2, 4, 5, 7, 9, 10, 11; drone solo per proporzioni.

| # | Categoria | Esito | Motivazione (OBSERVED salvo indicazione) |
|---|---|---|---|
| 1 | Hero giorno | **PARTIAL** | Dominante calda e sottopelle cioccolato spariti: guscio grigio neutro, vicino alle foto 1/4. Restano metallo a chiazze, copertura senza grecata, città rada di blocchi su ocra uniforme (foto 1/11: tessuto denso). |
| 2 | Hero notte | **PARTIAL** | Sparita la fascia blu; il guscio ha un wash lilla tenue. La foto 10 mostra LED saturi blu/magenta/rosso e lampioni al sodio. Le pozze arancioni a terra non hanno pali: **luci galleggianti**; puntini bianchi isolati sugli edifici. |
| 3 | Cielo/orizzonte | **PARTIAL** | Cielo azzurro naturale, niente «tempesta di sabbia». **Artefatto nuovo:** venature bianche serpeggianti sul terreno (`after-day-high-horizon`, `low-horizon-sun`). Il bordo del piano resta visibile come diagonale nella nebbia, di giorno e di notte. Notte: niente fascia blu, orizzonte nero vuoto. |
| 4 | Facciata/involucro | **PARTIAL** (il progresso maggiore) | Pelle da ~7,5 m STIMATI su cavalletti: il rapporto gambe/pelle (~0,35) è coerente con le foto 4, 5 e 9. Sotto però c'è un muro grigio pieno (nelle foto: campate aperte, scale, rampe); manca la trama romboidale della foto 7. |
| 5 | Tabellone | **PARTIAL** | Nuovo, leggibile giorno e notte, con cornice; posizione e forma STIMATE (non chiaro nelle foto). |
| 6 | Visuale dal posto | **PARTIAL** | Nessun anello rosso, campo più naturale. **`seat-view` e `seat-east` sono identici (stesso MD5) sia PRIMA sia DOPO**: la vista est non è verificata. Notte: campo velato di bianco, sovraesposto. Seggiolini ancora plastici. |
| 7 | Porte/reti/panchine/campo | **PASS** (incrementale) | Panchine con sedute, reti visibili, linee nette (confronto-7, tutte e tre le pose). |
| 8 | Vegetazione/ambiente | **PARTIAL** | Alberi a ciocche ed erba secca meglio delle sfere low-poly; chiome però piatte e ritagliate, terreno uniforme, mancano i pini delle foto 4/5. |
| 9 | Transizioni | **PARTIAL** | confronto-9: niente salto blu, ma a t = 0,5 la scena è grigio-oliva, piatta e nebbiosa; le luci compaiono solo a 0,75. I mp4 sono della V10 pubblicata: la fluidità della R2 non è verificata. |
| 10 | UX | **PASS** | Header e pannello coerenti a 4 passi, nessun marker in anteprima (`ux/preview`, `ux/contours`). L'area 1 dell'anello superiore Ovest è parzialmente fuori inquadratura. Le catture UX non usano l'ambiente `r2-all`. |

## Regressioni rispetto alla V10 pubblicata
Venature sul terreno; campo notturno più slavato; pozze di luce senza sorgente.

## Salto o incremento?
**Incremento solido**, non un salto. Corretti i difetti principali del parere precedente (dominante calda, quota della pelle, sottopelle color cioccolato). Accanto alla foto 1 è ancora chiaramente un modello: ora lo tradiscono soprattutto città e terreno.

## Limiti (priorità, ESTIMATED)
1. **Geometria del contesto:** blocchi OSM e terreno vuoto.
2. **Materiali:** manca la normal map a pannelli e la grecata in copertura.
3. **Luce notturna:** mancano le sorgenti visibili e il colore LED.
4. Pipeline e prestazioni non sono il collo di bottiglia; le reference bastano per lo stadio, non per la città lontana.

## Raccomandazione
(a) Togliere le venature e nascondere il bordo del piano. (b) Pali per i lampioni e LED di facciata più saturi. (c) Normal map a pannelli e grecata. (d) Ripetere la cattura est. Poi decidere se investire nel contesto urbano o fermarsi sullo stadio.
