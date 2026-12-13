# Floodlit, licenza e piano di produzione entro il budget Starter

Data: 2026-12-13. Completa `PIANO_RICOGNIZIONE.md`. Classi: **VERIFICATO** (letto oggi su pagine pubbliche/preventivi), **INFERENZA**, **IGNOTO**. Nessun credito speso, nessun template acquistato, nessun upload.

## 1. Il template originale
- **Identificato:** «Floodlit — Stadium ticketing website template», https://devassistant.io/marketplace/floodlit (VERIFICATO). Il video dichiara «Built on devassistant.io - template available there as well» e la pagina descrive esattamente il flusso del video: sezione in hover con prezzo minimo → camera che scende sui posti liberi → «siediti» e guarda intorno a campo, tribune e riflettori → carrello.
- Contenuto della demo (vista dall'anteprima pubblica): stadio **fittizio** «Velmora Park», notte, bacino azzurrato, anello di luci, parcheggi puntinati di luci, partita «Velmora City v Oakland Ravens», fasce di prezzo per livello. Non è un luogo reale.
- Prezzo: «Local Business · Free to start, included with every paid plan», 1 pagina (VERIFICATO). Con il piano Free la libreria è aperta a **un solo progetto gratuito**, a email verificata; «Use template» richiede il login e consumerebbe quel progetto (nessun addebito di crediti dichiarato per la creazione del progetto).

## 2. Licenza e riuso — conclusione: NON usabile come base tecnica
Template Terms (sezione «Template Terms» della pagina /legal, letta oggi):
- licenza **limitata, revocabile, non esclusiva, non trasferibile**, valida **dentro il workspace** per siti «built with DevAssistant»; i template sono «licensed, not sold»;
- vietati rivendita, ridistribuzione, **estrazione, clonazione, scraping, reverse engineering, decompilazione**, uso come dataset/benchmark per prodotti concorrenti, aggiramento di restrizioni tecniche;
- nessuna proprietà del sorgente, del sistema di design né dell'implementazione.
Quindi portare il codice del template nel nostro viewer statico su GitHub Pages **non è consentito** dai termini come li leggo. Una deroga richiede **permesso scritto** di DevAssistant (bozza in fondo). La stringa di licenza specifica di Floodlit non è pubblica: compare solo nel pannello dentro l'app (IGNOTO).
- **Esportabilità:** nelle guide non esiste un'esportazione del codice o degli asset del sito; esiste solo l'export dei dati dell'account/workspace in JSON (VERIFICATO). Se il builder mostri file o codice è IGNOTO (serve il tuo accesso).

### Nota di trasparenza (clean room)
Per identificare lo stack ho letto, in forma statica e minificata, parte del documento di anteprima pubblico (come farebbe «visualizza sorgente»), prima di leggere i Template Terms. **Ho cancellato le copie locali e non uso né riproduco nulla di quel codice.** Le osservazioni sono state ridotte a tecniche generiche e comportamenti visibili a qualsiasi utente. Il piano sotto non dipende da nessun dettaglio interno del template; se vuoi la massima prudenza, considera tutto ciò che segue come «ispirato a ciò che si vede nell'anteprima».

## 3. Cosa si può dire dell'architettura (solo livello pubblico/generico)
- **Osservabile dall'utente:** tre livelli di camera (panoramica → settore → posto), hover con tag prezzo/liberi, volo di camera continuo, vista «siediti e guarda intorno», carrello con limite posti, salvato nel browser, tastiera (frecce tra i posti), pinch/drag su touch. Look: notte, bloom marcato, nebbia atmosferica, molte luci puntiformi, grading freddo-azzurro con accenti caldi.
- **Inferenze di tecnica (comuni, non proprietarie):** posti istanziati con due livelli di dettaglio per distanza; picking CPU in spazio-schermo nel settore attivo e per settore dalla panoramica; luce con mappe pre-calcolate più bloom/nebbia. Nessuna di queste richiede il loro codice.
- **Non emerso/IGNOTO:** numero reale di posti, pesi, prestazioni su telefono, esistenza di accessibilità alternativa.
- Differenza chiave: il loro è uno stadio fittizio ottimizzato per la scena; il nostro ha geometria e inventario reali (15.512 ID). Il confronto «qualità» sarà quindi di art direction e UX, non di asset.

## 4. Cosa deve aprire il proprietario nel browser (solo lettura, zero crediti)
1. Apri https://devassistant.io/marketplace/floodlit, premi **Full screen** e usa la demo (hover sezione → apri → scegli posto → «See the view»), registrando lo schermo ~60 s (desktop e, se possibile, telefono). Salvalo in `private/references/next-experience/` (non pubblicato). Serve come **metro di confronto** visivo/UX, non come sorgente.
2. Con il login: **Builder › Templates › Floodlit**. Dal pannello laterale annota (screenshot): prezzo, licenza, «what it's made of», eventuali «Highlights». Se c'è una voce di licenza propria del template, copiala.
3. **Non premere «Use template»** se vuoi tenere libero l'unico progetto Free. Se decidi di premerlo: non scrivere nulla all'Agent (l'Agent addebita crediti a consumo, senza prezzo anticipato) e verifica soltanto se esiste un pannello file/codice o un pulsante Esporta/Download.
4. Invia (o chiedimi di bozzare) la richiesta di permesso scritto a support. Bozza (inglese):
> Hello — we are evaluating the free «Floodlit» stadium-ticketing template as a *design reference* for our own football-stadium 3D ticketing viewer. We do not intend to copy its code or assets. Could you confirm in writing (1) whether the template license allows using its source/techniques outside DevAssistant hosting, (2) whether a project's code/assets can be exported, and (3) the commercial-use terms of the free template? Thank you.

## 5. Piano di produzione entro il budget (Free 90 crediti; Starter solo se necessario)
**Principio:** la qualità del benchmark dipende da art direction, luce, post-processing, camera e UX. Questi si producono con Claude Code, Blender e Three.js, **a costo zero di crediti**. I crediti servono solo a produrre **asset finali riutilizzabili**.

### Fasi (il prototipo da 400 posti è la fetta verticale dell'architettura definitiva)
| Fase | Contenuto | Crediti |
|---|---|---|
| 0 | Metro di confronto: registrazione Floodlit (§4), checklist visiva/UX e metriche | 0 |
| 1 | **Nucleo definitivo** `src/next/`: archivio posti in array tipizzati (x,y,z,yaw,settore,fila,numero,stato,prezzo) dai dati reali; `InstancedMesh` a due LOD; picking spazio-schermo nel settore attivo + picking di settore dai contorni esistenti; macchina a tre stati di camera interrompibile (riuso `director.js`); carrello persistente; bottom sheet a 3 stati. Si sviluppa subito con **400 posti reali** e si collauda con **15.512 sintetici** per il budget prestazioni | 0 |
| 2 | Look notte: tone mapping, bloom a mezza risoluzione, nebbia d'altezza, anello riflettori e luci puntiformi istanziate, grading; luce pre-calcolata del bacino con Cycles (pipeline `r2-bake` esistente) | 0 |
| 3 | Asset AI finali (§6) integrati e ottimizzati (glTF-Transform/meshopt) | ≈23–28 pianificati |
| 4 | Scala a tutti i posti, LOD per settore, caricamento progressivo, soglie mobile, multi-selezione (tap cumulativo, lazo, «N posti vicini») | 0 |
| 5 | Vista dal posto fedele (ostruzione dichiarata, non spostamento dell'occhio), fallback 2D accessibile (SVG + elenco tastiera, `prefers-reduced-motion`, no WebGL2), modalità demo commerciale (evento fittizio, prezzi, disponibilità simulati, testi IT, «Concept visivo non ufficiale») | 0 |
| 6 | Collaudo: suite automatica, perf in emulazione, **test su telefoni fisici a cura del proprietario**, release candidate. Nessun deploy senza approvazione | 0 |

### Obiettivi realistici
selezione 3D diretta di ogni seggiolino; zoom progressivo continuo; transizioni interrompibili; bottom sheet; multi-selezione; carrello; look notturno con bloom/nebbia/luci; 15.512 istanze con LOD; fallback 2D accessibile; vista dal posto onesta; demo commerciale su dati simulati.
### Da dimostrare (non promesso)
parità percepita con il benchmark su uno stadio reale (geometria meno «scenografica»); luce pre-calcolata dell'intero bacino entro ≈10 MB complessivi; ≥30 fps su telefoni reali (oggi solo emulazione); qualità e coerenza di stile degli asset AI; prezzi reali e checkout (fuori ambito: demo simulata).

## 6. Generazioni pianificate (tutte finali e riutilizzabili; nessuna «di prova»)
Totale pianificato ≈ **23–28 crediti di 90** (≤ 33 con una ripetizione delle texture), riserva ≥ 57 per ripetizioni. Dettaglio e gate nel registro `CREDIT_LEDGER.md`.
- G1 panorama notturno 2:1 (cielo e bagliore della città) — Seedream 5 Lite 2K.
- G2 asfalto/parcheggio dall'alto, ripetibile — Seedream 5 Lite 2K.
- G3 cemento/acciaio ripetibile per gradinate e passerelle — Seedream 5 Lite 2K.
- G4 auto a basso numero di poligoni per parcheggi istanziati (Tripo, prop) — 13,34.
- G5 sagome di tifosi con sfondo trasparente per i posti occupati (GPT Image 2.6) — ≈4,5–9.
**Starter ($19,99, 360 crediti) NON necessario** salvo gate: si valuta solo se (a) le ripetizioni consumano la riserva, o (b) serve un asset che richiede >57 crediti residui. Pro/Agency non approvati.

## 7. Prima di generare (gate)
Privacy workspace «Privacy & data» su non condividere (conferma del proprietario) · nuovi preventivi (scadono in 30 minuti) · approvazione esplicita di ogni voce del registro · prompt generici, senza stemma, persone reali o reference private · nessun uso del website builder.
