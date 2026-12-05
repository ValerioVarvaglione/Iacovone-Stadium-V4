# V9 — Laboratorio di rendering: three WebGL, WebGPURenderer, Babylon.js

**Conclusione in una riga: la produzione resta su `WebGLRenderer` (WebGL2).** WebGPU non è risultato più veloce su questa scena e il porting dei materiali di produzione a TSL non è giustificato dalle misure. Il laboratorio è isolato (`outputs/iacovone-viewer/lab/`, avvio con `outputs/Avvia-Iacovone-V9-Laboratorio.command`, porta 5301) e **non fa parte del bundle** (test di isolamento).

## 1. Condizioni (uguaglianza degli ingressi)
- Stesso GLB decodificato (`lab/out/plain.glb`, nessun meshopt: stessa geometria e texture per tutte le librerie), stesse tre camere (hero, strada, interno dello stadio), canvas 1440×900 @1, **una** luce direzionale + emisferica, **senza ombre**, nebbia lineare, tone mapping neutro dove disponibile.
- Ogni frame è **fenced** (si attende lo svuotamento della coda GPU: `readPixels` in WebGL, `queue.onSubmittedWorkDone()` in WebGPU): il tempo è reale, non limitato da vsync. 60 frame per vista; si riportano mediana, P95, P99.
- Macchina: headless Chrome su **Apple M1 (ANGLE/Metal; adapter WebGPU `apple / metal-3`)**, registrata in `docs/v9/renderer-lab/results.json`. Non è una misura su telefono.
- Non è un confronto di *qualità identica*: i modelli di illuminazione, nebbia e tone mapping delle librerie differiscono. Differenza media dall'immagine di riferimento (three WebGL), PSNR hero/strada/interno: three WebGPU 26/30/30 dB; Babylon 13/17/18 dB (illuminazione e nebbia visibilmente diverse: [`babylon-webgpu-hero.jpg`](v9/renderer-lab/babylon-webgpu-hero.jpg)). I numeri di Babylon sono quindi indicativi, non equivalenti.

## 2. Risultati (mediana / P95 / P99 della vista hero, in ms per frame)

| Configurazione | Backend **realmente usato** | init | carico GLB | compilazione shader | hero | strada (p50) | interno (p50) | draw call hero | triangoli hero |
|---|---|---|---|---|---|---|---|---|---|
| three `WebGLRenderer` | WebGL2 | 99 ms | 160 ms | 51 ms | **7,3** / 12,3 / 14,2 | 5,4 | 6,7 | 487 | 229.547 |
| three `WebGPURenderer` | **WebGPU** | 71 ms | 108 ms | 197 ms | 7,5 / 11,6 / 11,9 | 5,6 | 6,5 | 488 | 229.548 |
| three `WebGPURenderer` forzato WebGL2 | WebGL2 (fallback del renderer WebGPU) | 88 ms | 128 ms | 202 ms | 8,9 / 12,5 / 12,8 | 8,5 | 8,0 | 488 | 229.548 |
| three WebGL + KTX2 ETC1S | WebGL2 | 81 ms | 187 ms | 42 ms | 6,6 / 9,6 / 14,2 | 6,1 | 6,5 | 487 | 229.547 |
| three WebGPU + KTX2 ETC1S | WebGPU | 62 ms | 172 ms | 134 ms | 7,9 / 13,8 / 13,9 | 5,5 | 6,7 | 488 | 229.548 |
| three WebGPU + prototipo TSL (suolo) | WebGPU | 75 ms | 131 ms | 681 ms | 7,7 / 11,9 / 13,8 | 5,5 | 5,8 | 488 | 229.548 |
| Babylon.js 9 WebGPU | WebGPU (Babylon) | 486 ms | 268 ms | 404 ms | 10,3 / 12,9 / 13,6 | 7,2 | 7,0 | 462 | 229.547 |

Letture oneste:
1. **WebGL2 e WebGPU di three sono alla pari** (7,3 vs 7,5 ms; le differenze di P95 sono entro il rumore di 60 campioni). Il costo per frame è dominato dal numero di draw call, quasi identico (487/488): WebGPU non lo riduce senza render bundle/instancing riscritti.
2. Il `WebGPURenderer` forzato su WebGL2 è **più lento** (8,9 ms): non è un'alternativa gratuita al percorso WebGL nativo.
3. Babylon è più lento in questa configurazione (10,3 ms) **e** non è equivalente visivamente: non è motivo di cambiare motore.
4. La compilazione shader di WebGPU è più lunga (197 ms contro 51 ms) e quella del prototipo TSL molto più lunga (681 ms): sulle prime viste pesa.
5. Un primo giro di misure di Babylon dava 4 ms: era **invalido** (WebGPU richiede `engine.beginFrame()/endFrame()` fuori dal render loop, senza i quali non si disegnava nulla; la schermata era vuota). Corretto e rimisurato; è annotato anche in `results.json`.

## 3. Prototipo TSL (`lab/tsl-materials.js`)
Porta in TSL il materiale «ammorbidisci il dettaglio lontano» del suolo (variazione macro con value-noise + sfumatura verso la media della piastrella fra 120 e 520 m), le stesse costanti della patch GLSL `onBeforeCompile` di produzione.
- **Funziona** (compila ed esegue su `WebGPURenderer`, +0,2–0,4 ms sul frame hero), ma la **parità cromatica non è raggiunta**: nel confronto hero il suolo è sensibilmente più scuro (PSNR 20,7 dB contro 26 dB del solo cambio di backend), causa non isolata. Non è usabile così in produzione.
- **Non portati**: secondo campione anti-tiling, dissolvenza all'orizzonte, dettaglio fili d'erba del campo, metallo espanso delle facciate, ombreggiatura dei sedili istanziati, patch di visibilità. Sono tutte patch GLSL che `WebGPURenderer` ignora (`onBeforeCompile`). Un build WebGPU di produzione richiederebbe di riscriverle e rivalidarle una per una, per un guadagno **non dimostrato**.

## 4. Adattatore (`src/renderer-adapter.js`, in produzione)
- `?renderer=auto|webgl|webgpu`. Il valore predefinito è `auto` = WebGL2.
- `?renderer=webgpu` **resta su WebGL2 e lo dichiara** nel report (`requested: webgpu, active: webgl, reason: …lab prototype…`): il viewer non afferma mai di usare WebGPU quando il backend è WebGL (test `v9-renderer.test.js`).
- Se WebGL2 manca, `active: none` → modalità piatta (selezione settore/posti senza 3D).
- **Perdita del contesto WebGL**: `preventDefault`, attesa; al ripristino si ridisegna; se non torna entro 4 s il viewer passa alla modalità piatta. Coperto da test con un canvas finto (perdita → ripristino → ridisegno; perdita senza ripristino → fallback).
- Il report di debug (`?debug=1` → «Copia report JSON») include `renderer.backend` e la stringa GPU reale (`UNMASKED_RENDERER_WEBGL`).

## 5. Ricerca ibrida (facoltativa)
Il rendering ibrido (3D solo dove serve, immagini pre-renderizzate altrove) era già stato valutato in `docs/HYBRID_RENDERING.md`; i numeri di V9 non cambiano la conclusione: il costo non è nei pixel di un singolo frame (7–13 ms a 1440×900 su M1) ma nel numero di draw call e nel payload iniziale. Nessuna implementazione ibrida in V9.

## 6. Come ripetere
```bash
cd outputs/iacovone-viewer/lab && npm install && node make-plain.mjs
npx vite --config vite.config.js &            # porta 5301
cd .. && node --experimental-websocket lab/run-lab.mjs     # scrive docs/v9/renderer-lab/results.json + screenshot
```
