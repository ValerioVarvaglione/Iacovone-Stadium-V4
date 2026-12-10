# V10 · Contorni di selezione (settore, anello, area) — verifica e correzione

Classi di affidabilità: OBSERVED = osservato direttamente (screenshot, SVG letto dal browser); VERIFIED = misurato qui con script e test ripetibili; ESTIMATED = interpretazione; UNKNOWN = non verificato.

## 1. Riproduzione (VERIFIED + OBSERVED)
Segnalazione V9: il contorno dell'anello inferiore della Curva Nord attraversa le file in diagonale. **Riprodotta nel codice V9/V10 corrente** (la branch V10 non aveva toccato la selezione).

- Prova nel browser: Chrome headless (porta 9760, 1440x900, `?intro=0`, `window.__iacovone.go('sector', {sector:'north'})`, scheda «Anello inferiore»). Il poligono SVG `polygon.ring` ha 24 punti; l'ultimo lato va da `(74.2, 55.9)` a `(56.3, -38.0)` (coordinate mondo x/z): una corda di circa 100 m che taglia in diagonale tutte le file di un angolo e lascia fuori una parte della fila 1.
  `docs/v10/refine/selection/before-north-L-ring-fixedcam.jpg` (camera fissa), `before-north-L-ring.jpg` (camera standard del settore), `before-*-ring/area.jpg` per tutti gli anelli, `before-overlay.json` (punti SVG).
- Misura numerica (`test/selection-contours.test.js`, rapporto con `CONTOUR_REPORT=1`): per ogni contorno si misura (a) distanza dei vertici/lati dal posto più vicino del gruppo, (b) quanto i posti del gruppo restano fuori dal contorno, (c) quanto i posti dei vicini entrano nel contorno, (d) l'angolo di ogni lato rispetto alla direzione locale della fila (un lato non parallelo alla fila è ammesso solo se unisce posti terminali di fila).
  Curva Nord anello inferiore, V9: **fino a 14,2 m di posti della fila 1 restano fuori dal contorno**.
- Non era solo la Curva Nord: con lo stesso metodo V9 fallisce anche in `east/all` (posti fuori fino a 14,3 m), `north/all` (14,2 m e lato a 51° rispetto alle file), `north/U` (2,5 m, lato a 87°), `south/U` (2,5 m, lato a 63°), `south/all` (lato a 83°), `east/U` (lato a 88°), `south/L` (1,3 m).

## 2. Causa (VERIFIED)
`sectorFootprints` (`src/sector-geometry.js`) e `areaFootprint` (`src/areas.js`) disegnavano l'inviluppo convesso dei posti e, se aveva più di 24 vertici, lo **sfoltivano prendendo un vertice ogni N** (`hull[Math.floor(i*step)]`). Su una curva l'inviluppo ha ~29 vertici: lo sfoltimento cancellava a caso i vertici di un angolo (nella Curva Nord inferiore i due vertici interni a z=+38) e il lato che li collegava diventava una corda attraverso le file. Anche senza sfoltimento un inviluppo convesso non segue le file (include la fascia vuota davanti alla fila 1).

## 3. Modifica (insieme minimo, separato)
- `src/sector-geometry.js`: nuovo `rowContour(seats)` e `orderRow(rowSeats)`. Il contorno è ricavato dalle file reali: fila interna da primo a ultimo posto, ultimo posto di ogni fila, fila esterna a ritroso, primo posto di ogni fila. I settori a cavallo dell'indice 0 (Curva Nord) sono rimessi in ordine con il salto negli indici. Semplificazione Douglas–Peucker: 0,25 m lungo le file, 0,9 m (un posto) sulle catene dei posti terminali (che per natura non sono allineati). Ogni vertice è un posto reale. Tetto 64 punti (osservato ≤ 20 per anelli, ≤ 10 per le aree). `sectorFootprints` usa `rowContour`; stessa forma di ritorno `{points, y, centre}`; `convexHull` resta esportata.
- `src/areas.js`: `areaFootprint` usa `rowContour` (stesse regole per le aree).
- Non toccati: id e posizioni dei posti, picking, raggi, orientamento, intro, Camera Engine, `scene-3d.js`, GLB. Anche la mappa piana dei settori (`ui/sector-plan.js`) usa `sectorFootprints`, quindi eredita la correzione.
- Strumento: `scripts/v9/capture-selection.mjs` (cattura tutti gli anelli/aree con le camere standard).

## 4. Test (`test/selection-contours.test.js`, 6 test + 1 rapporto opzionale)
Tolleranze (metri), ciascuna legata a una grandezza del layout (posti a passo 0,9 m, corridoi larghi 1,36 m):
| soglia | valore | massimo misurato ora |
|---|---|---|
| contorno entro X dal posto più vicino | 1,5 | 1,37 (metà corridoio ≈1,15 + 0,25 semplificazione) |
| posto del gruppo fuori dal contorno | 1,0 | 0,86 (catena terminale raddrizzata a 0,9) |
| posto di un vicino dentro il contorno | 0,45 | mai dentro (−0,04) |
| lato non parallelo alla fila (>16°) | ammesso solo tra posti terminali di fila | nessuna violazione |
Copertura: 4 settori × {tutti, inferiore, superiore} = 12 contorni, tutte le aree di tutti gli 8 anelli (≥24 aree), regressione sulla Curva Nord inferiore, sensibilità (il vecchio algoritmo V9, riprodotto nel test, **fallisce** in almeno un anello e il nuovo in nessuno), vertici = posti reali e id/posizioni invariati, ordinamento file a cavallo dell'indice 0.
`npm test`: 160 test, 159 passati, 0 falliti, 1 saltato (il rapporto opzionale); i 153 preesistenti sono invariati e verdi.

## 5. Prima / dopo (OBSERVED)
Cartella `docs/v10/refine/selection/`: `before-*` e `after-*` per `{north,south,west,east}-{L,U}-{ring,area}.jpg` (camere standard) e `*-north-L-*-fixedcam.jpg` (camera fissa 150,120,0 → 70,5,0, fov 45). Dopo: il lato interno segue la fila 1, i lati corti seguono i posti terminali delle file, gli angoli seguono gli archi; le aree sono quadrilateri/trapezi lungo le file. Punti SVG: `before-overlay.json` (ring 24 punti) / `after-overlay.json` (12–20 punti).
Nota: le immagini "before" sono prese da una copia scratch del viewer con i soli due file V9 ripristinati (stessa scena); lo stemma del titolo differisce perché la copia non contiene `private/`.

## 6. Non verificato / dubbi
- Nessuna verifica con touch reale, mobile verticale/orizzontale e reduced motion per questo cambiamento (non toccati, ma non ricontrollati).
- Il confine tra settori resta la diagonale del rettangolo di fila (`sectorFor` in `seat-layout.js`): è la definizione dei settori e non è stata cambiata; i lati corti dei settori sono quindi inclinati rispetto alle file per costruzione, non per difetto del contorno.
- Il contorno passa per i centri dei posti di bordo (come V9): metà posto di margine non è aggiunto. Scelta di aspetto, non di correttezza.
- L'area di un solo anello con una sola fila (non esiste nel layout attuale) darebbe una poligonale aperta.
- Le catture sono del dev server Vite; non c'è stata una build di produzione con verifica dello stesso contorno.
