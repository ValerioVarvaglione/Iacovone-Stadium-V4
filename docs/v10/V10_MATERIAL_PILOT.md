# V10 — Campione 1: rivestimento metallico (Checkpoint C)

Stato: **campione consegnato, in attesa di approvazione visiva del proprietario.** Nessuna variante è attiva di default: senza parametro il viewer mostra ancora la pelle V9 (lamiera stirata). Si confrontano con `?clad=A`, `?clad=B`, `?clad=C` (dev server e build di produzione: il codice delle varianti è nel bundle di produzione dietro un parametro URL; la pelle predefinita non cambia).

## Evidenza fotografica (privata, vedi `V10_PHOTOGRAPHIC_AUDIT.md`)
Foto 3, 5, 7 e filmato 14 (tagli 3–8 s e 71–77 s): la pelle reale è **alluminio argentato pieno** con micro-rilievo/«trapuntatura» fine, giunti verticali lunghi e curvi che seguono la curvatura del guscio, forte variazione di luminosità da pannello a pannello e un tetto in lamiera chiara a nervature con giunti. **Non è una rete forata**: la V9 (alpha-cut a rombi con vetro scuro dietro) produceva dominante blu-grigia e moiré. (OSSERVATO.) Passo dei pannelli (1,2 m), passo del rilievo (7,5 cm) e distanza dei giunti sono **STIMATI** dalle foto senza riferimento dimensionale: valori di taratura, non rilievo.

## Varianti (sorgente: `src/cladding-v10.js`)
| | Descrizione | Mappe | Note |
|---|---|---|---|
| A | PBR ottimizzato: argento pieno, deriva di tono/rugosità per bande di 2 pannelli, giunti solo in colore e rugosità | colore + rugosità 256 px | nessuna normal map: la più economica |
| B | A + micro-rilievo in normal map e solchi dei giunti | + normale 512 px (k 1,3, scala 0,6) | compromesso consigliato per telefono |
| C | B + striature spazzolate, «oil-canning» per pannello (deriva a bassa frequenza della normale), costolature e giunti del tetto, schiarita fresnel radente | normale k 1,9 scala 0,8 + shader | la più fedele da vicino, un programma shader in più |

Nessun foro è modellato: il rilievo vive in una texture ripetuta (mipmap + anisotropia) e in un termine shader sfumato con `fwidth`, quindi non c'è moiré a distanza. Le nervature del tetto (`applyRoofSeams`) spariscono quando si avvicinano a un pixel.

## Verifica nel browser reale (Chrome headless, GPU Apple M1; non un telefono)
Stesse camere, FOV e risoluzione (1440×900) per V9, A, B, C: `docs/v10/material/` (`clad{A,B,C}-*.jpg`, `compare-hill-v9-A-B-C.jpg`, `compare-near-A-B-C-v9.jpg`). Nessuna post-elaborazione esterna.

Costo alla posa hero (`scripts/v10/clad-cost.mjs`, mediana di 15 render con readPixels; JSON in `docs/v10/perf/clad-*.json`):
| | frame fermo mediano | P90 | draw call | triangoli | programmi | texture | heap JS |
|---|---|---|---|---|---|---|---|
| V9 | 9,4 ms | 10,0 | 108 | 289.460 | 36 | 60 | 68 MB |
| A | 9,8 ms | 10,5 | 108 | 289.460 | 35 | 58 | 62 MB |
| B | 9,8 ms | 10,7 | 108 | 289.460 | 38 | 59 | 66 MB |
| C | 9,2 ms | 10,1 | 108 | 289.460 | 38 | 59 | 64 MB |
Differenze entro il rumore di misura (una singola serie ciascuna, ±0,5 ms). **Costo aggiuntivo non dimostrato su telefono reale.**

## Limiti dichiarati
- Il colore resta quello della pelle di giorno senza colore caldo: la foto 1 è di sera con luce arancio. L'illuminazione naturale è il Checkpoint F (non iniziato).
- Il filmato 14 ha un grading verde-acqua/arancio: **non** è stato usato per i colori.
- Non c'è il rilievo vero dei giunti curvi a doppia curvatura: è un'approssimazione per bande.
- Non è stato misurato l'effetto sul download (testo/shader: trascurabile; le mappe sono generate a runtime, nessun file nuovo).

## Decisione richiesta
Scegliere A, B o C (o chiedere una correzione) guardando i confronti. Finché non c'è l'approvazione il default non cambia.
