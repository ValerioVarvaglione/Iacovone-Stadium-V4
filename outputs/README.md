# Iacovone — riferimento architettonico 3D

## Esperienza premium mobile + brand SS Taranto Calcio (branch `milestone/premium-mobile-brand-experience`)
- Interfaccia mobile-first per la scelta del settore e dei posti (foglio inferiore, mappa posti SVG, anteprima immersiva facoltativa, adattamento desktop), tema white-label (Taranto sostituibile) e caratteri OFL self-hosted. La scena 3D si carica a richiesta: la selezione dei posti funziona anche senza.
- Avvio locale (nessuna pubblicazione, nessun pagamento): **`Avvia-Iacovone-Premium-Brand.command`** (doppio clic, Terminale aperto) → `http://127.0.0.1:8768/`. Per rigenerare la build: `cd iacovone-viewer && npm run build`.
- Documentazione: [docs/PREMIUM_MOBILE_BRAND_EXPERIENCE.md](../docs/PREMIUM_MOBILE_BRAND_EXPERIENCE.md), [audit UX](../docs/COMPETITOR_UX_AUDIT.md), [audit brand](../docs/CLUB_BRAND_AUDIT.md), [font e licenze](../docs/FONT_MANIFEST.md). Test: `cd iacovone-viewer && npm test`.

## Milestone V5 — correzione spaziale e fedeltà visiva (branch `milestone/spatial-correction-visual-fidelity`)
- **Contesto urbano specchiato corretto**: Campo B, strade e isolati ora coincidono con l'OSM rispetto allo stadio (`v4-blender-source/stage1b_geo_mirror.py`). Audit e mappatura dei settori: [docs/SECTOR_ORIENTATION_AUDIT.md](../docs/SECTOR_ORIENTATION_AUDIT.md); report completo: [docs/SPATIAL_CORRECTION_VISUAL_FIDELITY_V5.md](../docs/SPATIAL_CORRECTION_VISUAL_FIDELITY_V5.md).
- Piazzale ritagliato attorno a edifici e Campo B; posti LOD0 con spessore; mosaico TARANTO più leggibile; lamiera stirata coerente con la distanza; scritta retroilluminata di notte.
- Rigenerazione del GLB: `zsh v4-blender-source/run_all.sh`. Test: `cd iacovone-viewer && npm test` (62).

## Milestone V4 — ricostruzione del sorgente Blender (branch `milestone/v4-blender-source-reconstruction`)

Avvio: **`Avvia-Iacovone-Premium.command`** (doppio clic, Terminale aperto). Il viewer carica ora **`iacovone-v4-professional-web.glb`**, esportato da **`iacovone-v4-professional.blend`**; i file V5.1 restano invariati. Pipeline: `outputs/v4-blender-source/run_all.sh` (Blender 4.5 headless + `scripts/optimize-v4.mjs`).

- Causa dei balconi e finestre sospesi: finestre/balconi/ringhiere/porte erano mesh aggregate e il filtro della V3 escludeva solo i corpi degli edifici. Ora ogni edificio è un'entità completa; 139 → 66 edifici attivi; alberi, panchine e lampioni non documentati archiviati (non esportati, non cancellati).
- Scritta, tunnel, bandierine, profondità delle reticolari e supporti dei proiettori sono nel `.blend` (proposta/placeholder dichiarati).
- Materiali professionali con baking, verifica geografica esterna e miglioramento delle facciate urbane **non fatti**: vedi [docs/V4_BLENDER_SOURCE_RECONSTRUCTION.md](../docs/V4_BLENDER_SOURCE_RECONSTRUCTION.md). Screenshot reali in `docs/v4-screenshots/`.
- Licenze: nessun nuovo asset scaricato; impronte © OpenStreetMap contributors (ODbL); texture PBR/HDRI CC0 già presenti come in `V4_VISUAL_REPORT.md`.

## Milestone V3 — fedeltà architettonica e visiva (viewer premium)

Branch `milestone/architectural-visual-fidelity-v3`. Avvio: **`Avvia-Iacovone-Premium.command`** (doppio clic, Terminale aperto). Tutte le modifiche sono **runtime Three.js**: `.blend` e GLB non sono stati modificati.

- Scritta 3D «IACOVONE STADIUM» blu (proposta, configurabile in `iacovone-viewer/src/branding.js`), mosaico **TARANTO** da colori per-posto, facciata argento in lamiera stirata, copertura ardesia, tunnel e bandierine, vegetazione e luce rinnovate, profilo ULTRA, nessuno scatto al primo volo.
- Documenti: [../docs/ARCHITECTURAL_VISUAL_FIDELITY_V3.md](../docs/ARCHITECTURAL_VISUAL_FIDELITY_V3.md) (checklist, misure, limiti), [../docs/SPATIAL_INTEGRITY_REPORT.md](../docs/SPATIAL_INTEGRITY_REPORT.md), [../docs/URBAN_REFERENCE_AUDIT.md](../docs/URBAN_REFERENCE_AUDIT.md), [../docs/VISUAL_COMPARISON_V3.md](../docs/VISUAL_COMPARISON_V3.md). Screenshot reali del viewer in `docs/v3-screenshots/`.
- Asset e licenze: nessun asset esterno scaricato in questa passata; texture e glifi sono procedurali originali. Impronte degli edifici © OpenStreetMap contributors (ODbL); HDRI/PBR CC0 delle fasi precedenti come in `V4_VISUAL_REPORT.md`; font Inter via npm.
- Limiti: profondità delle reticolari e supporti dei riflettori non migliorati (richiede sorgente Blender); facciate urbane procedurali con altezze stimate; nessuna verifica su dispositivi fisici.

## Milestone V4 — qualità visiva e quartiere

Apri **`Avvia-Iacovone-V4.command`** con doppio clic su macOS. Il launcher serve la build con HTTP locale e apre il viewer; la finestra Terminale deve restare aperta. In alternativa: `python3 iacovone-viewer/start_viewer.py` dalla cartella `outputs`. Il file `index.html` aperto con `file://` non carica il modello.

- `iacovone-v4-urban.blend`: sorgente Blender modificabile, scena 3D Jutsu revisione 18.
- `iacovone-v4-urban.glb`: export Blender originale.
- `iacovone-v4-urban-web.glb`: export per il web con tangenti MikkTSpace, usato dalla build del viewer.
- `iacovone-viewer/`: sorgenti Three.js, asset PBR CC0, HDRI e build inclusa.
- `v4-source/`: script Blender della generazione V4 e dati OSM incorporati; sequenza e limiti in `V4_VISUAL_REPORT.md`.
- `viewer-v4-hero.jpg`, `viewer-v4-campo-b.jpg`, `viewer-v4-night.jpg`, `viewer-v4-sector.jpg`, `viewer-v4-seat.jpg`: **screenshot del viewer reale**, acquisiti con la build servita in HTTP locale.
- `v4-blender-sports-verified.png`: render Blender di controllo, distinto dagli screenshot del viewer.

Leggi [V4_VISUAL_REPORT.md](V4_VISUAL_REPORT.md) per provenienza degli asset, distinzione `verified` / `estimated` / `placeholder`, verifiche PBR e misure nel browser. La superficie urbana resta entro il perimetro di 661 edifici della V4.

## Milestone V3 — stadio e contesto

La V3 è nel branch `milestone/stadium-surroundings-v3`. Conserva V1 e V2 e aggiunge il campo sportivo vicino, accessi e piazzali, edifici indicativi, strade, parcheggi, alberi e masse di sfondo. Consulta `CONTEXT_V3.md` per la distinzione `verified` / `estimated` / `placeholder` e i limiti delle reference.

- `iacovone-v3.blend`: sorgente Blender modificabile (scena 3D Jutsu, revisione 8).
- `build_iacovone_v3.py`: generatore completo per Blender 5.2, con dizionari parametrici `P` e `S`; `add_iacovone_context_v3.py` contiene la sola estensione da applicare alla scena V2.
- `iacovone-v3.glb` e `iacovone-v3-optimized.glb`: export base e asset web Meshopt.
- `iacovone-v3-field.png` e `iacovone-v3-urban.png`: viste di controllo delle due camere esterne.
- `iacovone-viewer-v3.zip`: viewer, build, sorgenti e asset. Nella cartella del viewer: `npm install`, `npm run optimize:asset`, `npm test`, `npm run dev`. Il pannello diagnostico si apre con `?debug=1` o `D`.

**Avvio con doppio clic su macOS:** apri `Avvia-Iacovone-V3.command` nella cartella `outputs`. Lo script avvia un server locale e apre il browser; lascia aperta la finestra Terminale durante l'uso. Non aprire `iacovone-viewer/index.html` con `file://`: i moduli JavaScript e il GLB richiedono HTTP. L'avvio usa la build inclusa e non richiede `npm install`.

Nel viewer, il contesto HERO/MID è visibile nella modalità esterna. Il profilo LOW nasconde le masse LOW; BOOKING e SEAT nascondono il contesto per mantenere la scena interna leggera.

## Milestone V2

La V1 rimane nei file `iacovone.blend`, `iacovone.glb`, `build_iacovone.py` e nel commit `ccaf5fb` sul branch `main`. La milestone V2 è sviluppata sul branch `milestone/performance-visual-v2`.

- `iacovone-v2.blend`: sorgente Blender V2.
- `build_iacovone_v2.py`: generatore parametrico V2; il dizionario `P` governa le dimensioni stimate.
- `iacovone-v2.glb`: export Blender non compresso.
- `iacovone-v2-optimized.glb`: export web con Meshopt e tangenti per normal map.
- `iacovone-v2-exterior.png`, `iacovone-v2-interior.png`, `iacovone-v2-seat.png`: viste di controllo. I PNG precedono soltanto l'ultima aggiunta della normal map.
- `PERFORMANCE_AUDIT.md`, `PERFORMANCE_REPORT.md`: misure e limiti del confronto.

Il viewer nella cartella `iacovone-viewer/` carica l'asset V2 ottimizzato. Da quella cartella: `npm install`, `npm run optimize:asset` per rigenerare il GLB, `npm test`, `npm run dev`. Il pannello diagnostico si attiva con `?debug=1` o premendo `D`; il selettore Qualità offre LOW, MEDIUM, HIGH, AUTO. La build si genera con `npm run build`.

## File

- `iacovone.blend`: scena Blender modificabile, revisione 3.
- `iacovone.glb`: modello portabile per il web.
- `build_iacovone.py`: generatore parametrico per Blender 5.2 (`bpy`). Modificare il dizionario `P` all'inizio per cambiare le dimensioni principali e rigenerare la scena.
- `iacovone-day.png`, `iacovone-night.png`: render di controllo dalle camere aeree.
- `iacovone-viewer/`: viewer Three.js con tre modalità e controllo giorno/notte.

## Avvio viewer

Nella cartella `iacovone-viewer` eseguire `npm install` e `npm run dev`, poi aprire l'indirizzo locale mostrato da Vite. La build di produzione si crea con `npm run build`.

## Analisi delle due foto

La vista diurna stabilisce la pianta rettangolare raccordata, la fascia metallica continua, il grande foro centrale della copertura e la disposizione concentrica delle tribune. La vista notturna mostra il tetto più scuro, la reticolare illuminata e la luce diffusa sulla facciata con accenti rossoblù. Le dimensioni qui usate sono stime di lavoro, non misure ufficiali.

## Verifica visiva

1. Prima versione: apertura troppo stretta; superfici di supporto coprivano le file; luce notturna insufficiente.
2. Seconda versione: apertura portata a 151 × 110 m stimati; gradinate rese visibili sopra le superfici di supporto.
3. Terza versione: corretta la direzione degli elementi radiali della reticolare che sporgevano dal tetto.
4. Viewer: verificati nel browser il caricamento GLB, la dissolvenza della copertura, il passaggio a un settore, la vista dal posto, il ritorno alla vista esterna e giorno/notte.

## Limiti attuali

La geometria rappresenta i volumi riconoscibili e la distribuzione cromatica generale. Le file sono fasce 3D, senza singoli seggiolini né numerazione verificata. Posizione commerciale, orientamento nominale dei settori, dimensioni e dettagli nascosti dalle foto restano indicativi. Il render notturno Blender è più scuro della facciata nella fotografia; il viewer usa un materiale emissivo dedicato per avvicinarsi alla lettura notturna. Non sono state usate le fotografie come texture.
