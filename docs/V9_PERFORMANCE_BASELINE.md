# V9 — Baseline di prestazioni per fase

## Cosa è (e cosa non è) questa misura
- **Macchina**: Chrome headless su **Apple M1, GPU reale** (ANGLE/Metal, registrata nel campo `environment.gpu` di ogni JSON). *Non* è un renderer software e *non* è un telefono.
- **«Mobile»** = viewport 390×844, DPR 2 (limitato a 1,5 dal profilo), touch emulato. **Non** è una misura su GPU/CPU di un telefono: i numeri mobile qui sotto dicono che il *carico di lavoro* (draw call, triangoli, DPR) è più leggero, non che un telefono reale raggiunga questi tempi. Nessun telefono reale è stato misurato in V9.
- **Riferimento «online»**: la build pubblicata su GitHub Pages (f7433d8, non toccata da V9), misurata con lo stesso script nella stessa sessione. Il trasferimento del GLB non è confrontabile (il server locale non comprime: 8,97 MB contro 4,70 MB trasferiti da GitHub Pages con gzip); il file V9 compresso con gzip -9 è 5,75 MB (vedi `V9_ASSET_PIPELINE.md`), cioè **≈ +17 % di payload**.
- Script: `outputs/iacovone-viewer/scripts/v9/perf-baseline.mjs` (fasi), `idle-check.mjs` (riposo), `memory-cycles.mjs` (memoria), `perf-tables.mjs` (queste tabelle). Dati grezzi: `docs/v9/perf/*.json`.
- **Movimento**: intervallo reale fra due `renderer.render` mentre la camera si muove davvero (volo o orbita), quindi **limitato dal vsync del display a 16,7 ms**: a 60 Hz P50 = 16,7 significa «nessun frame perso», non «la GPU impiega 16,7 ms». **Fermo**: costo sincrono di un frame (render + `readPixels` come barriera), mediana di 12: questa è la colonna che distingue davvero due build.
- Le ombre non sono nel costo «fermo» del frame hero se la scena non le ridisegna; la mappa ombre si rigenera solo quando serve (`shadowDirty`).

## Desktop 1440×900 @1 (profilo predefinito MEDIUM)

| Fase | V9 mov. P50/P95/P99 (ms) | online mov. P50/P95/P99 (ms) | V9 fermo (ms) | online fermo (ms) | V9 draw | online draw | V9 tri | online tri | long task V9 |
|---|---|---|---|---|---|---|---|---|---|
| explore-hero | 16,7 / 18,1 / 18,5 | 16,7 / 18,1 / 18,6 | 9,6 | 8,9 | 113 | 109 | 287k | 247k | 0 |
| orbit | 16,7 / 18,4 / 18,6 | 16,7 / 18,4 / 18,6 | 10,4 | 9,9 | 108 | 109 | 289k | 247k | 0 |
| sector-choice | 16,7 / 18,4 / 19,5 | 16,7 / 18,7 / 19,2 | 9,3 | 8,0 | 98 | 93 | 203k | 161k | 0 |
| sector-focus | 16,7 / 18,3 / 18,6 | 16,6 / 18,4 / 18,6 | 7,1 | 7,8 | 53 | 52 | 326k | 286k | 0 |
| area-seatmap | 16,7 / 18,1 / 18,6 | 16,7 / 18,2 / 18,6 | 7,6 | 7,5 | 53 | 52 | 326k | 286k | 0 |
| seat-flight | 16,7 / 18,5 / 18,8 | 16,7 / 18,2 / 18,8 | 13,0 | 12,6 | 72 | 72 | 871k | 853k | 0 |
| immersive | 16,7 / 18,3 / 18,7 | 16,7 / 18,3 / 18,8 | 11,3 | 11,5 | 52 | 52 | 859k | 841k | 0 |
| night-immersive | (fermo) | (fermo) | 10,0 | 9,5 | 52 | 52 | 859k | 841k | 0 |
| return-explore | 16,7 / 18,4 / 19,3 | 16,6 / 18,5 / 19,1 | 11,0 | 9,4 | 108 | 109 | 293k | 247k | 1 |
| night-explore | 16,6 / 18,4 / 19,1 | 16,7 / 18,2 / 19,1 | 11,3 | 9,8 | 109 | 110 | 293k | 247k | 0 |

Lettura onesta: **il costo del frame V9 è pari o di poco superiore a quello online (+0,5…+1,9 ms nelle viste esterne, in linea con +17 % di triangoli)**, non inferiore. Il salto di V9 è visivo (suolo, strade, pilota, hero, strutture piccole), non di velocità. Nessuna fase scende sotto i 60 fps su questa macchina; **su un telefono non è dimostrato**.
Carico del modello (primo frame): 1.133 ms V9 contro 4.002 ms online nella stessa sessione; la differenza non è attribuibile al codice (sulla build online pesa la rete), quindi **non** la rivendichiamo come miglioramento.
Geometrie / texture a fine percorso: V9 121 / 61, online 102 / 53; heap JS 74 MB contro 38 MB (V9 conserva anche le tabelle LOD e i buffer dei settori visitati).

## Mobile emulato 390×844 @2 (DPR effettivo 1,5)

| Fase | V9 mov. P50/P95/P99 (ms) | online mov. P50/P95/P99 (ms) | V9 fermo (ms) | online fermo (ms) | V9 draw | online draw | V9 tri | online tri | long task V9 |
|---|---|---|---|---|---|---|---|---|---|
| explore-hero | 16,7 / 18,4 / 18,8 | 16,7 / 18,5 / 18,7 | 6,8 | 7,1 | 108 | 105 | 281k | 247k | 0 |
| orbit | 16,7 / 18,3 / 18,6 | 16,7 / 18,3 / 18,6 | 7,1 | 5,9 | 108 | 106 | 278k | 247k | 0 |
| sector-choice | 16,7 / 17,9 / 18,7 | 16,7 / 18,3 / 19,0 | 5,5 | 6,1 | 87 | 90 | 177k | 148k | 0 |
| sector-focus | 16,7 / 17,3 / 17,9 | 16,7 / 18,3 / 18,7 | 4,9 | 5,2 | 72 | 71 | 157k | 126k | 0 |
| area-seatmap | 16,7 / 16,9 / 18,3 | 16,7 / 18,0 / 18,3 | 5,9 | 6,5 | 72 | 71 | 157k | 126k | 0 |
| seat-flight | 16,7 / 17,0 / 17,5 | 16,7 / 17,9 / 19,4 | 8,4 | 8,6 | 67 | 67 | 871k | 853k | 0 |
| immersive | 16,7 / 17,0 / 17,1 | 16,7 / 17,7 / 18,5 | 8,0 | 5,8 | 49 | 49 | 828k | 811k | 0 |
| night-immersive | (fermo) | (fermo) | 6,3 | 6,2 | 49 | 49 | 828k | 811k | 0 |
| return-explore | 16,7 / 17,4 / 18,2 | 16,7 / 17,3 / 19,1 | 7,1 | 6,8 | 108 | 107 | 278k | 247k | 1 |
| night-explore | 16,6 / 17,6 / 17,9 | 16,7 / 17,4 / 19,2 | 7,5 | 9,5 | 108 | 107 | 278k | 247k | 0 |

Stessa conclusione: parità di tempi di frame e +10…+15 % di triangoli. Le differenze di ±1 ms fra le colonne sono dentro il rumore di una macchina che fa anche altro.

## Profili e governor (stesso hardware)

**LOW forzato (desktop)** contro MEDIUM: nelle viste interne e ravvicinate scende da 13,0 a 8,2 ms (seat-flight), da 11,3 a 6,9 ms (immersive) e i triangoli da 871k a 190k perché i sedili passano a LOD semplificati; nelle viste esterne **le draw call raddoppiano** (217 contro 113): in LOW la scena urbana non viene più fusa in batch grandi come in MEDIUM. È un compromesso già presente e dichiarato, non un difetto nuovo; resta da rivedere su un telefono reale.

| Fase | LOW mov. P50/P95/P99 (ms) | LOW fermo (ms) | MEDIUM fermo (ms) | LOW draw | MEDIUM draw | LOW tri | MEDIUM tri |
|---|---|---|---|---|---|---|---|
| explore-hero | 16,7 / 17,9 / 18,5 | 7,3 | 9,6 | 217 | 113 | 208k | 287k |
| sector-focus | 16,7 / 17,2 / 17,2 | 6,1 | 7,1 | 50 | 53 | 137k | 326k |
| seat-flight | 16,7 / 17,1 / 19,2 | 8,2 | 13,0 | 68 | 72 | 190k | 871k |
| immersive | 16,7 / 16,9 / 17,1 | 6,9 | 11,3 | 46 | 52 | 170k | 859k |

**AUTO (mobile emulato)**: con la GPU M1 il governor non ha mai avuto motivo di scendere (profilo MEDIUM per tutto il percorso, nessun cambio): P95 ≤ 18,5 ms, stessi draw/triangoli del predefinito. Questo mostra che **non introduce oscillazioni quando va tutto bene**; il comportamento in degrado è coperto dai test unitari (`v9-adaptive.test.js`: finestre da 90 frame, isteresi, cooldown 8 s, nessun cambio durante voli) ma **non è stato osservato su hardware lento**.

## Render a richiesta (camera ferma)
Frame disegnati in 3 s con la camera ferma, dopo la fine dell'auto-rotazione dell'hero (7 s), `docs/v9/perf/idle-desktop.json` e `idle-mobile.json`:

| Passo | Desktop | Mobile emulato |
|---|---|---|
| Esterno (dopo 9 s) | **0** | **0** |
| Scelta settore | 0 | 0 |
| Settore selezionato | 0 | 0 |
| Mappa posti | 0 | 0 |
| Anteprima immersiva | 0 | 0 |

(La cifra «181 frame in 3 s» che compare nei JSON di fase è l'auto-rotazione dell'hero entro i primi 7 s dopo l'arrivo: non indica un difetto di render a richiesta: `scene-3d.js` ruota l'hero per 7 s e continua a ridisegnare finché dura, e la misura a riposo vera, fatta dopo 9 s, dà 0. Il campo nei JSON di fase va letto così.)

## Memoria
- 20 cicli *Esterno → Settore → Area → Posti → Anteprima → Esterno* su 4 settori a rotazione, GC forzato dopo ogni ciclo: variazione **0 geometrie, 0 texture, 0 programmi**; heap JS +0,06 MB (desktop) / +0,11 MB (mobile emulato) fra il ciclo 4 (tutte le risorse pigre create) e il ciclo 20. Dati: `docs/v9/perf/memory-cycles-desktop.json`, `-mobile.json`. I salti sono istantanei (`instant`), quindi stressano creazione/rilascio delle risorse, non le animazioni.
- **Con voli di camera reali** (stessi 20 cicli, ogni passo attende la fine del volo, desktop): **0 geometrie, 0 texture, 0 programmi** di variazione, heap +0,21 MB (`memory-cycles-desktop-flights.json`). Un giro precedente da 6 cicli dava +9 geometrie: era il riferimento troppo presto (i buffer dei settori si creano alla prima visita), non una perdita; da 8 cicli in su lo script usa il ciclo 4 come riferimento.
- La memoria GPU **non è misurabile da WebGL**: la stima aritmetica delle texture è in `V9_ASSET_PIPELINE.md`.

## Cosa non è stato misurato
Telefono reale (GPU/CPU/termica, iOS Safari), rete lenta, avvio a freddo con cache vuota su rete mobile, consumo di batteria. Per questo nessuna affermazione di V9 dice «più veloce su telefono».
