# Iacovone — rapporto V1 / V2

3 dicembre 2026. La V1 è conservata nel commit `ccaf5fb` sul branch `main`; la V2 è nel branch `milestone/performance-visual-v2`. I file V1 non sono stati sovrascritti.

## Metodo

Due esecuzioni isolate, una scheda 3D alla volta, nello stesso browser integrato Codex: viewport 1280 × 800, DPR 1, DAY, vista esterna, stessa posizione iniziale della camera e orbita attiva. La V2 usa il profilo LOW per allineare il DPR della V1. FPS e frame time sono ricavati dagli ultimi 120 intervalli di `requestAnimationFrame`; CPU time include il loop JavaScript e `renderer.render`. Le schede concorrenti hanno prodotto valori molto variabili (circa 25–43 FPS) e non sono usate per il confronto. Il browser del test non è il Mac M1 dell'utente; il raggiungimento del target sul dispositivo di riferimento resta da verificare.

| Metrica | V1 | V2 | Esito |
|---|---:|---:|---|
| GLB caricato dal viewer | 755.140 B | 283.948 B | −62,4% |
| Mesh nel GLB | 276 | 68 | −75,4% |
| Primitive nel GLB | 363 | 155 | −57,3% |
| Triangoli nel GLB | 8.796 | 8.252 | −6,2% |
| Materiali | 13 | 17 | +4 per dettagli/materiali V2 |
| Texture nel GLB | 0 | 1, normal procedurale 64 × 64 | +1 |
| Luci nel GLB | 22 | 2 | −20; il viewer V2 gestisce il rig attivo |
| Draw call esterne DAY | 363 | 156 | −57,0% |
| Triangoli renderizzati esterni DAY | 8.796 | 9.364 | +6,5%, inclusi nuovi dettagli |
| Geometrie in Three.js | 363 | 147 | −59,5% |
| Texture in Three.js | 1 | 3 | include mappa ambiente e risorse renderer |
| FPS campione isolato | 54,1 | 59,3 | +9,6% |
| Frame interval medio | 18,47 ms | 16,86 ms | −8,7% |
| Frame interval p95 | 24,9 ms | 18,9 ms | −24,1% |
| CPU frame medio | 1,92 ms | 1,17 ms | −39,0% |
| Callback GLB dalla partenza JS | 58,7 ms | 164 ms | più lento in V2; decodifica Meshopt e setup iniziale |
| Prima immagine con modello | non rilevata in V1 | 657 ms nel campione V2 | confronto non disponibile |
| GPU frame time | non disponibile | non disponibile | timer query non esposta |
| Memoria GPU | non disponibile | non disponibile | nessuna API affidabile nel test |

Il dato FPS è un campione di esecuzione, non una garanzia stabile. La riduzione delle draw call e dei byte dell'asset è strutturale; il guadagno FPS dipende anche da scheduling del browser e macchina. Il caricamento GLB misurato è peggiorato nella V2 e richiede un ulteriore intervento se la latenza iniziale è prioritaria. Il primo asset resta molto sotto il budget indicativo di 5 MB.

## Cambiamenti implementati

- Truss unificato in Blender da 169 membri a una mesh statica; copertura e facciata restano separate per la dissolvenza.
- Colonne ripetute con `InstancedMesh` (18 istanze); sei gruppi statici compatibili sono batched. Le 29 fasce delle gradinate restano distinte per colore e selezione.
- 15.512 posizioni indicative con ID deterministico e mappatura `instanceId → seatId`; `InstancedMesh` per scocca dei posti e schienali vicini nel livello SEAT.
- LOD OVERVIEW (nessuna seduta individuale), SECTOR (sedute istanziate), SEAT (dettaglio delle sedute vicine). LOW riduce le sedute renderizzate; le coordinate degli ID restano identiche.
- Pipeline riproducibile `dedup → prune → weld → tangents → meshopt`, con quantizzazione della geometria e controlli automatici su nodi protetti, bounds, file delle gradinate e matrici camera. Differenza massima misurata: scena 0,00284 m, gradinate 0,00697 m, camere 0.
- Normal map originale procedurale, riflessioni ambientali procedurali, tone mapping ACES, due luci base diurne e accenti notturni gestiti dal viewer. Il GLB V2 esporta due luci residue, disattivate quando il viewer lo carica.
- Profili LOW, MEDIUM, HIGH, AUTO. AUTO parte dal dispositivo e può abbassare il profilo quando il p95 degli intervalli supera 38 ms; il rendering si arresta a scena immobile. Il pannello `?debug=1` mostra metriche ogni 750 ms senza React.
- Traiettoria camera tridimensionale interrompibile, dissolvenza della copertura e selezione di settore/posto verificate nel browser. Nessun errore console nella verifica finale.

`gltf-transform validate` sul GLB finale: zero errori. Resta un'informazione del validator su `EXT_meshopt_compression`, estensione che il validator non controlla; il viewer la decodifica con MeshoptDecoder. Build Vite e 2 test degli ID/coordinate sedute superati. Il bundle JavaScript minificato è 652 KB e produce l'avviso Vite per chunk oltre 500 KB: è un margine di ottimizzazione ancora aperto.

## Verifica architettonica

Le viste V1 e V2 seguenti usano la stessa camera Blender `CAM_day_aerial` e lo stesso rapporto 16:10. La V2 ha in più basamento/asfalto, vetrata incassata, corrimano, tunnel, panchine, schermo e reti. Il tetto continuo e il foro rettangolare raccordato restano riconoscibili. Le immagini V2 sono state renderizzate alla revisione Blender precedente all'aggiunta della normal map; geometria e camera sono identiche al file finale.

| V1 — esterno aereo | V2 — esterno aereo |
|---|---|
| ![V1](../outputs/iacovone-day.png) | ![V2](../outputs/iacovone-v2-exterior.png) |

![V2, vista interna generale](../outputs/iacovone-v2-interior.png)

![V2, vista all'altezza dello spettatore](../outputs/iacovone-v2-seat.png)

**Scarti ancora visibili rispetto alle fotografie:** le superfici della copertura e della facciata sono troppo uniformi; il profilo della copertura e la sua struttura secondaria non sono verificabili con precisione dalle due immagini. Le gradinate nei render Blender appaiono ancora come bande continue, mentre i seggiolini singoli compaiono nel viewer web. Basamento, corridoi e vomitori hanno dettaglio indicativo; contesto urbano e illuminazione notturna fotografica non sono ricostruiti. La vista dal posto Blender mostra un'inquadratura plausibile ma non una numerazione ufficiale. Le dimensioni restano parametri stimati dalle foto, non quote ufficiali.

Il risultato è una base più efficiente e più dettagliata della V1, ma la fedeltà architettonica e il realismo dei render Blender non hanno ancora raggiunto il livello delle fotografie. Una successiva passata di modellazione va guidata da rilievi o tavole architettoniche, se disponibili, e da una verifica sul Mac M1 indicato.
