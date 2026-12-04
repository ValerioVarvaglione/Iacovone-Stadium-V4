# V4 — Ricostruzione del sorgente Blender

Branch `milestone/v4-blender-source-reconstruction` (baseline `1ac9fd9`). Nuovi file: `outputs/iacovone-v4-professional.blend`, `outputs/iacovone-v4-professional.glb` (export Blender), `outputs/iacovone-v4-professional-web.glb` (build per il viewer, 4,4 MB contro i 14,3 MB del vecchio GLB web). I file V5.1 (`iacovone-v5-1.blend`, GLB) **non sono stati toccati**. Pipeline riproducibile: `outputs/v4-blender-source/run_all.sh` (stage 1 urbano, stage 2 stadio, stage 3 export).

## 1. Stato di Blender MCP (verifica richiesta dal brief)
- Il processo `blender-mcp` dell'estensione Claude è in esecuzione, ma **i suoi strumenti non sono esposti in questa sessione** e la porta 9876 del componente aggiuntivo non è in ascolto (nessuna istanza di Blender aperta). Blender MCP quindi **non è stato usato**.
- Alternativa verificata: Blender 4.5.2 locale in modalità headless (`blender -b --python`). Con `bpy` ho ispezionato, modificato, salvato un nuovo `.blend` ed esportato il GLB: la ricostruzione è reale, non simulata. Il modello Blender è stato davvero modificato ed esportato.

## 2. Causa dei componenti sospesi (verificata)
Ispezione del sorgente V5.1: 1338 oggetti, 661 corpi edificio `URB_building_<id>` ma **finestre, balconi, ringhiere e porte erano 4 mesh aggregate per collection** (`URB_BATCH_BUILDINGS_NEAR/MEDIUM_*`), cioè condivise da tutti gli edifici. Il filtro runtime della V3 decideva per singolo oggetto e le mesh aggregate risultavano «zona A»: restavano accese anche quando il loro edificio veniva escluso.

Misura (ogni isola di mesh assegnata all'edificio che la porta, tolleranza 2,5 m; nessuna isola senza proprietario, quindi il sorgente era coerente e il difetto nasceva dall'esclusione):

| Origine | Finestre | Balconi | Ringhiere | Porte |
|---|---|---|---|---|
| 3 annessi obsoleti esclusi dalla V3 (dentro/contro il basamento) | 80 | 40 | 40 | 3 |
| 1 edificio fuori ring (zona C) rimasto nel batch | 5 | 0 | 0 | 1 |

Sono 169 componenti che restavano accesi nel vuoto presso il basamento (lo screenshot «prima» in `docs/v4-screenshots/04-…` li mostra come griglia di finestre e balconi sospesi). Il precedente audit spaziale controllava solo i corpi, non i componenti.

## 3. Correzione alla radice
- **Un edificio = un'entità logica.** Stage 1 ricostruisce ogni edificio come un unico oggetto con corpo, tetto, finestre, balconi, ringhiere e porte (una primitiva per materiale), con proprietà `osm_id`, `zone`, `dist_to_stadium_m`, `height_m`, `height_evidence`, `footprint_evidence`, `components`. Non esistono più mesh aggregate: nessun filtro può lasciare parti orfane.
- **Collection:** `URBAN_ACTIVE/BUILDINGS_ADJACENT` (33, ≤150 m dal perimetro dello stadio), `URBAN_ACTIVE/BUILDINGS_CONTEXT` (33, ≤230 m) e `ARCHIVE_NOT_EXPORTED` (esclusa dal view layer e dall'export, **non cancellata**): `ARCHIVE_OBSOLETE_2016_ANNEXES` (3), `ARCHIVE_OUTSIDE_ACTIVE_RING` (592), `ARCHIVE_VEGETATION_UNVERIFIED`, `ARCHIVE_STREET_FURNITURE_UNVERIFIED`. I dati originali restano intatti nel V5.1 e nel GeoJSON.
- **Ambiente compatto:** 139 → **66 edifici attivi**, scelti per distanza dal perimetro reale dello stadio, non ampliato. Il raggio è un parametro (`CONTEXT_MAX`, stage 1). Il numero è una scelta di inquadratura verificata nel giro a 360°, non una misura di fedeltà.
- **Esclusione documentata:** i 3 edifici esclusi (OSM `397710646`, `397711074`, `397711114`) hanno solo `building=yes`, `osm_timestamp` 2016-02-13 e cadono dove sorge il nuovo stadio (annessi del vecchio Iacovone): [SPATIAL_INTEGRITY_REPORT.md](SPATIAL_INTEGRITY_REPORT.md). Distanza minima degli edifici attivi dal perimetro: 17,2 m.
- **Runtime:** `urban-filter.js` ora decide per entità (tutte le primitive con lo stesso id OSM ricevono lo stesso verdetto), come rete di sicurezza e per i GLB precedenti. `main-premium.js` carica il nuovo GLB; il fallback runtime di scritta, tunnel e bandierine resta solo per modelli senza questi asset (nessuna duplicazione: se il GLB li contiene, il runtime non costruisce nulla).

## 4. Vegetazione, arredo urbano
Nei dati OSM del ritaglio (389 oggetti) **non esiste alcun `natural=tree`**, né panchine né lampioni. Gli alberi (51), le panchine (6) e i lampioni (18) erano posizioni stimate dalle fasi V3/V4, senza riscontro documentato. Sono stati **spostati nell'archivio non esportato**: la scena attiva non ha alberi, panchine o lampioni. Non ho aggiunto vegetazione né modelli: nessuna reference sulle posizioni reali. `vegetation.js` resta per un eventuale uso futuro con dati verificati. La recinzione del Campo B resta (derivata dall'impronta OSM del campo, aspetto stimato).

## 5. Modifiche al modello dello stadio (nel `.blend`, non a runtime)
| Elemento | Stato | Classe |
|---|---|---|
| Scritta 3D IACOVONE STADIUM (blu 0x1a4bd0, 10.904 triangoli) come asset separato `SIGN_IACOVONE_STADIUM` in `BRANDING_SIGN`; geometria ricavata dalla stessa costruzione procedurale e dal fit sul profilo misurato della facciata (non ridisegnata); vecchia scritta bianca `URB_brand_*` archiviata, assente dall'export | fatto | **PROPOSTA** (nome, colore, posizione) |
| Tunnel giocatori (portale a fasce rosso-blu, corridoio, luci, fondo caldo) al posto del blocco scuro `ARCH_player_tunnel_void` (archiviato) | fatto | PLACEHOLDER (posizione dal GLB, forma inventata) |
| Bandierine d'angolo | fatto | osservato (arredo standard) |
| Profondità delle reticolari: `TRUSS_V4_secondary_depth`, correnti superiore/inferiore (profondità 2,1 m), montanti e diagonali Warren su 52 stazioni, anelli | fatto | PLACEHOLDER (da reticolo visibile nelle foto pubbliche, non da disegni) |
| Supporti dei proiettori: `LIGHT_V4_floodlight_gantries` (16 portali sul bordo interno) | fatto | PLACEHOLDER (numero e posizioni sono una proposta) |
| Facciata in lamiera stirata, pilastri, basamento, ingressi, gradinate, scale, parapetti, seggiolini | **non modificati** (la lamiera resta uno shader procedurale a runtime; il resto è come nel V5.1) | — |

## 6. Materiali professionali: NON fatto, motivo
Non ho scaricato né applicato nuove texture da Poly Haven, ambientCG, CGBookcase, TextureCan: scaricare file richiede un permesso esplicito per file (nome, fonte, dimensione) che qui non è stato dato, e non ho acquistato nulla. Restano in uso le texture PBR CC0 già nel repo (asfalto, intonaco) come documentato in `outputs/V4_VISUAL_REPORT.md`, e nessun *baking* nuovo. Il requisito «materiali professionali con baking» resta **aperto**: se mi indichi i file da scaricare (con licenza verificata una per una) lo eseguo come passo successivo.

## 7. Accuratezza geografica
- Le impronte sono quelle OSM del ritaglio `iacovone-osm-context-v4.geojson` (ODbL), già nel sistema locale del modello; le altezze non sono nei dati (tag assenti) e restano **stimate**.
- **Non ho riverificato in modo indipendente la georeferenziazione del modello rispetto a ortofoto, riprese drone o cartografia regionale**: nessuna fonte di questo tipo è disponibile nel repository né è stata scaricata. È una verifica interna di coerenza (nessun edificio dentro il basamento, i 3 annessi 2016 documentati), non una validazione geografica esterna. Rimane un limite dichiarato.

## 8. Test e verifiche
- **Test automatici:** 55 su 55 (7 nuovi in `test/urban-orphans.test.js`): nessuna mesh aggregata, nessun componente fuori dall'impronta o sopra il tetto del proprio edificio, nessun edificio entro il margine dal basamento, nessun duplicato, nessun albero/panchina/lampione, un solo asset per scritta/tunnel/bandierine, ID delle file di posti identici al modello precedente, e la regressione V3 (escludere un edificio esclude tutte le sue primitive).
- **Verifica visiva reale nel browser** (Chrome, build servita): giro a 360° a 12 azimut (`docs/v4-screenshots/01-02`), 4 viste esterne, confronti prima/dopo da 6 punti, hero, settore ovest con TARANTO, mappa posti, anteprima dal posto, notte esterna e settore, tunnel, travi dal campo, mobile 390×844 e tablet 820×1180: nessun balcone o finestra sospesi, nessun edificio incompleto, nessun albero, nessuna interferenza visibile, nessun oggetto che scompare nei fotogrammi delle transizioni esterno→settore→posto→esterno (`17-transizioni…`).
- **Camera Engine non modificato:** 0 intersezioni su tutti i percorsi di `scripts/camera-probe` (quota occhi minima 1,18 m).
- **Prestazioni** (costo di rendering sincrono, stessa macchina, `window.__iacovone.bench`, 20 frame): esterno 5,0 ms (prima 5,1), settore 5,1 ms (5,6), posto 7,3 ms (6,8) a dpr 1; a dpr 2: 10,4/13,5/15,2 ms (11,1/14,0/14,7). Chiamate di disegno: esterno 95 (109), settore 64 (72), posto 78 (84). Triangoli: esterno 160 k (221 k), settore 272 k (339 k), posto 622 k (666 k). **Limite:** in questa sessione Chrome headless era limitato a 30 Hz anche per la build precedente (stesso risultato su entrambe), quindi i fotogrammi al secondo non sono confrontabili con i 60 fps misurati nella V3; i valori in ms sono il confronto valido. Nessuna misura su dispositivi fisici.

## 9. Export e compressione
Il GLB web usa Meshopt **senza quantizzazione delle posizioni** (`scripts/optimize-v4.mjs`): una prova con quantizzazione (`gltf-transform meshopt`) ha azzerato i vertici della fusione urbana a runtime e avrebbe falsato la proiezione UV della facciata; il viewer legge posizioni float32 in metri. KTX2 non applicato (nessuna nuova texture esterna). Scene bounds invariati (errore 0 m).

## 10. Checklist di accettazione (criteri del brief)
| Criterio | Stato |
|---|---|
| Nessun componente sospeso visibile | ✅ verificato (test + 12 azimut + 6 prima/dopo) |
| Nessuna interferenza urbana ingiustificata | ✅ distanza minima 17,2 m; 3 annessi 2016 documentati |
| Vegetazione non distribuita arbitrariamente | ✅ rimossa (nessun dato la conferma) |
| Sorgente Blender realmente modificato ed esportato | ✅ `.blend` e GLB nuovi |
| Il viewer non usa più il vecchio GLB | ✅ carica `iacovone-v4-professional-web.glb` |
| Miglioramento grafico visibile | ✅ rimozione dei componenti sospesi, edifici completi, tunnel, profondità delle travi (visibile ma moderato) |
| Materiali professionali, baking | ✗ **non fatto** (vedi §6) |
| Georeferenziazione verificata con fonti esterne | ✗ **non fatto** (vedi §7) |
| Facciate/balconi degli edifici migliorati | ✗ **non fatto** (restano procedurali, altezze stimate) |
| Blender MCP | ✗ non utilizzabile in questa sessione, sostituito da `bpy` headless |
| Pubblicazione su GitHub Pages | in attesa della tua approvazione (non pubblicato) |

## 11. Per ripubblicare dopo l'approvazione
`npm run build` produce `dist-premium` (con il nuovo GLB); per Pages: `npx vite build --base ./ --outDir dist-pages`, rimuovere i file non necessari come in `scripts/prune-premium.mjs`, e aggiornare il branch `gh-pages`.
