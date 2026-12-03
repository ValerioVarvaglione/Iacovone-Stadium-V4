# Benchmark grafico isolato (fase 4)

Pagina isolata `outputs/iacovone-viewer/bench.html` (solo sviluppo, non nella build di produzione) + `src/bench.js`.
Stessi asset (GLB V5.1 + sedili istanziati), stessa porzione di stadio (senza quartiere), stesse tre inquadrature, stesse luci (emisferica + sole con ombre 2048), stessa tela 1280×720 @1×. Eseguito con `scripts/bench/run-bench.mjs`.

| | Renderer |
|---|---|
| **A** | WebGLRenderer — pipeline attuale |
| **B** | WebGLRenderer + GTAO (ambient occlusion di `three/addons`, equivalente a N8AO senza nuove dipendenze) |
| **C** | `WebGPURenderer` di Three.js 0.181 |

Hardware: Apple M1 (Chrome headless, GPU reale via ANGLE/Metal; WebGPU effettivo, `backend: webgpu`). 90 fotogrammi misurati per inquadratura dopo 20 di riscaldamento; "throughput" = render consecutivi con sincronizzazione GPU dopo ciascuno (il valore con rAF è bloccato a 60 Hz e non discrimina).

## Risultati (mediana ms/frame, ultima esecuzione; due esecuzioni differiscono ≤ 10%)
| Modo | Panoramica | Settore | Posto | Draw call | Triangoli | Caricamento pronto* |
|---|---|---|---|---|---|---|
| A WebGL | 8,0 ms (126 fps) | 7,2 ms (137) | 8,1 ms (130) | ~160 | 408 k | ~0,35 s |
| B WebGL + GTAO | 12,6 ms (79) | 13,6 ms (74) | 15,1 ms (66) | ~330 | 815 k | ~0,38 s |
| C WebGPU | 5,6 ms (183) | 6,5 ms (158) | 7,4 ms (137) | ~165 | 408 k | ~0,41 s |

\*Dopo GLB in cache locale; non rappresenta un primo caricamento via rete. I valori di memoria JS (`jsHeapMB`) in `results.json` sono rumorosi (GC) e la memoria GPU non è leggibile: **non** usarli come confronto.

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
