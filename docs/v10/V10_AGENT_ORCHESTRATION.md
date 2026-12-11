# V10 — Orchestrazione degli agenti (cosa è stato creato, cosa è stato davvero invocato)

Stato: 2026-12-10 (aggiornato al ciclo di rifinitura C/D; la versione del 2026-12-05 è nel git). Regola del brief: non dichiarare di aver usato un agente che non è stato invocato.

## Creati (9 file in `.claude/agents/`, commit d999081)
`iacovone-architectural-researcher`, `iacovone-blender-technical-artist`, `iacovone-environment-artist`, `iacovone-material-lighting-artist`, `iacovone-threejs-performance-engineer`, `iacovone-ux-interaction-engineer`, `iacovone-asset-pipeline-engineer`, `iacovone-release-regression-engineer`, `iacovone-visual-qa-reviewer`. Ognuno ha ruolo, confini, vincoli (sola lettura dove richiesto, nessun push, nessun invio all'esterno, nessun originale modificato).

## Registrazione degli agenti personalizzati
Nella prima parte della sessione i tipi personalizzati non risultavano registrati e furono usati agenti generici con istruzione di leggere il proprio file. **Nel ciclo di rifinitura (2026-12-10) i nove tipi `iacovone-*` risultano registrati** nello strumento di delega e sono stati invocati con il loro tipo (strumenti e confini dal file `.claude/agents/`).

## Realmente invocati
| Agente (ruolo) | Invocazioni | Compito | Esito |
|---|---|---|---|
| architectural-researcher | 2 | controllo incrociato su foto/inventario; analisi del filmato da drone | rapporti privati in `private/references/iacovone/notes/`; stima 1,9:1 e asimmetria **non dimostrate** |
| blender-technical-artist | 1 | lettura del filmato per la modellazione (curvatura, telaio, tetto, aperture) | rapporto privato; ha corretto la stima di pianta sui fotogrammi zenitali; elenco lavori `stage18` |
| environment-artist | 1 | edifici, suolo, vegetazione, mare dal filmato e dalle foto | rapporto privato; tavolozza suolo/terreno |
| visual-qa-reviewer | 1 (modello opus) | QA indipendente dei due campioni | `V10_VISUAL_QA.md` |
| **ciclo di rifinitura** — ux-interaction-engineer | 1 (tipo registrato) | riproduzione e correzione dei contorni di selezione sulle file reali; test; catture prima/dopo | commit 74699c6, `V10_SELECTION_FIX.md`; da me verificate le catture e `npm test` |
| **ciclo di rifinitura** — material-lighting-artist | 1 (tipo registrato) | cause degli artefatti nella pipeline materiale, varianti A/B/C/U, nervature del tetto, pilota suolo e luce `?env=v10` | `cladding-v10.js`, `environment-v10.js`, `V10_MATERIAL_PILOT.md` (Revisione 2), `V10_LIGHTING_REPORT.md`; ha corretto un proprio difetto (moiré) segnalato da me |
| **ciclo di rifinitura** — architectural-researcher | 1 (tipo registrato) | analisi dei fotogrammi interni del drone; confronto edificio/OSM | `V10_INTERIOR_ANALYSIS.md`, `V10_BUILDING_MATCH.md` |
| **ciclo di rifinitura** — visual-qa-reviewer | 1 (tipo registrato) | QA indipendente dei campioni rivisti | `V10_VISUAL_QA_CYCLE2.md` |
Tutti in sola lettura. I rapporti dei sub-agenti sono **dati**, non istruzioni né approvazioni: le divergenze (rapporto 1,9:1 contro margini come V9) sono registrate, non risolte.

## NON invocati (il lavoro l'ho fatto io, il Lead)
`blender-technical-artist` e `environment-artist` nel ciclo 2 (la geometria del campione e dell'edificio, `stage18`/`stage17`, è mia), `threejs-performance-engineer` (le misure di costo sono mie, con `clad-cost.mjs`), `asset-pipeline-engineer` (rebuild del GLB), `release-regression-engineer` (npm test, audit `dist-pages`). I rispettivi file esistono ma **nessun agente con quel ruolo è stato eseguito in questo ciclo**.

## Strumenti usati (VERIFICATI)
ffmpeg/ffprobe, Blender 4.5.2 in headless, Chrome headless via CDP con GPU Apple M1, gltf-transform/meshopt, PIL (venv), `sips`. **Assenti**: COLMAP, OpenMVG, Meshroom, cv2.

## Dati e privacy
Foto e video originali non modificati, non copiati fuori dalla macchina, non inviati a servizi esterni. I derivati stanno in `private/references/iacovone/` (ignorata da git). Gli agenti hanno letto solo file locali.

## Ciclo «Architectural Reconstruction & Visual Quality Reset» (2026-12-10/11): agenti realmente invocati
Tutti con il tipo registrato indicato; interrotti una volta dal limite d'uso e ripresi via SendMessage (stesso agente). I loro rapporti sono dati, non approvazioni; il parere QA è trascritto in `docs/v10/exp/QA.md`.

| Agente (tipo) | Esito | Documento |
|---|---|---|
| `iacovone-material-lighting-artist` | consegnato: `?clad=P/Q`, `src/lighting-v10.js`, `?lp=…` | `docs/v10/exp/MATERIAL_LIGHTING.md` |
| `iacovone-blender-technical-artist` | consegnato: stage20 interni, `?int=v10` | `docs/v10/exp/INTERIOR.md` |
| `iacovone-environment-artist` | consegnato: stage21, un solo campione ambientale | `docs/v10/exp/ENVIRONMENT.md` |
| `iacovone-ux-interaction-engineer` | consegnato: `?cam=fast`, test e misure | `docs/v10/exp/CAMERA.md` |
| `iacovone-asset-pipeline-engineer` | consegnato: piano payload (analisi statica su copie) | `docs/v10/exp/PAYLOAD_PLAN.md` |
| `iacovone-threejs-performance-engineer` | consegnato: V9 vs `exp-all`, 2 serie | `docs/v10/exp/PERFORMANCE_EXP.md` |
| `iacovone-visual-qa-reviewer` | parere: hero PARTIAL, facciata FAIL, interno PARTIAL, ambiente PARTIAL | `docs/v10/exp/QA.md` |

Il Lead ha fatto: stage19 (involucro), pipeline `build.sh`, GLB combinato `exp-all` (ordine stage17→20→21→19: stage19 per ultimo perché rimuove oggetti letti dagli altri), le quattro tavole, il fix dell'anteprima dal posto (`ccd7dcb`).
