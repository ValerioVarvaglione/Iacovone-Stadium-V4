# V7 — Fotorealismo, technical art e luce (report)

Branch `milestone/v7-photorealism-technical-art` (da V6). **Non pubblicato su GitHub Pages**: il sito live resta V6. Anteprima locale: `outputs/Avvia-Iacovone-V7.command`.
Pipeline Blender-first riproducibile: `outputs/v4-blender-source/run_all.sh` (≈50 s) → `iacovone-v4-professional.blend` → GLB → `scripts/optimize-v4.mjs` → `public/iacovone-v4-professional-web.glb`.

## Cosa è cambiato (per criterio di accettazione)

| Criterio | Esito | Evidenza |
|---|---|---|
| Matrice di visibilità semantica | 13 categorie scritte in Blender (`v7_category`, `v7_host`), matrice esplicita per modalità, nessuna soglia di altezza; in modalità settore spariscono solo FACADE, ROOF, ROOF_TRUSSES, ROOF_ATTACHMENTS, SCOREBOARD, FLOODLIGHTS, SIGNAGE | `stage8_semantic_categories.py`, `src/visibility-matrix.js`, `test/visibility-matrix.test.js` (9 test) |
| Materiali PBR veri | colore + normal + ORM (AO/roughness/metallo) per calcestruzzo, acciaio zincato, asfalto, pavimentazione, terreno, erba; plastica dei sedili (normal); campo con atlas dedicato | `pbr/`, `stage6`, `stage10`, `test/v7-photoreal.test.js` |
| Baking realmente usato | (1) AO del campo cotta con Cycles (96 campioni) nel canale R dell'ORM; (2) AO per-vertice delle strutture cotta con raggi su BVH (`stage11`), esportata come `COLOR_0` e letta dal viewer solo come luce indiretta (`src/vertex-ao.js`) | `stage9_pitch_v7.py`, `stage11_ao_vertex_v7.py`; test: COLOR_0 presente su `STRUCT_lower_stand_body`, `ARCH_lower_rake`, `FOUND_podium_slab`, valori 0.05–1 |
| Campo più naturale | atlas 2560×1700 (23 px/m): strisce di taglio, usura delle aree, tutte le linee FIFA, fascia blu perimetrale; 15 mesh di strisce/linee archiviate (erano già raggruppate in batch); dettaglio dell'erba (Grass005) solo vicino alla camera | pilota C |
| Luce diurna | HDRI Poly Haven CC0 ruotato sull'azimut del sole, IBL via PMREM, sole direzionale con ombre morbide, ACES, fog = foschia dell'HDRI con cupola raccordata (nessuna banda all'orizzonte) | pilota A/B/C, hero |
| Notte credibile | cupola procedurale (HDRI notturni provati e scartati: alberi e orizzonte al tramonto), campo con albedo ridotto e riflettori che modellano l'erba, riempimento emisferico/lunare per strade e piazzale, nessuna zona nera | pilota D |
| Facciata e scritta | pannelli in metallo stirato con deriva tra le baie e sporco al piede; riflessi calibrati (meno specchio, meno bianco); scritta IACOVONE STADIUM a ovest, blu, 3D, non specchiata, leggibile in hero | pilota A, hero |
| Capriate | 64 baie volumetriche conservate; acciaio zincato PBR | pilota B, dettaglio capriate |
| Posti / mosaico | `instancing` e LOD invariati, ID invariati, mosaico TARANTO nel Gradinata Est inferiore intatto | vista dal posto |
| Modalità settore | struttura, tribune, posti, campo e contesto sempre visibili, nessuna geometria sospesa | `docs/v7-screenshots/cmp_02_sector_west.jpg` |
| Camera Engine / biglietteria | non toccati; test esistenti (orientamento, spatial integrity, director, inventory, seat-layout…) verdi | `node --test`: **87/87** |
| Pubblicazione | non eseguita | – |

## Dove la V7 NON è (ancora) a livello di riferimento
- **Contesto urbano**: asfalto e piazzali sono opachi e quasi uniformi a media distanza; edifici con intonaco/finestre V6 (atlanti 384 px), varianti di tinta ma ancora ripetitivi. Non ho aggiunto edifici né vegetazione.
- **Tetto**: la lamiera nervata (CorrugatedSteel009) è stata preparata ma **non applicata** (direzione radiale delle nervature non risolta); resta il materiale V6 piatto, scuro e blu-ardesia in ombra.
- **Sedili**: grana normal-map e variazione di seme; nessun modello nuovo di seduta.
- **Notte**: il piazzale è meno illuminato della V6 (asfalto opaco, niente riflessi speculari): scelta consapevole per evitare i "punti caldi" del V6.
- **Dispositivi**: nessun test su iPhone 11 / Mac M1: vedi `V7_PERFORMANCE_COMPARISON.md`.

## Screenshot prima/dopo (stessa camera)
`docs/v7-screenshots/`: `pilot_A_facade*.jpg`, `pilot_B_stands.jpg`, `pilot_C_pitch.jpg`, `pilot_D_night*.jpg` (sinistra V6, destra V7); `cmp_01_hero`, `cmp_02_sector_west`, `cmp_03_seat_view_west`, `cmp_04_night_hero`, `cmp_09_truss_detail` (V6 live vs V7); `after_06..08_mobile_*` (emulazione 390×844 @2x, solo V7).
