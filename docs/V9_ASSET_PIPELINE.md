# V9 — Pipeline degli asset (glTF-Transform, meshopt, KTX2, validazione)

Modello servito: `outputs/iacovone-viewer/public/iacovone-v4-professional-web.glb`, prodotto da `scripts/optimize-v4.mjs` a partire dal `.blend` (`outputs/v4-blender-source/rebuild_tail.sh`).
Tutto quanto è misurato qui è riproducibile con gli script citati. Nessun asset è stato acquistato.

## 1. Cosa fa la pipeline di produzione

| Passo | Strumento | Effetto |
|---|---|---|
| dedup, prune (`keepSolidTextures`) | `@gltf-transform/functions` | meshes/accessor/texture duplicati o inutili rimossi |
| texture: JPEG mozjpeg q78, ORM a 512 px, PNG delle facciate palettizzati | `sharp` | texture 7,8 MB → 3,7 MB |
| colori vertice (AO baked): **uint16 normalizzato (uscita Blender 4.5) → uint8 normalizzato** | optimize-v4 | −4 byte/vertice su 135 primitive (V9) |
| `unweld` → tangenti MikkTSpace → `weld` | `mikktspace` | tangenti coerenti con le normal map |
| **tangenti eliminate sulle mesh `URB_pilot_*`** | optimize-v4 (V9) | −4 byte/vertice; la piccola normal map dell'atlante usa le derivate in schermo (three.js lo fa se manca `TANGENT`) |
| meshopt, modalità `FILTER` (posizioni float32 intatte: servono alla proiezione UV facciate e al batching) | `meshoptimizer` | geometria compressa |
| **`KHR_mesh_quantization` dichiarata** (V9) | `@gltf-transform/extensions` | normali/tangenti/UV normalizzati interi richiedono l'estensione: il validatore Khronos segnalava 400+ errori `MESH_PRIMITIVE_ATTRIBUTES_ACCESSOR_INVALID_FORMAT`, ora **0 errori** |

## 2. Dimensioni

| Versione | GLB | gzip -9 |
|---|---|---|
| baseline premium-mobile (7b49ba5) | 8,09 MB | — |
| online (live, trasferito da GitHub Pages) | ≈ 4,92 MB trasferiti | |
| V9 checkpoint suolo | 8,16 MB | — |
| **V9 finale** | **9,41 MB** (budget test `v7-photoreal`: ≤ 9 MiB = 9,44 MB) | **5,75 MB** |

Il GLB cresce di ≈ 1,3 MB rispetto alla baseline: suolo ricostruito (asfalto/marciapiedi/cordoli/terreno graduato ≈ 1,3 MB compressi), 8 edifici del pilota con LOD, 18 strutture piccole dettagliate. **Il payload online aumenta di circa il 17 %** (≈ +0,8 MB trasferiti): è il costo del salto di qualità, non un'ottimizzazione. Il margine rispetto al budget è di ~30 KB: ulteriori aggiunte di geometria richiedono prima nuove economie.

## 3. Validazione (glTF-Validator Khronos 2.0.0-dev.3.10, `lab/validate-glb.mjs`)

Il validatore non conosce `EXT_meshopt_compression`: il GLB viene decodificato in memoria (stessi dati del decoder del browser) e **quello** viene validato.

| | Errori | Avvisi | Info |
|---|---|---|---|
| prima di V9 (stessa pipeline, senza `KHR_mesh_quantization`) | 400+ (troncato) | — | — |
| **V9 finale** | **0** | 34 `MESH_PRIMITIVE_GENERATED_TANGENT_SPACE` (materiali con normal map e mesh senza tangenti: il client le genera, previsto dalla specifica) | 7 `IMAGE_NPOT_DIMENSIONS` |

Rapporto: [`docs/v9/asset-validation-web.json`](v9/asset-validation-web.json). Conteggi del validatore: 493 draw call, 393.250 vertici, 235.301 triangoli nel file (prima dell'unione in batch del viewer).

## 4. KTX2 (Basis Universal) — confronto, **non adottato**

Strumenti: `ktx2-encoder` (basis_universal WASM, solo in `lab/`, non nel bundle) tramite `lab/ktx2-variants.mjs`; `toktx` non è installato sulla macchina. Confronto con la baseline (38 texture):

| Variante | File GLB | Δ file | Byte texture nel file | Memoria GPU texture **stimata** |
|---|---|---|---|---|
| baseline (JPEG/PNG) | 9,36 MB* | — | 3,66 MB | 131,6 MB (RGBA8 + mip) |
| ETC1S per tutte | 8,78 MB | **−0,59 MB (−6,3 %)** | 3,07 MB | 32,9 MB (blocco 8 bpp + mip) |
| UASTC per le normal map, ETC1S per il resto | 13,96 MB | **+4,60 MB (+49 %)** | 8,26 MB | 32,9 MB |

\* misurato sul GLB di quel momento (prima delle strutture piccole); i delta restano validi.
La memoria GPU è una **stima aritmetica** (larghezza × altezza × byte per texel × 4/3), non una misura: WebGL non espone la memoria texture. Rapporti: [`docs/v9/asset-pipeline.json`](v9/asset-pipeline.json).

Confronto visivo (laboratorio, stessa scena, stessa camera, `docs/v9/renderer-lab/three-webgl-etc1s-all-*.jpg` contro `three-webgl-*.jpg`): differenza media assoluta 3,6–8,4 / 255 per canale e PSNR 22,5–26,6 dB; la differenza fra due renderer sullo stesso GLB (WebGL vs WebGPU) è 26–30 dB, quindi ETC1S introduce una degradazione dello stesso ordine di grandezza, visibile soprattutto sui toni dell'atlante delle facciate.

**Decisione**: non adottare KTX2 ora.
- ETC1S fa risparmiare 0,6 MB di file ma richiede `KTX2Loader` + `basis_transcoder.wasm` (527 KB) + `.js` (57 KB) da servire e inizializzare: il risparmio netto di trasferimento si annulla alla prima visita.
- Il vero vantaggio (memoria GPU ≈ −75 % stimata) interessa i telefoni con poca memoria, ma **non è stato misurato su un dispositivo reale**; senza quella misura non giustifica la perdita di qualità sulle normal map e sui colori dell'atlante.
- UASTC sulle normal map è fuori budget (+4,6 MB).
- Riprendere la valutazione se un test su telefono reale mostrasse pressione di memoria (crash/ricarica scheda): gli script sono pronti (`lab/ktx2-variants.mjs`, pagina `?glb=etc1s-all.glb`).

## 5. Ciò che non è stato fatto
- Quantizzazione delle posizioni: esclusa a monte (`optimize-v4.mjs` spiega perché: proiezione UV delle facciate e batching leggono posizioni locali in float).
- LOD automatico (meshoptimizer simplify) sulla geometria dello stadio: non necessario, il collo di bottiglia misurato non è la geometria (vedi `V9_PERFORMANCE_BASELINE.md`).
