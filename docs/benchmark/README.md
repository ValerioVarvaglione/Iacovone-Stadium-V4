# Benchmark grafico isolato (fase 4)

Pagina isolata `outputs/iacovone-viewer/bench.html` (solo sviluppo, non nella build di produzione) + `src/bench.js`.
Stessi asset (GLB V5.1 + sedili istanziati), stessa porzione di stadio (senza quartiere), stesse tre inquadrature, stesse luci (emisferica + sole con ombre 2048), stessa tela 1280×720 @1×. Eseguito con `scripts/bench/run-bench.mjs`.

| | Renderer |
|---|---|
| **A** | WebGLRenderer — pipeline attuale |
| **B** | WebGLRenderer + GTAO (ambient occlusion di `three/addons`, equivalente a N8AO senza nuove dipendenze) |
| **C** | `WebGPURenderer` di Three.js 0.181 |

Hardware: Apple M1 (Chrome headless, GPU reale via ANGLE/Metal; WebGPU effettivo, `backend: webgpu`). 90 fotogrammi misurati per inquadratura dopo 20 di riscaldamento; "throughput" = render consecutivi con sincronizzazione GPU dopo ciascuno (il valore con rAF è bloccato a 60 Hz e non discrimina).

## Risultati (mediana ms/frame; ultima esecuzione, con i sedili LOD della fase 5)
| Modo | Panoramica | Settore | Posto | Draw call | Triangoli |
|---|---|---|---|---|---|
| A WebGL | 8,9 ms (113 fps) | 8,0 ms (124) | 9,2 ms (110) | ~160 | 625 k |
| B WebGL + GTAO | 14,2 ms (71) | 14,3 ms (70) | 15,8 ms (63) | ~330 | 1,25 M |
| C WebGPU | 6,9 ms (147) | 8,6 ms (117) | 8,1 ms (123) | ~165 | 625 k |

Prima esecuzione (sedili a parallelepipedo, 408 k triangoli), conservata in `results-box-seats.json`: A 7,2–8,1 ms, B 12,6–15,1 ms, C 5,6–7,4 ms. Il rapporto fra i tre modi è rimasto lo stesso: WebGPU ~20–30% più veloce di WebGL, GTAO +60–90%. (Nel benchmark tutti i sedili usano il livello LOD1 perché non c'è un punto di vista di riferimento; nel viewer i livelli dipendono dalla distanza.)

I tempi di caricamento in `results.json` (GLB in cache locale, 0,35–0,9 s) non rappresentano un primo caricamento via rete. I valori di memoria JS (`jsHeapMB`) in `results.json` sono rumorosi (GC) e la memoria GPU non è leggibile: **non** usarli come confronto.

## Qualità visiva
- **A vs C**: immagini sostanzialmente identiche (stesse luci/materiali convertiti automaticamente in NodeMaterial).
- **B**: l'AO aggiunge un leggero scurimento tra sedile/gradino e sotto le sedute, visibile solo da vicino. Su sedili a parallelepipedo l'effetto è modesto e non giustifica da solo +5–7 ms (+60–90%) e il raddoppio delle draw call (pre-pass delle normali). Con sedili e gradinate più dettagliati (fase 5) il guadagno visivo atteso è maggiore; non è stato misurato.
- Nessun post-processing è usato per mascherare geometria debole.

## Compatibilità e integrazione
| | A | B | C |
|---|---|---|---|
| Compatibilità browser | tutti | tutti i WebGL2 | WebGPU: Chrome/Edge recenti; Safari/Firefox variabili → serve fallback WebGL2 (il renderer lo offre) |
| Integrazione | già in produzione | media: EffectComposer, MSAA a parte, trasparenze/fade del tetto da riverificare | **alta**: `ShaderMaterial` del cielo e le `onBeforeCompile` (ammorbidimento terreno, prossime maschere dei sedili) non sono portabili e vanno riscritti in TSL; GTAO su WebGPU richiede il nodo TSL dedicato |

## Decisione
- **Produzione resta su A (WebGL).** WebGPU in questa scena è ~25–30% più veloce sul M1, ma l'headroom di A è già ampio (≥ 120 fps di throughput) e il costo di migrazione degli shader personalizzati non è giustificato. **Non si dichiara WebGPU "superiore"**: il vantaggio è misurato solo su questo hardware, in questa scena semplificata (senza cielo/IBL/quartiere).
- **B come profilo opzionale futuro** (HIGH) da rivalutare dopo la fase 5, non attivo ora.
- **PlayCanvas**: nessun limite concreto emerso → non valutato (come da brief).
- **N8AO / postprocessing**: analizzati (licenze ISC/Zlib, `postprocessing` richiede three < 0.188), **non installati**: l'installazione npm è stata bloccata dall'ambiente e il GTAO integrato in Three.js basta per il confronto.

## Limiti
Scena del benchmark con illuminazione semplificata (niente IBL/cielo procedurale/nebbia dinamica del viewer); singola macchina; nessun test su GPU integrate Intel, Windows o telefoni.
