# V9 — Audit delle dipendenze

Principio: **nessuna libreria in più nel bundle di produzione**. Tutto ciò che V9 ha introdotto per misurare, confrontare o validare vive in `outputs/iacovone-viewer/lab/` (proprio `package.json`, proprio `node_modules`, `.gitignore` per `node_modules/` e `out/`) oppure è codice del progetto. Il test `test/v9-renderer.test.js` («isolamento») fallisce se qualcosa in `src/` importa `three/webgpu`, `three/tsl`, `@babylonjs/*`, `ktx2-encoder`, `gltf-validator` o `lab/`; `src/bench.js` (benchmark V2, solo `bench.html`) è escluso esplicitamente e nessun modulo lo importa.

## Produzione (`package.json`, invariato in V9)
| Pacchetto | Versione | Licenza | Uso |
|---|---|---|---|
| three | 0.181.2 | MIT | rendering |
| inter-ui | 4.1.1 | OFL-1.1 | font (sottoinsieme) |

Bundle di produzione (`npm run build`, 5 dic): `scene-3d` 895 kB (246 kB gzip), `index` 51,6 kB (19,6 kB gzip), CSS 29 kB. Verificato con `grep`: nessuna occorrenza di `babylon`, `WebGPURenderer`, `ktx2-encoder` nei JS di `dist-premium/assets`.

## Strumenti di build (devDependencies del progetto, invariate)
`vite` 7.3.8 (MIT) · `@gltf-transform/{core,extensions,functions,cli}` 4.5.1 (MIT) · `meshoptimizer` 1.3.0 (MIT) · `sharp` 0.35.6 (Apache-2.0, transitiva) · `mikktspace` 1.1.1 (MIT, transitiva).

## Solo laboratorio (`lab/package.json`, **non** nel bundle)
| Pacchetto | Versione | Licenza | Perché |
|---|---|---|---|
| @babylonjs/core, @babylonjs/loaders | 9.38.1 | Apache-2.0 | confronto con Babylon.js WebGPU |
| ktx2-encoder | 0.6.0 (basis_universal WASM) | MIT (basis_universal Apache-2.0) | varianti KTX2 ETC1S/UASTC (`toktx` non è installato) |
| gltf-validator | 2.0.0-dev.3.10 | Apache-2.0 | validazione Khronos del GLB |

Il laboratorio usa anche `three/webgpu` e `three/tsl` (già contenuti nel pacchetto `three` di produzione, ma non importati dal bundle).

## Vulnerabilità note
- `npm audit --omit=dev` (produzione): **0**.
- `npm audit` (tutto il progetto): 4 *moderate* (`glob`, `minimatch`) in dipendenze di sviluppo transitive di `@gltf-transform/cli`; riguardano strumenti da riga di comando usati in locale su file propri, non il codice servito. Correggerle richiede `npm audit fix --force` (aggiornamenti con rotture): **non applicato**.
- `lab/`: **0**.

## Cosa non è stato installato
`toktx`/KTX-Software (non disponibile da Homebrew su questa macchina; sostituito dall'encoder WASM). Nessun pacchetto a pagamento, nessun asset acquistato, nessun servizio esterno chiamato dal viewer (il report di debug si copia negli appunti e **non viene inviato**).
