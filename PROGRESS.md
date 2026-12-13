# PROGRESS.md — cronologia del progetto

Ultimo aggiornamento: 2026-12-05 (chiusura V9). Stato attuale e ripresa: `HANDOVER.md`. Prossimi passi: `ROADMAP.md`. Ogni riga rimanda al documento che contiene prove e numeri.

## Milestone completate (dalla più recente)
| Milestone | Ramo / riferimento | Esito | Documento |
|---|---|---|---|
| **V10 R3 — URL pulito, 3D mobile, camera, tabelloni (PUBBLICATA come preview sperimentale)** | stesso ramo V10 | Online dopo approvazione del proprietario (2026-12-12): URL pulito + release-config, recupero 3D e diagnostica, camera Smooth, 2 tabelloni da video (34 sedute non vendibili, ID invariati), panchine a ovest, fix visuale ultime file, GLB 7,45 MB. Rimandati per crediti: misure PERF, shader, caricamento progressivo, consolidamento rami. 218/219 test. | `HANDOVER.md`, `docs/v10/r3/` |
| **Checkpoint baseline R3 + avvio «Next Experience»** | stesso ramo | 2026-12-13: tag `v10-r3-preview`/`pages-v10-r3` (recupero senza force push); criticità residue registrate (ultime due file, sedute nei tabelloni, nessun test su telefono fisico); DevAssistant MCP registrato (`--scope user`), in attesa di login OAuth. Nessuna modifica al modello né al sito. | `HANDOVER.md` |
| **V10 — ricostruzione fotografica e vetrina commerciale (IN CORSO)** | `milestone/v10-photographic-commercial-showcase` | Fermata al checkpoint dei campioni: inventario e audit delle reference (12 foto + 2 video, priorità al drone), 3 varianti di rivestimento (`?clad=`), 1 edificio fotografico (stage17), 9 agenti, anteprima LAN. Non pubblicata. 153/153 test. | `docs/v10/` |
| **V9 — grafica avanzata, prestazioni, ambiente, intro cinematografica, pubblicazione** | `milestone/v9-advanced-graphics-performance`, tag `v9-baseline-premium-mobile` (7b49ba5, inizio) e `v9-stable` (fine) | Suolo e strade ricostruiti alla radice, 8 edifici professionali (pilota + 7), 18 strutture piccole, hero con solver, intro di 3,8 s/3,0 s, governor qualità, render a richiesta verificato, memoria senza crescita, giorno/notte senza salto, GLB valido (0 errori Khronos). WebGPU/Babylon/KTX2 valutati e **non adottati**. Pubblicata su GitHub Pages (prima con stemma neutro, poi con stemma ufficiale su scelta esplicita del proprietario). 153/153 test. | `docs/V9_ADVANCED_GRAPHICS_REPORT.md`, `V9_CINEMATIC_INTRO.md`, `V9_INTEGRATION_AND_DEPLOY.md` |
| Premium mobile + brand SS Taranto Calcio | `milestone/premium-mobile-brand-experience` (confluito in V9) | Flusso a 4 passi (settore → anello → area → posti), foglio inferiore mobile, mappa posti SVG, tema white-label, font OFL self-hosted, stemma ufficiale solo in preview privata (pubblicato dal proprietario il 2026-12-05 sotto sua responsabilità; ripristinato online su sua richiesta dopo una pubblicazione V9 neutra). | `docs/PREMIUM_MOBILE_BRAND_EXPERIENCE.md`, `CLUB_BRAND_AUDIT.md`, `FONT_MANIFEST.md` |
| V7 — fotorealismo e technical art | `milestone/v7-photorealism-technical-art` | Materiali PBR, luce, AO a vertice, sfondo, revisione dal vivo (marcatori spenti nella vista dal posto, tunnel ridotto, cordoli). | `docs/V7_PHOTOREALISM_REPORT.md`, `V7_LIVE_REVIEW.md` |
| V6 — orientamento e settori | `milestone/v6-professional-technical-art` | Orientamento reale e mappatura ufficiale dei settori (nord = +x, est = +z). | `docs/V6_ORIENTATION_CORRECTION.md`, `V6_SECTOR_VERIFICATION.md` |
| V5.1 — architettura dello stadio | `milestone/v5-1-stadium-architecture`, tag `v5.1-stable` | Correzione architettonica rispetto alle fotografie. | `docs/V5_1_ARCHITECTURAL_ANALYSIS.md` |
| V5 — correzione spaziale | `milestone/spatial-correction-visual-fidelity` | Contesto urbano specchiato corretto. | `docs/SPATIAL_CORRECTION_VISUAL_FIDELITY_V5.md` |
| V4 — sorgente Blender | `milestone/v4-blender-source-reconstruction` | `.blend` ricostruito, pipeline `run_all.sh`, 139 → 66 edifici attivi. | `docs/V4_BLENDER_SOURCE_RECONSTRUCTION.md` |
| V3 — fedeltà architettonica | `milestone/architectural-visual-fidelity-v3` | Scritta 3D, mosaico TARANTO, facciata in lamiera stirata. | `docs/ARCHITECTURAL_VISUAL_FIDELITY_V3.md` |
| Camera Engine, V2, preview premium | `milestone/premium-*` | Director a quaternioni, anteprima immersiva. | `docs/CAMERA_ENGINE.md`, `PREMIUM_PREVIEW.md` |

## V9 in sintesi (fasi)
1. **Misura prima di cambiare**: baseline per 10 fasi (P50/P95/P99, frame fermo, draw call, triangoli, DPR, memoria) su build locale e online. Costo del frame V9 ≈ online (+0,5…+1,9 ms), +10…17 % triangoli, +17 % payload gzip.
2. **Suolo, strade, terreno** ricostruiti (stage14/15 Blender); **pilota edificio** + 7 estensioni (stage16); strutture piccole (stage5).
3. **Pipeline asset**: quantizzazione dichiarata, validatore Khronos 400+ errori → 0; KTX2 valutato e scartato con numeri.
4. **Adattamento qualità** (LOW/MEDIUM/HIGH/ULTRA/AUTO con isteresi), **adattatore renderer**, **laboratorio** isolato; WebGL2 = WebGPU alla pari su questa scena, Babylon più lento.
5. **Hero** con solver di inquadratura verificato su 8 viewport.
6. **Fase finale** (questa chiusura): intro cinematografica (sostituisce 7 s di rotazione); correzione del salto di luminanza a tod 0,5 e della passata ombre per frame; pannello `?debug=1` completo; audit della build pubblica; documentazione di consegna (`CLAUDE/AGENTS/PROGRESS/ROADMAP/HANDOVER`); tag `v9-stable`; pubblicazione.

## Numeri di riferimento V9 (VERIFICATI su Chrome headless, Apple M1 reale; non un telefono)
- Test: 153/153. `npm audit --omit=dev`: 0 vulnerabilità.
- Build pubblica: 19 file, 15,35 MB; GLB 9.406.488 B; nessun duplicato, font solo OFL, nessun file privato.
- Intro desktop: 3806 ms, P95 17,6 ms, stadio 75 → 92 % della larghezza utile. Mobile emulato: 3007 ms, 82 → 94 %.
- Giorno/notte: scalino massimo di luminanza −4,3 (era −27); 0 passate ombre per frame; 0 nuovi programmi.
- Render a richiesta: 0 frame a camera ferma in tutti i passi; 20 cicli: 0 geometrie / texture / programmi di crescita.

## Correzioni di affermazioni precedenti
«SwiftShader» → in realtà GPU Apple M1 reale; «mobile» = emulazione; un primo giro Babylon (4 ms) era invalido; picco P99 spurio da processi concorrenti; «181 frame a riposo» = auto-rotazione dell'hero (ora rimossa). Dettagli in `docs/V9_ADVANCED_GRAPHICS_REPORT.md` §5.

## Non fatto / non dimostrato
Telefono reale; WebGPU/KTX2 in produzione; finestre illuminate di notte; cielo notturno con stelle; hero ottimale in orizzontale su telefono; nuovi edifici oltre gli 8; verifica dell'ingresso reale (orientamento aperto); autorizzazione scritta del club per lo stemma.
