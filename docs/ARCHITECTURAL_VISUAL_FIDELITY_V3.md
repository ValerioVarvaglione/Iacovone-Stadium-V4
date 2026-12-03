# Fedeltà architettonica e visiva — passata V3

Branch `milestone/architectural-visual-fidelity-v3`. Tutte le modifiche sono **runtime Three.js** (nel viewer); il file `.blend` e il GLB esportato **non sono stati modificati né ri-esportati** (vedi «Blender»). Screenshot reali del viewer in `docs/v3-screenshots/`; confronti in [VISUAL_COMPARISON_V3.md](VISUAL_COMPARISON_V3.md).

## Cosa è cambiato, per checkpoint
| Checkpoint | Intervento | Dove | Prova |
|---|---|---|---|
| A | Recupero, branch, inventario strumenti | — | commit `2bd32f1` e precedenti |
| B | Zona di esclusione, zone urbane A/B/C (661 → 139 edifici attivi), audit e test | `urban-policy.js`, `urban-filter.js`, [SPATIAL_INTEGRITY_REPORT.md](SPATIAL_INTEGRITY_REPORT.md) | test `spatial-integrity` |
| C | Scritta 3D «IACOVONE STADIUM» blu reale, lato est, 88 m (≈59 % della parte rettilinea di 150 m), spessore 0,8 m con smusso, piano adattato al profilo misurato della facciata; scritta GLB `URB_brand_*` (sottile, bianca, specchiata) rimossa dal grafo di scena; hero più vicino all'asse della facciata; terreno che sfuma nella foschia prima del bordo | `branding.js`, `signage.js`, `main-premium.js` | screenshot 01–03, 14, 16; test `signage` |
| D | Mosaico **TARANTO** da colori per-istanza dei posti (lettere blu, contorno bianco, campo rosso, interruzioni alle scale); colore dei posti a chiazze rosso/blu; ID dei posti invariati | `seat-paint.js`, `seats.js`, `branding.js` | screenshot 08, 09, 15, 17; test `seat-paint` |
| E | Facciata argento in lamiera stirata (mappe colore/rugosità/normale/alpha procedurali), copertura grigio ardesia, tunnel dei giocatori ricostruito, bandierine d'angolo, posti disegnati anche dall'esterno (LOD2 a 4 triangoli) | `expanded-metal.js`, `stadium-details.js`, `seat-geometry.js` | screenshot 02, 06, 07, 12, 13 |
| F | Chiome degli alberi a ciuffi irregolari (non più icosaedri a 20 facce), terreno in terra battuta mediterranea, asfalto non più violaceo | `vegetation.js`, `main-premium.js` | screenshot 05, 04; [URBAN_REFERENCE_AUDIT.md](URBAN_REFERENCE_AUDIT.md) |
| G | Luce diurna calda, notte «blu» con alone caldo (via il rosso neon), prato giallo-verde più chiaro, riflettori sotto il piano di copertura | `main-premium.js`, `sky.js` | screenshot 01 vs 14 |
| H | Profilo ULTRA (dpr 2,5, ombre 4096); precompilazione delle varianti trasparenti di tetto/facciata/scritta: **scattino del primo volo eliminato** | `main-premium.js` | misure sotto |
| I | Test (48), screenshot, confronti, questo documento, build | — | — |

## Blender
- Blender 4.5.2 è installato (`/Applications/Blender.app`); sorgenti esistenti: `outputs/v5-1-source/build_stadium_v5_1.py`, `iacovone-v5-1.blend`, GLB esportati.
- **Non usato** in questa passata, per due motivi dichiarati: (1) le correzioni prioritarie (scritta, materiali, mosaico, luce, urbano) erano eseguibili e verificabili nel viewer; (2) il viewer non deve dipendere da servizi remoti e non sono stati usati strumenti cloud/a pagamento (Blender MCP / generazione 3D remota non utilizzati).
- **Modifiche sorgente bloccate (non fatte):** profondità delle reticolari spaziali, travi secondarie e supporti dei proiettori; sottofaccia della copertura; tunnel modellato nel `.blend`; geometria modulare vera della facciata. Il tunnel, le bandierine, la scritta e il mosaico sono quindi **aggiunte runtime**, non parte dell'asset esportato.
- Nessuna libreria di asset esterna (Poly Haven, ambientCG…) è stata scaricata o applicata in questa passata: tutte le texture nuove sono procedurali e originali. Stato asset: nessuno `DOWNLOADED`/`APPLIED`/`EXPORTED`; HDRI Poly Haven CC0 e texture PBR delle fasi precedenti restano come documentato in `outputs/V4_VISUAL_REPORT.md`.

## Classificazione dei contenuti
| Elemento | Classe |
|---|---|
| Testo, colore, posizione e lato della scritta esterna | **PROPOSTA** (concept configurabile in `branding.js`; non è segnaletica ufficiale) |
| Lettere procedurali della scritta | **ORIGINALI** (nessun font di terzi) |
| Mosaico TARANTO e colori rossoblù | **OSSERVATO** in un fotogramma pubblico (la reference B non è salvata nel repo: era allegata alla richiesta) e ricostruito a mano; dimensioni, posizione (tribuna ovest, anello inferiore) e risoluzione dei pixel **STIMATE** |
| Facciata in lamiera stirata argento | **OSSERVATO** (descrizione Cecchetto&Associati / Gaballo) per materiale e colore; passo del reticolo, rugosità e rilievo **STIMATI** |
| Copertura grigio ardesia | **OSSERVATO** nelle reference; tinta **STIMATA** |
| Tunnel dei giocatori | **PLACEHOLDER** credibile (posizione dal GLB, forma inventata) |
| Impronte degli edifici | **VERIFICATE** (OSM); altezze e facciate **STIMATE**/**PLACEHOLDER** |
| Vegetazione | **PLACEHOLDER** (posizioni dal GLB, forma e colori procedurali) |

## Misure (Chrome headless con GPU reale M1, 1440×900, 60 Hz)
| Fase | fps | p95 | max frame | triangoli | draw call |
|---|---|---|---|---|---|
| esterno fermo | 60 | 16,7 ms | 16,8 ms | 221 k | 109 |
| volo esterno→settore | 59,7 | 16,8 ms | 33,2 ms | 339 k | 82 |
| settore fermo | 60 | 16,7 ms | 16,8 ms | 339 k | 82 |
| volo settore→posto | 60 | 16,7 ms | 16,8 ms | 692 k | 93 |
| posto fermo | 60 | 16,8 ms | 16,8 ms | 685 k | 89 |
| volo posto→esterno | 60 | 16,8 ms | 16,8 ms | 221 k | 109 |

- Primo volo: prima della precompilazione delle varianti trasparenti si misuravano scatti di 117 ms (fino a 633 ms in una prova a freddo); ora nessun fotogramma supera 40 ms e non si compilano programmi durante il volo.
- Esterno: 194 → 109 draw call (le lastre di fila sono nascoste), triangoli 106 k → 221 k (posti LOD2 a 4 triangoli su tutto l'anello).
- Camera Engine **non modificato**: 0 intersezioni sui 160 campioni di ogni percorso, 20/20 viste dal posto libere, quota occhi 1,18 m.
- **Limiti:** misure su un solo Mac (M1) in headless, senza input reale; nessun dispositivo mobile/tablet fisico verificato (solo emulazione di viewport 390×844 e 820×1180); KTX2 valutato ma non applicato (le texture nuove sono canvas procedurali, nessuna immagine esterna da comprimere); rendering ibrido e WebGPU invariati (laboratorio sperimentale conservato, non rieseguito in questa passata).

## Profili
LOW (dpr 1, ombre off, metà dei posti **ma mosaico completo**, esterno con lastre piatte), MEDIUM (dpr 1,5, posti sull'intero anello anche dall'esterno), HIGH (dpr 2), **ULTRA** (dpr 2,5, ombre 4096). La scritta 3D è presente in tutti i profili.

## Checklist di accettazione (derivata dai requisiti del brief; spunta solo con prova)
| # | Requisito | Stato | Prova |
|---|---|---|---|
| 1 | Scritta 3D blu bold, non specchiata, solo sul lato corretto | ✅ | screenshot 01–03; test `signage` (verso, profondità, distanza dalla facciata) |
| 2 | Leggibile dal primo fotogramma senza zoom | ✅ desktop, tablet, mobile | 01, 16, 16b |
| 3 | Giorno/notte | ✅ | 01, 14 |
| 4 | Verifica z-fighting e LOD della scritta | ◐ ispezione visiva da più angoli, nessun sfarfallio osservato; nessuna verifica automatica | 02, 03 |
| 5 | Nessun edificio sovrapposto allo stadio | ✅ | test `spatial-integrity` |
| 6 | Contesto urbano ridotto (A/B/C) | ✅ 661 → 139 | `window.__urban.report` |
| 7 | Facciata argento in lamiera stirata, non plastica bianca | ✅ (procedurale) | 02, 07 |
| 8 | Base aperta con pilastri | ✅ preservata dall'asset | 06 |
| 9 | Copertura e struttura d'acciaio dense, con profondità | ◐ colore e riflessi corretti; **profondità delle reticolari non migliorata** (richiede sorgente Blender) | 12 |
| 10 | Mosaico TARANTO da posti reali, ID invariati | ✅ | 08, 09, 15; test `seat-paint` |
| 11 | Branding parametrico | ✅ `branding.js` | — |
| 12 | Colore posti indipendente da disponibilità/selezione | ✅ | test; 17 (mappa posti colorata per disponibilità sopra gli stessi posti) |
| 13 | Posti realistici a 3 LOD | ✅ (fase precedente, verificati) | 10 |
| 14 | Gradinate: gradini, scale, corridoi, parapetti, fasce | ✅ (fase precedente) | 11 |
| 15 | Tunnel credibile | ◐ portale e corridoio illuminato runtime; non nel `.blend` | 13 |
| 16 | Dettagli sportivi (porte, reti, bandierine, panchine) | ◐ porte/reti/panchine già presenti, **bandierine aggiunte**; schermi LED non aggiunti | 09 |
| 17 | Prato più chiaro e naturale | ◐ più chiaro e giallo-verde; confronto con la reference B solo visivo (immagine non nel repo) | 09 |
| 18 | Vegetazione non a sfera | ✅ | 05 |
| 19 | Luce diurna e notturna naturali | ✅ (neon rosso rimosso) | 01 vs 14 |
| 20 | Hero cinematografico, safe area UI, nessun bordo di scena | ✅ desktop/tablet/mobile | 01, 16, 16b |
| 21 | Camera Engine non riscritto, nessuna regressione | ✅ | percorsi e viste dal posto |
| 22 | Profili LOW/MEDIUM/HIGH/ULTRA | ✅ | LOW verificato con mosaico completo |
| 23 | Scatto del primo volo | ✅ eliminato | misure |
| 24 | Librerie di asset professionali (CC0) | ✗ **non fatto**: nessun download in questa passata | — |
| 25 | Pipeline alto→basso poligono, facciata modulare vera | ✗ **non fatto** (richiede Blender) | — |
| 26 | Test, documenti, commit intermedi | ✅ 48 test; documenti; commit per checkpoint | `git log` |

## Limiti dichiarati
- La reference B (interno Studio 100 con TARANTO) era allegata alla richiesta ma non è nel repo: il confronto del prato e del mosaico con essa è descrittivo, non una sovrapposizione. Anche la reference A non è nel repo; per l'esterno il confronto usa il rendering del progettista (`work/v4-research/cecchetto-2026.jpeg`, etichettato come **rendering**).
- Il mosaico a pixel di 2 m con contorno bianco di un posto si legge bene da sezione frontale (08, 09), meno dalle viste oblique (parte delle lettere si fonde col contorno).
- Il contesto urbano resta volumetrico: facciate procedurali, nessuna foto per edificio (vedi audit urbano).
- Nessuna verifica su GPU diverse dalla M1, né su browser diversi da Chrome.
