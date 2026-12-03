# V4 — proposta di intervento per revisione

## Obiettivo

Portare il modello V3 verso una ricostruzione verificabile dello stadio e del suo isolato, conservando `.blend`, GLB e viewer esistenti. Ogni oggetto nuovo avrà fonte, data, livello di dettaglio e stato `verified` / `estimated` / `placeholder`.

## Impostazione

1. **Riferimento spaziale.** Conservare l'origine WGS84 documentata nella [reference board](REFERENCE_BOARD_V4.md). Convertire le impronte OSM in un piano metrico locale e applicare una sola rotazione/traslazione agli assi di Blender. Tenere `latitude`, `longitude`, orientamento e scala come parametri; verificare il Campo B prima di muovere gli edifici.
2. **Scene Blender.** Derivare la V4 dalla scena V3, lasciando intatte le collection dello stadio fino alla verifica di una modifica. Sostituire il Campo B scenico con la sua impronta; ricostruire gli edifici MID dalle impronte mappate. Le altezze mancanti resteranno parametriche e stimate. Non usare dati OSM obsoleti delle vecchie tribune per riformare l'involucro nuovo.
3. **Fedeltà visiva.** Correggere il tetto, la reticolare e le sedute confrontandoli con le fotografie del 2026 e il rendering dichiarato come tale. La fascia esterna dovrà mostrare sezioni variabili e una grana di lamiera stirata, senza applicare le fotografie come texture.
4. **Viewer.** Caricare prima lo stadio; aggiungere il contesto dopo il primo frame. Condividere materiali, usare instancing e LOD; mantenere copertura e settori indipendenti e le modalità esterno, settori e posto reversibili. `IACOVONE STADIUM` sarà un layer di concept disattivabile e dichiarato non ufficiale.
5. **Controllo.** Esportare viste con stadio + Campo B e stadio + quartiere, confrontare con reference fotografiche e mappa; registrare discrepanze e correzioni. Validare GLB e fare build/test del viewer, senza assumere 324 KB come tetto.

## Decisioni da confermare

- Il master prompt V4 menzionato nel passaggio di consegne non è presente nel messaggio. Può cambiare requisiti e priorità.
- La geometria cartografica OSM è adatta a impronte e posizione; l'altezza degli edifici e lo stato finale del 2026 richiedono altre prove. Le immagini del progettista sono riferimenti di progetto, non rilievi dello stato costruito.

Questa proposta precede la modellazione. La V3 rimane disponibile nel suo branch; il branch V4 parte dal commit `c906b3d`, che contiene la V3 `c8fee8e` e la correzione successiva dell'avvio del viewer.
