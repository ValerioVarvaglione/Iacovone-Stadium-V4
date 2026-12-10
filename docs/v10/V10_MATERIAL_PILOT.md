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

---

# Revisione 2 (2026-12-10) — correzioni del materiale e variante unificata U

Stato: **nessuna variante è approvata né definitiva.** Indicazione del proprietario: A è la candidata principale per la vista hero, B il riferimento per il dettaglio ravvicinato; si è indagato come unirle. Codice: `src/cladding-v10.js` (riscritto), ganci minimi in `src/scene-3d.js`. Il default (senza `?clad`) resta la pelle V9. Evidenza: `docs/v10/refine/material/` (nome file = `<variante>__<posa>.jpg`; 1440x900, stessa camera e FOV per ogni variante, canvas Three.js grezzo con l'interfaccia DOM nascosta; nessuna post-elaborazione). Diagnosi in `V10_CLADDING_DIAGNOSIS.md` («Verifica pipeline materiale»).

## Cosa è cambiato (difetti del QA, lato materiale)
| Difetto | Causa | Correzione rev. 2 |
|---|---|---|
| (a) deriva di tono a blocchi quadrati | `floor(clBay()/2)` + hash 2D + `streak[x]` della texture | strisce **verticali lunghe da 1,2 m**: bordo curvo (arco parabolico + deriva lenta), deriva verticale lenta per striscia (8 m), gradiente laterale dentro la striscia; sfumata verso il tono medio con `fwidth` quando le strisce scendono sotto ~3 px |
| (b) B/C = griglia fitta di puntini | celle da 7,5 cm | rilievo **a trapuntatura a rombi diagonali, diagonale 18 cm** (STIMATO dalla foto 7; 15-25 cm richiesti), «cuscino» per rombo con piega sulle linee, fase diversa per striscia; tile 0,72 m = 4x4 rombi |
| (c) A con griglia quadrata dritta | linee di giunto cotte nella mappa (1,2 % x 0,8 % per tile) | **nessuna mappa**: giunti da 1 cm nello shader sulle linee delle strisce (energia conservata quando sub-pixel); A non campiona alcuna texture |
| (d) pixel/moiré | — | tono e giunti per derivate; rilievo: mipmap + anisotropia 8 (B, C) oppure peso distanza/impronta (U); nessun moiré visibile alla distanza hero nelle catture |
| tetto: nervature invisibili | pose mediane; nervature radiali per angolo, passo variabile | contorno a rettangolo arrotondato (95x73, R 23 m): nervature **fini da 0,45 m** (STIMATO) a passo costante lungo il contorno, a ventaglio negli angoli, **lamiere da 26 m** con tono proprio e battente da 12 cm, giunto trasversale sfalsato ogni 14 m (≈2-3 ogni 70 m); sfumate per derivata verso un tono medio leggermente più scuro e più ruvido |
| tangente / UV | vedi diagnosi | niente UV né tangente della mesh: coordinate dall'arco del contorno nello shader, tangente rimosso, frame T/B dalle derivate delle nostre coordinate |

## Varianti (`?clad=A|B|C|U`)
| | Contenuto | Texture | Note |
|---|---|---|---|
| A | strisce di tono + giunti in colore/rugosità; tetto: lamiere e giunti, **senza nervature** | **0** | la più economica; candidata hero |
| B | A + rilievo a trapuntatura (mappa normale 512 px, profondità 11 mm) + rugosità dalle pieghe; tetto con nervature | 1 (512²) | riferimento da vicino |
| C | B + rilievo 16 mm, striature spazzolate in rugosità, «oil-canning» per striscia | 1 | non separabile da B a occhio nelle catture |
| **U** | **LOD di materiale**: oltre ~35 m (peso = funzione della dimensione del pixel in metri e della distanza) la pelle è A; il rilievo viene campionato e fuso solo da vicino. Tetto: nervature sfumate tra 70 e 190 m | 1 | un solo programma per la facciata, uno per il tetto: **+2 programmi** come A/B/C, nessuna draw call in più |
La mappa di rilievo costa ~1,4 MB di GPU e si genera in pochi ms sul canvas; nessun file nuovo nel pacchetto.

## Costo (VERIFICATO: Chrome headless, GPU Apple M1 reale, `scripts/v10/clad-cost.mjs`, posa hero, 2 serie; JSON in `docs/v10/refine/perf/cost-*.json`; rumore ±0,5 ms, **non un telefono**)
| | frame fermo mediano (serie 1 / 2) | P90 | draw call | triangoli | programmi | texture |
|---|---|---|---|---|---|---|
| V9 | 8,9 / 9,8 ms | 9,4 / 10,5 | 108 | 289.460 | 36 | 60 |
| A | 9,9 / 9,3 | 10,7 / 10,4 | 108 | 289.460 | 38 | 56 |
| B | 9,2 / 9,7 | 10,0 / 10,2 | 108 | 289.460 | 38 | 57 |
| C | 9,1 / 9,7 | 9,8 / 10,8 | 108 | 289.460 | 38 | 57 |
| U | 9,5 / 10,1 | 10,4 / 10,7 | 108 | 289.460 | 38 | 57 |
Tutte le differenze sono entro il rumore. **Non misurato:** il costo da vicino (la posa del misuratore è la hero, dove il rilievo di U è spento e quello di B/C è a mip alti) e su telefono. U è pensata per costare come A a distanza e come B da vicino: **non dimostrato** da questa misura.

## Cosa NON è risolto
- **Le linee verdi e i trattini rosso/blu restano fuori dal campione** (fessure geometriche di ~10 cm tra i moduli, vedi diagnosi): il materiale non le può togliere e non lo tenta.
- Colore: la pelle è chiara quasi bianca-crema in luce calda anche con `?env=v10`; nelle foto è argento con zone grigie più scure. Non tarato su misure, solo a occhio.
- La differenza tra B e C è invisibile a distanza di lavoro; C costa più codice senza guadagno visibile (giudizio mio, da confermare).
- Pannelli veri (bombatura, doppia curvatura, rullo di gronda): geometria, non materiale; nel campione del Lead si vede la differenza.
- Specchiatura/riflessi «argento» credibili dipendono dalla luce e dall'ambiente: vedi `V10_LIGHTING_REPORT.md`.
