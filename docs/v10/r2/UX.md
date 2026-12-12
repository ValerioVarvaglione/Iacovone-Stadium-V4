# R2 · UX consistency (punto 10 del proprietario)

Classi: OBSERVED = visto/misurato in questa sessione nel browser reale; VERIFIED = test ripetibile; ESTIMATED = interpretazione; UNKNOWN = non verificato.
Macchina: Apple M1 8 GB, Chrome headless 1440×900 (desktop) e 390×844 DPR 2 con tocco **emulato** (nessun telefono reale). Carico macchina 12–15 durante le misure di camera (altri agenti): i tempi non sono prestazioni di un telefono. URL provato: `?glb=exp-all&clad=P&env=v10&lp=low&int=v10&cam=fast&intro=0&quality=LOW|MEDIUM`.

## 1. Passi dell'header e del pannello (OBSERVED + VERIFIED)
Incoerenza trovata: l'header aveva **3** passi (Esplora / Settore / Posti) e il pannello **4** («Passo n di 4», 4 segmenti); nelle fasi Area e Posti l'header evidenziava «3 Scegli i posti» mentre il pannello diceva «Passo 3 di 4 · Scegli l'area» e «Passo 4 di 4»; nell'anteprima dal posto il pannello non mostrava nessun passo.
Correzione (nessun ridisegno): lo stepper ha ora 4 passi uguali a quelli del pannello, con stato «completato» (cerchio pieno) e `aria-label` «Passo n di 4: …».

| Fase | Header (stepper) | Pannello |
|---|---|---|
| Esterno | 1 attivo | Passo 1 di 4 · Stadio Iacovone |
| Settore (scelta) | 1 fatto, 2 attivo | Passo 2 di 4 · Dove vuoi sederti? |
| Anello | 2 attivo | Passo 2 di 4 · Anello |
| Area | 1-2 fatti, 3 attivo | Passo 3 di 4 · Scegli l'area |
| Posti / Riepilogo / Fatto | 1-3 fatti, 4 attivo | Passo 4 di 4 |
| Anteprima dal posto | 4 attivo | Passo 4 di 4 · Anteprima (nuova riga nella barra dell'anteprima) |

Verificato per tutte le fasi, desktop e mobile, LOW e MEDIUM: `stepper = pannello = barra di avanzamento` (JSON `steps/ux-steps-*.json`, `persistence/persistence-*.json`, campo `stepperEqualsPanel` true). Sotto 900 px lo stepper dell'header è nascosto per progetto (solo pannello + barra); tra 900 e 1279 px sono visibili i 4 numeri e l'etichetta del solo passo corrente (evita la collisione col marchio). I pulsanti dello stepper: 3 → scelta area; 4 → mappa dell'area già scelta, altrimenti scelta area con messaggio. Uscendo dall'anteprima si torna alla mappa (o al riepilogo da cui si è partiti), non più alla scelta area se l'anteprima era stata aperta da altrove.
File: `src/ui/steps.js` (nuovo, funzioni pure), `src/main-premium.js`, `index.html` (stepper + riga `#preview-eyebrow`: file non assegnato a nessun agente, modifica minima), `src/premium.css`. Catture: `docs/v10/r2/ux/steps/` (desktop/mobile × LOW/MEDIUM × 8 fasi).

## 2. Contorni di settore, anello, area (VERIFIED + OBSERVED)
- `CONTOUR_REPORT=1 node --test test/selection-contours.test.js`: 7/7 verdi; bordo ≤ 1,35 m da un posto del gruppo, posti del gruppo fuori ≤ 0,52 m (aree 0,86 m), mai un posto estraneo dentro (≥ −0,04 m) in 12 contorni + tutte le aree. Il contorno nel piano (x,z) **segue le file**.
- **Difetto nuovo trovato in 3D**: il contorno veniva proiettato su **un piano orizzontale** all'altezza media, ma le file salgono (scarto verticale dei vertici dal piano: anello ±3,4 m, settore intero ±8 m). Visto da sopra obliquo il contorno «galleggiava» fuori dalle file. Misura in pagina (proiezione reale della camera standard di ogni passo, tolleranza 4 px, occlusioni ignorate): settori+anelli+aree, 4 settori × {settore, anello L, anello U, area L, area U}:
  - piano unico (prima): posti del gruppo fuori dal contorno fino al **39,3 %** (desktop) / 20,4 % (mobile), scarto massimo 63,9 px; 17 posti di settori vicini dentro il contorno del settore Nord/Sud;
  - altezza per vertice (dopo): fuori fino a 1,1 % (desktop; 24,5 px solo agli angoli del contorno di settore, catena terminale semplificata a 0,9 m) / 0,2 % (mobile); posti estranei dentro: 0 (desktop: 14 posti nel solo settore Est, sovrapposizione prospettica con la tribuna opposta, non sconfinamento); il poligono SVG disegnato coincide col calcolo (≤ 0,07 px).
  - Scarti in metri: verticale 0 m per costruzione (prima fino a 3,4 m per anello, 8 m per settore); nel piano restano i valori del test (≤ 1,35 m).
- Correzione: `sectorFootprints`/`areaFootprint` restituiscono `heights` (y reale di ogni vertice, `contourHeights` in `src/sector-geometry.js`); `projectPoints` in `main-premium.js` le usa. `points`, `y`, id e posizioni invariati (i test esistenti non cambiano).
- Catture: `docs/v10/r2/ux/contours/` (settori; anello L/U e area L/U per Nord, Ovest, Est, Sud; desktop e mobile) + `contours-*.json`. Script: `scripts/v10/ux-r2-contours.mjs`.
- Limite UNKNOWN: non confrontato con la geometria dei gradoni del GLB (si usa la geometria dei posti, che è la stessa del 3D). Nella scelta area il riquadro dell'area 1 dell'anello superiore Ovest cade in parte fuori campo con la camera del passo (inquadratura in `scene-3d.js`, non mia): da valutare dal Lead.

## 3. Fluidità (OBSERVED, `?cam=fast`, `scripts/v10/measure-camera.mjs`, dati in `docs/v10/r2/ux/camera/`)
Durate misurate (3 ripetizioni, pianificato → misurato ms): Esterno→Settore 900→925–1013; Settore→Anello 500→523–550; Anello→Area 400→446–455; Area→Anteprima 800→836–847; posto→posto 300→312 (582 in una ripetizione a freddo); ritorno 800→830–857; Area→Anello 400→427–565; Anello→Settore 500→530–543; Settore→Esterno 900→930–944; Esterno→Anello diretto 950→974–986; Anello→Anteprima 850→881–901 (una volta 7856); Anteprima→Esterno 1000→1020–1884 (1035 tipico). Frame mediano 16,7 ms (vsync).
- Interrompibilità: 7 scenari (tocco, rotellina, reindirizzo, 4 reindirizzi a 110 ms, Esc, tocco in anteprima, due cambi posto + tocco): stato finale coerente, 0 eccezioni, il tocco ferma entro 500 ms (frenata 21–48 m), errore di posa finale 0 m dove misurabile. Anche i pulsanti dello stepper a metà volo (Esterno → passo 2) reindirizzano e finiscono nello stato giusto (`persistence-*.json` riga 12).
- **Non risolto**: stalli isolati alla prima visita: 750 ms (Esterno→Settore, primo volo), 283–350 ms (primi voli Area→Anteprima/Area→Anello) e **un solo** frame da 6,5 s in «Anello→Anteprima» alla prima visita dell'anteprima di un secondo settore (7856 ms; ripetizioni 2 e 3 normali), con carico macchina 12–15. Causa UNKNOWN (compilazione shader / popolamento LOD sedili alla prima volta vs contesa con gli altri agenti): da ripetere a macchina libera.
- Asset secondari (`scripts/v10/ux-r2-network.mjs`): con CDP `Fetch` si trattengono 30 s tutte le richieste secondarie (`hdri/sky_day_1k.hdr`, `textures/grass_detail_*.jpg`, `textures/seat_plastic_normal.jpg`; non esistono altri GLB: tabellone/vegetazione/interni sono nello stesso `exp-all-web.glb` o moduli JS). Risultato desktop e mobile: modello caricato a 2,7 s (1,6 s mobile), flusso reale da UI settore → anello → area → mappa + 3 posti scelti completato a 6,0 s (4,8 s) con le 4 richieste ancora trattenute → **la selezione dei posti non attende gli asset secondari** (nel flusso 3D attende solo il GLB principale). Rete lenta emulata (1500 kbps, 150 ms) sul modello da 9,8 MB: «Continua senza 3D» compare a 11 s (desktop) / 19 s (mobile emulato, macchina carica); dal clic i posti sono scelti in ~3,2 s (di cui ~3 s di attese dello script).
- Limite: in 3D i posti non sono selezionabili durante il caricamento del GLB principale (schermata di caricamento) finché non compare «Continua senza 3D» (~6 s dall'avvio del codice). Moduli `environment-v10/interior-v10/scoreboard-v10` sono importati con `await` al livello superiore di `scene-3d.js` (solo dev/anteprima): un errore in uno di essi (successo durante la sessione: `environment-v10.js` rotto da un salvataggio in corso) manda la pagina in modalità 2D piatta. Proposta al Lead: `try/catch` attorno a quegli `import()` (non è mio file).

## 4. Persistenza della selezione (OBSERVED + VERIFIED)
5 posti in 3 settori, tier L e U: sopravvivono (stessi id, stesso ordine, chip nel piè di pagina, indicatori 3D `SEAT_selection` conteggio 5 visibili in tutte le viste con mappa) a: Settore, Anello, Area, giorno↔notte (due volte), anteprima di un posto scelto (indicatori spenti, selezione intatta), ritorno alla mappa, ritorno all'Esterno, navigazione dallo stepper (anche a metà volo), Esc. Disponibilità (`provider.summary`) e id dei 15 512 posti invariati. Desktop/mobile, LOW/MEDIUM: tutti `ok` (`persistence/persistence-*.json`).
**Ricarica pagina: la selezione NON persiste** (nessun storage: è per progetto una demo che «non salva né riserva nulla»; OBSERVED: `selected: []` dopo il reload). Non l'ho cambiato.
Nota di prova: il dev server ricarica la pagina quando un altro agente salva un file; due mie esecuzioni sono state invalidate così (campo `reloadedByDevServer`) e rifatte.

## 5. Anteprima dal posto (fix del Lead, verifica) (OBSERVED)
Selezione di 5 posti → Anteprima da uno → cambio posto con i chip (non esistono pulsanti ‹ ›: il cambio avviene dai chip della barra e da `switchPreviewSeat`) → uscita. Desktop/mobile × LOW/MEDIUM (4 prove): nessun oggetto visibile con `depthTest=false`, nessun `SEAT_selection`/`SEAT_marker`/sprite in scena durante l'anteprima, nessun poligono SVG di contorno (`SEL_`-equivalenti: `polygon.ring/area/data-sector` vuoti); all'uscita `SEAT_selection` torna visibile con 5 istanze e la selezione è identica. Nessun altro oggetto generatore di marker trovato. Catture in `docs/v10/r2/ux/preview/`.

## 6. Test e file
- Nuovo `test/v10-ux-steps.test.js` (10 test): stepper↔pannello in ogni fase, stati, pulsanti, uscita dall'anteprima, altezze dei contorni, selezione/disponibilità/id invariati, indicatori 3D. Non duplica `v10-seat-preview-markers.test.js`.
- `npm test`: 187 test, 186 passati, 0 falliti, 1 saltato (il rapporto opzionale dei contorni).
- Modificati: `index.html`, `src/main-premium.js`, `src/premium.css`, `src/sector-geometry.js`, `src/areas.js`; nuovi `src/ui/steps.js`, `test/v10-ux-steps.test.js`, `scripts/v10/ux-r2-{steps,preview,contours,network,persistence}.mjs`.

## 7. Non verificato
Nessun telefono reale (tocco, pinch/pan reali, safe area, prestazioni); nessun Safari/Firefox; reduced motion non riprovato in questo ciclo; build di produzione non provata (tutto sul dev server); orientamento mobile orizzontale non catturato; occlusione ignorata nelle misure dei contorni.
