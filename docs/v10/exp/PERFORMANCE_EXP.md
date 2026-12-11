# PERFORMANCE_EXP — costo del campione sperimentale combinato rispetto a V9

Misurazione, 2026-12-11. Solo misure: nessun file di `src/` o di produzione è stato modificato. Classi: OBSERVED = misurato in questa esecuzione; ESTIMATED = interpretazione/stima; UNKNOWN = non misurato.

## Cosa è stato confrontato

| Sigla | URL (dev server Vite 5199, `intro=0` aggiunto) | GLB |
|---|---|---|
| A = V9 | `/` | `iacovone-v4-professional-web.glb` (9 406 488 B) |
| B = sperimentale | `/?glb=exp-all&clad=P&env=v10&lp=low&int=v10&cam=fast` | `public/v10/exp-all-web.glb` (9 861 040 B) |
| C = solo camera (attribuzione dei voli) | `/?cam=fast` | come A |

Strumenti versionati (`outputs/iacovone-viewer/scripts/v10/`): `perf-exp.mjs` (misura: `node --experimental-websocket scripts/v10/perf-exp.mjs <A|B|C> <serie> [--mobile] [--tasks load,poses,flights] [--reps west,north]`), `perf-exp-table.mjs` (aggrega i JSON in tabelle e `perf-summary.json`), `glb-static-estimate` = `glb-gpu-estimate.mjs`. Dati grezzi: `docs/v10/exp/perf/raw-<A|B|C>-<desktop|mobile>-s<serie>.json`, `perf-summary.json`, `glb-static-estimate.json`.

## Ambiente e carico macchina (OBSERVED)

- Apple M1, 8 GB. Chrome 158 headless, GPU reale: `ANGLE (Apple, ANGLE Metal Renderer: Apple M1)` (stringa registrata in ogni JSON). Non SwiftShader.
- Desktop 1440x900 DPR1. "Mobile" = **EMULATO** 390x844 DPR2 touch sulla stessa GPU desktop: **nessuna affermazione di compatibilità con telefoni**; nessun telefono fisico testato.
- Una sola istanza Chrome mia alla volta, ordine intercalato A,B,A,B (poi C). Cache disabilitata (Network.setCacheDisabled) per i caricamenti; un giro di riscaldamento (B, scartato) ha preparato la cache di trasformazione Vite.
- Load average 1 min a inizio/fine di ogni run: tra 1.87 e 6.97 (tabelle sotto); mai > 8 a inizio run, quindi nessuna ripetizione forzata (il controllo di attesa non è mai scattato). Il load a 1 minuto è in ritardo: uno scatto della serie mobile A2 (1536 ms) coincide con load 4.8→6.4 e va letto come rumore. Sulla macchina giravano altri processi Chrome di altri agenti (il conteggio dei processi con `remote-debugging-port` nei JSON è 24-28, include helper e istanze non mie): i numeri sono quindi con carico di fondo, non da macchina quieta.
- 2 serie per configurazione (A, B desktop e mobile; C solo caricamento+voli). Le mediane sono tra 2 valori: **campione piccolo**.

## Sintesi (desktop, OBSERVED, mediane di 2 serie)

- Caricamento a "loaded": A 1018 ms, B 1132 ms (+11 %, +114 ms); C 1044 ms. Dev server locale: non è una rete reale.
- Byte trasferiti fino a "loaded": A 14.15 MB, B 14.73 MB (+0.58 MB, +4 %); GLB 8.97 → 9.40 MB (MiB); texture separate invariate 1.32 MB (HDR cielo, erba, normal sedile, stemma). Le texture dei materiali sono dentro il GLB (3.49 → 3.55 MiB compresse).
- Frame fermo (render + readPixels, mediana di 15): hero 10.2 → 14.6 ms (1.43x), corner-tele 9.6 → 12.1 (1.26x), facade-close 8.9 → 10.5 (1.18x), interno posto ovest 10.4 → 15.6 (1.5x), nord 12.1 → 15.1 (1.24x). Nota: il valore include la barriera readPixels, non è il frame-time di produzione; serve per il confronto A/B.
- renderer.info (hero): draw call 108 → 131 (+21 %), triangoli 289 460 → 375 064 (+30 %), dal posto 72 → 93 call, 870 784 → 958 969 tri (+10 %); geometrie 101 → 122; texture 61 → 59; programmi shader 38 → 47.
- Memoria: heap JS dopo GC 38.6 → 39.9 MB (+1.3 MB). Stima GPU (somma byte di texture RGBA con mipmap visibili nella scena + buffer di geometria, ESTIMATED): 181.9 → 177.2 MB; il totale è dominato da `pitch_color` 2560x1700 (~22 MB) e dalla shadow map 2048² (16 MB), non dal GLB. Stima statica dal solo GLB: 136.0 → 137.0 MB (texture decodificate 125.5 → 125.8 MB, geometria 10.6 → 11.2 MB).
- Voli (ms/frame da intervalli rAF): per tutte le transizioni A e B stanno a 16.5-17.5 ms/frame (limite vsync a 60 Hz); hitch > 33 ms (somma su 6 transizioni x 2 settori x 2 serie): A 1 (50 ms, "Anteprima → Esterno"), B 2 (33.4 ms ciascuno), C 1; nessun hitch > 50 ms in B/C. Differenza di durata dovuta a `cam=fast`: Esterno→Settore 2446 → 946 ms, Settore→Anello 1946 → 546, Anello→Area 1038 → 434, Area→Anteprima 3045 → 850, Anteprima→Esterno 3625 → 1030; Posto→posto 208 → 321 ms. C (V9 GLB + `cam=fast`) coincide con B: la differenza di durata dei voli viene dalla camera, non dal GLB. Poiché a 60 Hz i frame sono la metà o meno, il numero di frame rendering durante il volo scende in proporzione (585 → 216 frame): meno lavoro totale, non frame più veloci.
- CPU in `renderer.render()` (sottomissione draw, non tempo GPU): ~1.3-2.8 ms per frame sia A sia B, differenze entro il rumore.

## Esito sul margine (ESTIMATED, interpretazione)

Su M1 desktop il campione sperimentale resta sotto i 16.7 ms nel frame fermo di hero (14.6 ms), ma il margine rispetto a V9 si è ridotto di circa 4-5 ms su hero e interni; con l'interno dal posto 15.1-15.6 ms (serie singole fino a 16.5 ms) si è vicini al limite 60 fps anche su desktop. Su hardware più debole (ignoto: non misurato) l'aumento relativo (+18-50 %) e i +21 % di draw call e +30 % di triangoli esterni sono i candidati al problema. Nessuna scomposizione per funzione (`clad`, `env`, `lp`, `int`) è stata fatta qui: l'aumento è dell'insieme.


#### Caricamento a freddo, desktop 1440x900 DPR1

| Build | serie | tempo a "loaded" (ms) | mediana ms | byte totali a loaded (MB) | GLB (MB) | file texture separati (MB) | JS dev (MB) | heap JS dopo load+GC (MB) | load avg 1min inizio→fine |
|---|---|---|---|---|---|---|---|---|---|
| A | 1,2 | 1033 / 1002 | 1017.5 | 14.15 | 8.97 | 1.32 | 3.72 | 38.6 / 38.6 | 6.68→4.41 ; 3.55→2.22 |
| B | 1,2 | 1101 / 1163 | 1132 | 14.73 | 9.4 | 1.32 | 3.87 | 39.9 / 39.9 | 4.41→3.55 ; 2.22→1.87 |
| C | 1,2 | 1021 / 1067 | 1044 | 14.15 | 8.97 | 1.32 | 3.72 | 38.6 / 38.6 | 5.93→6.97 ; 6.97→5.87 |

#### Pose fisse, costo del frame fermo (render + readPixels, mediana di 15; desktop 1440x900 DPR1)

| Posa | A ms (serie) | A mediana | B ms (serie) | B mediana | B/A | draw call A→B | triangoli A→B |
|---|---|---|---|---|---|---|---|
| hero-front | 9.8 / 10.6 | 10.2 | 14.5 / 14.6 | 14.55 | 1.43× | 108→131 | 289460→375064 |
| corner-tele | 9.4 / 9.8 | 9.6 | 11.9 / 12.2 | 12.05 | 1.26× | 106→126 | 281448→366371 |
| facade-close | 8.5 / 9.2 | 8.85 | 10.5 / 10.4 | 10.45 | 1.18× | 106→127 | 284800→370371 |
| seat-west | 10.3 / 10.5 | 10.4 | 14.7 / 16.5 | 15.6 | 1.5× | 72→93 | 870784→958969 |
| seat-north | 12.4 / 11.8 | 12.1 | 13.7 / 16.4 | 15.05 | 1.24× | 72→93 | 870784→958969 |

#### renderer.info e memoria (desktop 1440x900 DPR1)

| Build | geometrie | texture (info) | programmi shader | heap JS dopo pose+GC (MB) | stima GPU texture in pagina (MB) | stima GPU geometrie (MB) | stima totale (MB) |
|---|---|---|---|---|---|---|---|
| A | 101/101 | 61/61 | 38/38 | 39 / 39.1 | 164.8/164.8 | 17.1/17.1 | 181.9/181.9 |
| B | 122/122 | 59/59 | 47/47 | 40.4 / 40.4 | 159.5/159.5 | 17.7/17.7 | 177.2/177.2 |

#### Transizioni di camera (desktop 1440x900 DPR1): durata del volo, ms/frame (intervalli rAF) e hitch >33 ms, somma su tutte le serie e i settori

| Transizione | Build | durata volo ms (mediana) | ms/frame medio | p95 | max | frame totali | hitch >33 ms | hitch >50 ms | CPU in render() medio ms |
|---|---|---|---|---|---|---|---|---|---|
| Esterno → Settore | A | 2446 | 16.7 | 16.8 | 33.3 | 585 | 0 | 0 | 1.69 |
| Esterno → Settore | B | 946 | 17.52 | 25.05 | 33.4 | 216 | 1 | 0 | 1.94 |
| Esterno → Settore | C | 964.5 | 16.67 | 16.7 | 16.8 | 227 | 0 | 0 | 1.98 |
| Settore → Anello | A | 1946 | 16.67 | 16.8 | 16.8 | 466 | 0 | 0 | 1.69 |
| Settore → Anello | B | 546 | 16.67 | 16.8 | 16.8 | 132 | 0 | 0 | 1.61 |
| Settore → Anello | C | 548.5 | 16.8 | 16.7 | 33.3 | 129 | 0 | 0 | 1.29 |
| Anello → Area | A | 1038 | 16.73 | 16.75 | 33.4 | 247 | 0 | 0 | 1.67 |
| Anello → Area | B | 434 | 16.67 | 16.8 | 16.8 | 104 | 0 | 0 | 1.46 |
| Anello → Area | C | 443 | 16.67 | 16.75 | 16.8 | 104 | 0 | 0 | 1.42 |
| Area → Anteprima dal posto | A | 3045 | 16.6 | 16.7 | 33.2 | 735 | 0 | 0 | 1.87 |
| Area → Anteprima dal posto | B | 850 | 16.51 | 16.7 | 33.4 | 207 | 1 | 0 | 2.17 |
| Area → Anteprima dal posto | C | 840 | 16.67 | 16.8 | 33.4 | 204 | 1 | 0 | 1.58 |
| Posto → posto adiacente | A | 208 | 16.67 | 16.75 | 16.8 | 52 | 0 | 0 | 1.86 |
| Posto → posto adiacente | B | 320.5 | 16.66 | 16.8 | 16.8 | 78 | 0 | 0 | 1.9 |
| Posto → posto adiacente | C | 316 | 16.67 | 16.8 | 16.8 | 78 | 0 | 0 | 1.48 |
| Anteprima → Esterno | A | 3625 | 16.72 | 16.75 | 50 | 866 | 1 | 0 | 2.43 |
| Anteprima → Esterno | B | 1030 | 16.67 | 16.75 | 16.8 | 245 | 0 | 0 | 2.79 |
| Anteprima → Esterno | C | 1033.5 | 16.67 | 16.75 | 16.8 | 244 | 0 | 0 | 2.47 |

#### Caricamento a freddo, mobile EMULATO 390x844 DPR2 touch (stessa GPU M1 desktop)

| Build | serie | tempo a "loaded" (ms) | mediana ms | byte totali a loaded (MB) | GLB (MB) | file texture separati (MB) | JS dev (MB) | heap JS dopo load+GC (MB) | load avg 1min inizio→fine |
|---|---|---|---|---|---|---|---|---|---|
| A | 1,2 | 999 / 1536 | 1267.5 | 14.15 | 8.97 | 1.32 | 3.72 | 38.9 / 38.9 | 1.87→1.9 ; 4.81→6.4 |
| B | 1,2 | 1030 / 1144 | 1087 | 14.73 | 9.4 | 1.32 | 3.87 | 40.2 / 40.2 | 1.90→4.81 ; 6.40→5.93 |

#### Pose fisse, costo del frame fermo (render + readPixels, mediana di 15; mobile EMULATO 390x844 DPR2 touch (stessa GPU M1 desktop))

| Posa | A ms (serie) | A mediana | B ms (serie) | B mediana | B/A | draw call A→B | triangoli A→B |
|---|---|---|---|---|---|---|---|
| hero-front | 9.1 / 8.3 | 8.7 | 10.8 / 10.4 | 10.6 | 1.22× | 108→131 | 277908→360516 |
| corner-tele | 9.6 / 6.7 | 8.15 | 8.5 / 9.6 | 9.05 | 1.11× | 92→112 | 264258→349195 |
| facade-close | 10 / 9.6 | 9.8 | 9.8 / 9.8 | 9.8 | 1× | 96→117 | 268342→353292 |
| seat-west | 7.2 / 8.1 | 7.65 | 8.3 / 8.8 | 8.55 | 1.12× | 67→89 | 870684→958903 |
| seat-north | 10.5 / 9.4 | 9.95 | 9.8 / 9.9 | 9.85 | 0.99× | 67→89 | 870684→958903 |

#### renderer.info e memoria (mobile EMULATO 390x844 DPR2 touch (stessa GPU M1 desktop))

| Build | geometrie | texture (info) | programmi shader | heap JS dopo pose+GC (MB) | stima GPU texture in pagina (MB) | stima GPU geometrie (MB) | stima totale (MB) |
|---|---|---|---|---|---|---|---|
| A | 101/101 | 61/61 | 38/38 | 39.2 / 39.2 | 164.8/164.8 | 17.1/17.1 | 181.9/181.9 |
| B | 124/124 | 59/59 | 47/47 | 40.6 / 40.6 | 159.5/159.5 | 17.7/17.7 | 177.2/177.2 |

#### Transizioni di camera (mobile EMULATO 390x844 DPR2 touch (stessa GPU M1 desktop)): durata del volo, ms/frame (intervalli rAF) e hitch >33 ms, somma su tutte le serie e i settori

| Transizione | Build | durata volo ms (mediana) | ms/frame medio | p95 | max | frame totali | hitch >33 ms | hitch >50 ms | CPU in render() medio ms |
|---|---|---|---|---|---|---|---|---|---|
| Esterno → Settore | A | 2450.5 | 16.78 | 16.7 | 50 | 292 | 1 | 1 | 1.53 |
| Esterno → Settore | B | 957.5 | 16.82 | 16.8 | 33.4 | 111 | 0 | 0 | 1.94 |
| Settore → Anello | A | 1948.5 | 16.67 | 16.7 | 16.8 | 235 | 0 | 0 | 1.66 |
| Settore → Anello | B | 541 | 16.67 | 16.75 | 16.8 | 65 | 0 | 0 | 1.73 |
| Anello → Area | A | 1061 | 16.67 | 16.7 | 16.8 | 126 | 0 | 0 | 1.19 |
| Anello → Area | B | 454.5 | 16.99 | 16.75 | 33.4 | 53 | 1 | 0 | 1.24 |
| Area → Anteprima dal posto | A | 3046 | 16.67 | 16.76 | 16.8 | 367 | 0 | 0 | 1.98 |
| Area → Anteprima dal posto | B | 842.5 | 16.5 | 16.75 | 16.8 | 103 | 0 | 0 | 1.81 |
| Posto → posto adiacente | A | 203 | 16.66 | 16.7 | 16.7 | 25 | 0 | 0 | 1.9 |
| Posto → posto adiacente | B | 308.5 | 16.66 | 16.8 | 16.8 | 38 | 0 | 0 | 1.45 |
| Anteprima → Esterno | A | 3624.5 | 16.67 | 16.75 | 16.8 | 431 | 0 | 0 | 2.53 |
| Anteprima → Esterno | B | 1034.5 | 16.66 | 16.8 | 16.8 | 119 | 0 | 0 | 2.87 |

## Anello → Area: nota di metodo

In questa transizione la posizione della camera non cambia (cambiano pivot/fov): la durata del volo è quindi stimata dall'attività del `director`, non dallo spostamento. Il metodo è identico per A, B, C.

## Cosa NON è misurato / limiti

- **Telefoni fisici**: nessuno. "Mobile" è solo emulazione di viewport/DPR/touch su GPU M1: non indica prestazioni né compatibilità di alcun telefono (UNKNOWN). Non si può dedurre un 30 fps su smartphone.
- **Build di produzione**: tutto è misurato sul dev server Vite (moduli non minificati, nessuna compressione, rete locale). Tempi di caricamento e byte JS (3.7-3.9 MB) non rappresentano il sito pubblicato; le differenze A/B sul GLB sono invece comparabili. Gli URL `?glb=` esistono solo in dev.
- **Rete reale / cache fredda su connessione lenta**: non misurata.
- **Frame time di produzione e GPU time**: il frame fermo usa render + readPixels (barriera di sincronizzazione), non timer GPU (`EXT_disjoint_timer_query` non usato). I ms/frame dei voli sono intervalli rAF limitati dal vsync a ~16.7 ms: non rivelano quanto margine c'è sotto il limite; per quello vale il frame fermo.
- **Stima memoria GPU**: ESTIMATED, solo RGBA8/half-float con mipmap 4/3, texture/buffer raggiungibili dalla scena JS; ignora compressione driver, buffer di framebuffer, MSAA, target di post-processing, texture non referenziate. Il valore delle texture "in pagina" è derivato in pagina e può non contare risorse interne a Three.js oltre PMREM/shadow map. Non è una misura della memoria GPU reale.
- **20 cicli completi / assenza di crescita di geometrie-texture-programmi**: NON ripetuto qui; `renderer.info` è identico tra le serie (101/61/38 vs 122-124/59/47) ma non è un test a cicli. Esiste `docs/v10/exp/camera/cycles-*.json` per la sola camera (altro agente).
- Nessun test di notte/tod, di `?clad` o `?lp` isolati, di interazione utente reale, di sheet/ticketing.
- Solo 2 serie; mediane su 2 valori; variabilità di serie singole fino a ±1.5 ms sul frame fermo (es. seat-north B 13.7/16.4) e ±0.5 s sul caricamento. Differenze sotto ~1 ms o sotto ~15 % di caricamento non sono distinguibili dal rumore.
- Mobile emulato: voli solo per il settore ovest (2 serie), a differenza del desktop (ovest+nord).
- I due `heap` JS sono dopo GC forzato (CDP) con `--enable-precise-memory-info`; il processo del renderer e la memoria nativa/GPU di Chrome non sono misurati.

## Tabelle (generate da `perf-exp-table.mjs`)
