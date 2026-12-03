# Audit di librerie e strumenti (3 dicembre 2026)

Regola applicata: nessuna installazione indiscriminata. Versioni e licenze lette dai registri/repository; **usato** = nel viewer, **analizzato** = valutato e non installato.

| Componente | Versione letta | Licenza | Compatibilità con three 0.181.2 | Stato | Decisione |
|---|---|---|---|---|---|
| three | 0.181.2 | MIT | — | **usato** | base del viewer |
| vite | 7.x | MIT | — | **usato** (dev/build) | invariato |
| inter-ui (Inter 4.1) | 4.1.1 | SIL OFL 1.1 | — | **usato** (font) | font self-hosted |
| meshoptimizer, @gltf-transform/* | 1.3 / 4.5 | MIT | — | **usato** (ottimizzazione GLB, devDependencies) | invariato |
| camera-controls | 3.1.2 | MIT | peer `three >= 0.126` | analizzato | non migrato: `docs/CAMERA_ENGINE.md` |
| n8ao | non registrata | ISC su npm (CC0-1.0 sul repository: incoerenza da risolvere prima di adottarlo) | richiede `postprocessing` | analizzato, **non installato** (l'installazione è stata bloccata dall'ambiente) | GTAO di three/addons come equivalente nel benchmark |
| postprocessing | 6.39.6 | Zlib | peer `three < 0.188` | analizzato, non installato | non necessario ora |
| GTAOPass/EffectComposer | in three/addons 0.181.2 | MIT | nativo | **usato solo nel benchmark** | profilo opzionale futuro |
| Three.js WebGPURenderer / TSL | in three 0.181.2 | MIT | nativo; WebGPU solo browser recenti | **usato solo nel benchmark** | non adottato (shader `onBeforeCompile` e `ShaderMaterial` non portabili) — `benchmark/README.md` |
| PlayCanvas engine | 2.24.3 | MIT | engine separato | analizzato | non valutato a fondo: nessun limite concreto emerso |
| PlayCanvas editor | — | non verificata in questa passata | — | non valutato | — |

Dipendenze aggiunte al progetto in questa fase: **nessuna** (`package.json` invariato).
