# V10 — Piano di riduzione del payload (analisi statica, nessun Chrome)

Ruolo: asset-pipeline-engineer. Data: 2026-12-11. Ramo `milestone/v10-photographic-commercial-showcase`. Renderer: Three.js 0.181.2 WebGL2 (invariato).
Classi: **OSSERVATO** (misurato da me su file/codice/HTTP), **VERIFICATO** (da fonte citata nel repo), **STIMATO** (calcolo/interpretazione), **IGNOTO** (non misurabile qui).
Tutti i numeri sono riproducibili con `outputs/v10-experiment/payload/run-all.sh` (dati grezzi in `payload/data/`). I file di produzione e `public/` sono **solo letti**; le copie sperimentali stanno in `work/v10/exp/payload/`.

**Cosa NON ho fatto**: nessuna misura di tempo reale di avvio, decodifica o memoria GPU (richiedono Chrome/dispositivo: le cifre di tempo sono STIMATE aritmeticamente); nessun confronto visivo renderizzato in Three.js (solo PSNR/SSIM sulle texture e deviazioni geometriche in metri); nessuna modifica a `optimize-v4.mjs`, `scene-3d.js`, `build-pages.mjs` (le proposte sono sotto; appartengono al Lead o richiedono prima il test visivo).

## 1. Inventario del payload V9 pubblicato

Build analizzata: `outputs/iacovone-viewer/dist-pages` (stesso contenuto di `dist-premium`, cambiano solo gli hash di JS/CSS). Il GLB è identico byte per byte a `public/iacovone-v4-professional-web.glb` (OSSERVATO, `cmp`).

### 1.1 File (byte grezzi, gzip-9, brotli-9; OSSERVATO)

| File | Ruolo | Grezzo | gzip | brotli | Fase di caricamento |
|---|---|---:|---:|---:|---|
| `iacovone-v4-professional-web.glb` | modello | 9.406.488 | 5.796.672 | 5.329.498 | P1: il primo frame del modello dipende da questo |
| `assets/scene-3d-*.js` | three.js + scena | 903.107 | 248.457 | 221.693 | P0b: import dinamico dopo l'entry; **precede** l'avvio del GLB |
| `hdri/sky_day_1k.hdr` | cielo/IBL | 1.183.701 | 667.789 | 594.538 | P2 asincrono (cielo procedurale già visibile): differibile |
| `assets/InterVariable-subset.woff2` + 2 Barlow | font | 144.640 | 144.640 | — | P0 |
| `assets/index-*.js` (UI/prenotazione) | entry | 51.771 | 19.644 | 18.931 | P0 |
| `assets/index-*.css` | stile | 28.993 | 6.428 | 6.098 | P0 |
| `index.html` | | 21.986 | 5.574 | 5.214 | P0 |
| `textures/grass_detail_color/normal.jpg` | dettaglio erba | 149.333 | 149.333 | — | P2 lazy (solo vicino al campo) |
| `textures/seat_plastic_normal.jpg` | grana sedili | 17.039 | 17.039 | — | P2 lazy (creazione sedili) |
| `textures/asphalt_{diffuse,normal,roughness}.jpg`, `plaster_{diffuse,normal,roughness}.jpg` | **mai referenziate dal codice** | 3.449.764 | — | — | **non caricate** (grep dei nomi in tutti i JS/CSS/HTML: 0 occorrenze) |
| totale cartella | | 15.356.822 | 10.505.340 | 9.936.748 | |
| **effettivamente trasferibile** (esclusi i 6 file morti) | | 11.907.058 | **7.055.576** | | |

Trasferimento iniziale V9 (gzip, OSSERVATO su file): **percorso critico** (html+css+font+entry+scene-3d+GLB) = **6.221.415 B**; con HDRI e texture lazy = **7.055.576 B**.
Sul sito pubblicato (OSSERVATO, `curl -I`, solo intestazioni): il GLB è servito `content-encoding: gzip`, `content-length: 5.781.349` (coerente con il mio gzip-9, 5.796.672); HDRI 657.234 B gzip; JPEG non ricompressi. GitHub Pages serve **gzip, non brotli** (con `Accept-Encoding: gzip, br` ha risposto gzip) e `cache-control: max-age=600` fisso, non configurabile da noi. L'hash dell'entry JS online era diverso da `dist-pages` locale (IGNOTO se è una build più vecchia).

Findings sul build:
1. **6 texture morte** (3,45 MB) sono distribuite in `dist-premium`/`dist-pages` ma mai richieste: costo di deploy/repo, zero byte per l'utente. `audit-dist.mjs` non le segnala (controlla solo i duplicati). Causa: `build-pages.mjs`/`prune-premium.mjs` tengono l'intera cartella `textures/`.
2. Il sorgente attuale (HEAD) dà un chunk `scene-3d` di 923.624 B grezzi / 255.296 gzip (scratch build con sourcemap, OSSERVATO) contro 903.107 / 248.457 del pubblicato: +20 KB. Dentro ci sono 21.784 B di `cladding-v10.js`, importato staticamente e quindi spedito in produzione anche se serve solo a `?clad=` (la lettura di `?clad` in `scene-3d.js` non è protetta da `import.meta.env.DEV`: il Lead dovrebbe verificare se `?clad=` risulta attivo in produzione).
3. Ripartizione del chunk JS (byte minificati attribuiti via sourcemap, OSSERVATO): three.js core+renderer 714.633 (77 %); loader/utility three/examples 95.982 (GLTFLoader 43.392, meshopt_decoder 22.070, OrbitControls 19.124); codice applicativo ≈ 113 KB (`scene-3d.js` 37.751, `cladding-v10.js` 21.784, …). L'entry è tutta UI (`main-premium` 13.113, `booking-ui` 8.766, `seatmap` 8.163). Il JS vale 268 KB gzip: **non è la leva principale**.

### 1.2 GLB di produzione: dove stanno i byte (OSSERVATO, parsing diretto del contenitore)

| Parte | Grezzo | gzip (flusso separato) | % del gzip |
|---|---:|---:|---:|
| immagini (38 texture) | 3.661.067 | 3.607.666 | 62 % |
| POSITION (float32, 393.250 vertici) | 2.565.886 | 1.224.051 | 21 % |
| TEXCOORD_0 (float32, 277.044 vertici in 200 primitive) | 1.363.361 | 591.103 | 10 % |
| NORMAL (ottaedrico i8) | 324.101 | 98.485 | 1,7 % |
| COLOR_0 (u8 normalizzato, AO/tinta, 99 primitive) | 247.537 | 96.472 | 1,7 % |
| TANGENT (i8 normalizzato, 123 primitive) | 196.414 | 50.859 | 0,9 % |
| indici | 297.213 | 50.956 | 0,9 % |
| chunk JSON (1.448 bufferView, 57 materiali) | 748.272 | 68.310 | 1,2 % |
| **totale** | 9.403.851 | 5.787.902 | |

Conclusioni: (a) la compressione **Meshopt è già attiva** (`EXT_meshopt_compression` richiesta + `KHR_mesh_quantization`, modalità FILTER) e produce flussi che gzip riduce ancora del 50 % (POSITION 2,57→1,22 MB): per questo il trasferimento reale è molto minore del file; (b) il peso trasferito è per il **62 % texture** e per il 31 % POSITION+UV (float32 non quantizzati: vincolo noto, il viewer legge posizioni locali per proiezione UV delle facciate e batching); (c) **non esiste `TEXCOORD_1`** né altri attributi oltre POSITION/NORMAL/TEXCOORD_0/COLOR_0/TANGENT (OSSERVATO su tutti i GLB, anche sperimentali). Triangoli 235.301, vertici 393.250, 493 primitive, 280 mesh/305 nodi: la geometria non è pesante in triangoli.

Uso reale degli attributi (analisi statica di codice + materiali; `attr-usage.mjs`):

| Attributo | Byte compressi | Usato dal viewer? | Spreco dimostrabile |
|---|---:|---|---|
| TEXCOORD_0 | 1.363.361 | solo se il materiale ha una texture (three.js) o per `?clad=U` | **0 B**: la pipeline V9 non lo emette già sulle primitive senza texture |
| TANGENT | 196.414 | solo con normalMap | 15.555 B su `ROOF_V51_panels` (il viewer azzera `normalMap`); 10.150 B su `FACADE_V51_panels` da verificare a runtime; il resto è usato |
| COLOR_0 | 247.537 | sì: R = AO baked (`vertex-ao.js`) o moltiplicatore albedo (`vertexColors`) | 462 B (colore piatto); le varianze sono reali (σ 16–80/255) → **non eliminare** senza render comparativo |

La voce «attributi inutilizzati» vale quindi **≈ 15 KB**: non è una leva (OSSERVATO).

Texture del GLB di produzione (38; dettaglio in `data/prod-audit.json`): 26 JPEG (1024² colore/normale, 512² ORM, pitch 2560×1700 = 178 KB) e 12 PNG (RGBA ma con alfa **sempre 255**; tutti i materiali sono `OPAQUE`): 6 atlanti facciata 384² (≈ 200 KB ciascuno, 1,20 MB), 2 tetti 256² (≈ 102 KB ciascuno), `V51_galvanized_base` 88 KB, `V4_baked_fine_normal` 22 KB, `SatinSilver` 3 KB, `V51_galvanized_normal` 2 KB. Le 12 PNG pesano 1,52 MB (41 % delle immagini) e sono **rumore palettizzato**: è la voce più sprecata. Memoria GPU texture **STIMATA** 125,4 MiB (RGBA8 + mip: larghezza×altezza×4×4/3): pitch 22 MiB, ogni mappa 1024² 5,3 MiB.
Il viewer azzera `map/normalMap/roughnessMap/metalnessMap` su `ROOF_V51_panels`/`ROOF_V10_membrane` e `roughnessMap` sui materiali di terreno/asfalto/marciapiede (`scene-3d.js` 705–735, 779): quelle texture non vanno in GPU ma restano nel file. **Candidate a rimozione, da confermare a runtime**: `V51_galvanized_base` (88 KB) e `V51_galvanized_normal`, se nessuna altra mesh visibile le usa.

### 1.3 GLB sperimentali (snapshot copiati in `work/v10/exp/payload/snap/`; i file in `public/v10/` cambiano mentre lavoro: exp-urb è passato da 9.795.908 a 10.003.788 B)

| GLB | Byte | gzip-9 | immagini | POSITION | TEXCOORD | indici | JSON | triangoli | vertici | tex | mat. | dopo P1+P2: byte / gzip |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| prod V9 | 9.406.488 | 5.796.672 | 3.661.067 | 2.565.886 | 1.363.361 | 297.213 | 748.272 | 235.301 | 393.250 | 38 | 57 | 7.096.816 / 3.845.418 |
| exp-base | 9.438.032 | 5.820.112 | 3.692.612 | 2.565.886 | 1.363.361 | 297.213 | 748.272 | 235.301 | 393.250 | 38 | 57 | 7.128.360 / 3.869.191 |
| exp-env | 9.370.244 | 5.747.981 | 3.692.612 | 2.496.455 | 1.321.193 | 389.547 | 737.604 | 275.325 | 391.783 | 38 | 57 | 7.080.464 / 3.830.516 |
| exp-int | 9.365.008 | 5.799.148 | 3.718.437 | 3.023.643 | 825.424 | 331.310 | 748.712 | 263.127 | 442.957 | 39 | 66 | 6.884.976 / 3.775.589 |
| exp-urb | 10.003.788 | 6.095.653 | 3.692.612 | 2.784.459 | 1.514.401 | 358.236 | 763.684 | 263.444 | 420.738 | 38 | 58 | 7.608.272 / 4.093.290 |
| sample | 9.874.504 | 6.016.228 | 3.692.612 | 2.697.275 | 1.507.686 | 356.495 | 757.580 | 265.023 | 409.011 | 38 | 58 | 7.502.116 / 4.018.221 |
| pilot | 9.702.044 | 5.949.526 | 3.692.612 | 2.664.379 | 1.468.035 | 304.416 | 753.096 | 240.969 | 403.183 | 38 | 57 | 7.351.240 / 3.974.265 |

Le texture sono le 38 di V9 (+ atlante pilota ≈ 97 KB; `exp-int` aggiunge `pitch_color` ricampionato 203 KB e `goal_net` 784 B): il carico aggiunto dai GLB sperimentali sta nella geometria (+0,1…+0,6 MB tra POSITION, UV e indici), non nelle texture. exp-env aggiunge 40.000 triangoli (indici +92 KB); exp-int sposta peso da UV a POSITION (66 materiali); exp-urb è il più pesante (+0,6 MB su V9). P1+P2 si applicano **identiche** a tutti: struttura verificata uguale (nomi di nodi/mesh/materiali, extras, parametri materiale, triangoli, set di attributi, dimensioni e slot delle texture; `data/glb-diff-*.json`). Per ogni mesh/materiale il dettaglio (triangoli, vertici, formato per attributo, texture per materiale) è in `data/<nome>-audit.json`; le prime mesh per peso nel GLB V9: `TRUSS_V6_main` 71.740 vertici/36.192 triangoli, `SIGN_IACOVONE_STADIUM` 31.101/10.904, `TRUSS_V6_nodes` 29.184/14.592, `ROOF_V51_panels` 23.040/11.520, `URB_ground_walk` 15.855/9.361. Precisione: float32 per POSITION/UV, normali e tangenti i8 normalizzati (ottaedrico), colore u8 normalizzato.

## 2. Piano di riduzione (prove **eseguite** su copie: P1, P2, P3, e misure di laboratorio P5/P6)

Convenzioni: «byte» = riduzione misurata sul GLB (grezzo / gzip, perché Pages serve gzip); tempo STIMATO = byte gzip ÷ banda (aritmetica, **non** misura): 5 Mbit/s ≈ 0,63 MB/s (4G debole), 20 Mbit/s ≈ 2,5 MB/s.

| # | Voce | Byte risparmiati (OSSERVATO su copia salvo nota) | Tempo STIMATO (5 / 20 Mbit/s) | Rischio visivo / tecnico | Test di non regressione proposto | Stato |
|---|---|---|---|---|---|---|
| **P1** | **PNG opachi → JPEG mozjpeg q92 4:4:4** (9 file; normal escluse) | immagini 1.496.898 → 131.181 (−1.365.717); GLB 9.406.488 → 8.038.892 (−1.367.596 grezzi), gzip 5.792.756 → 4.413.799 (−1.378.957). q85: immagini 77.864 B ma SSIM tetti 0,87 | −2,2 s / −0,55 s | basso sugli atlanti (PSNR 42,3–42,7 dB, SSIM 0,957–0,958, differenza massima 22–28/255) e su `galvanized_base` (43,7 dB, SSIM 0,966); **medio sui 2 tetti urbani** (37,4 dB, SSIM 0,894, max 15/255): rumore ad alta frequenza, visibile solo da vicino | catture Three.js 1440×900 delle pose `poses-env-sample.json` + 2 pose sui tetti, diff pixel con soglia; controllare banding sui tetti `URB_*_roof` | **eseguita** |
| **P2** | **Arrotondamento della mantissa float32** di POSITION (15 bit) e TEXCOORD_0 (17 bit): resta float32, nessun cambio di formato, il viewer non cambia | GLB −942.076 grezzi (9.404.604 → 8.462.528), −566.801 gzip. Varianti: pos16/uv18 −305 KB grezzi/−374 KB gz (errore 3,9 mm); pos14/uv14 −1,27 MB grezzi/−730 KB gz ma UV fino a 8 texel a 1024 px (scartata) | −0,9 s / −0,23 s | basso: errore **massimo** 7,8 mm (alle coordinate maggiori, ≈ 250 m; relativo, quindi molto minore nei dettagli piccoli), UV ≤ 0,001 (≈ 1 texel a 1024 px, solo sui valori UV grandi); vertici condivisi tra mesh restano identici (funzione deterministica) → nessuna nuova fessura | diff immagini su 6 pose + test `v7-photoreal` + picking/id dei posti (le posizioni dei sedili sono generate dal viewer) | **eseguita** |
| **P1+P2** | combinati | **9.406.488 → 7.096.816 B (−2.309.672; −24,6 %); gzip 5.796.672 → 3.845.418 (−1.951.254; −33,7 %)**; validatore Khronos (GLB decodificato): 0 errori, 34 avvisi `GENERATED_TANGENT_SPACE` (come V9) | −3,1 s / −0,78 s | come sopra | come sopra | **eseguita** |
| **P3** | **HDRI 1024×512 → 512×256** (RGBE RLE, formato invariato per `RGBELoader`) | 1.183.701 → 328.006 (−855.695); gzip 655.433 → 188.966 (−466.467). 768×384: 708.342 (−475.359) / gz 405.734 (−249.699) | −0,75 s / −0,19 s (asincrono: non ritarda il primo frame) | **medio**: PSNR tone-mapped 61,1 dB, radianza media invariata, ma l'HDRI è anche sfondo-cielo e foschia d'orizzonte (`horizonOf`): la linea degli alberi si sfoca. Suggerito 768×384 (63,1 dB) come compromesso | cattura del cielo a 3 elevazioni, camera fissa, vecchio/nuovo, e valore `dayHorizon` | **eseguita** (solo file) |
| P4 | **rimuovere dal deploy le 6 texture morte** (`asphalt_*`, `plaster_*`) in `build-pages.mjs`/`prune-premium.mjs` | −3.449.764 B di deploy, **0 B per l'utente** | 0 | nessuno; estendere `audit-dist.mjs` con «file non referenziato» | `audit-dist.mjs` esteso | proposta (file del Lead) |
| P5 | texture già JPEG: ricodifica | AVIF q60 (`EXT_texture_avif`, supportato da `GLTFLoader` r181) **−15…−30 %** sulle 1024² (asphalt_color 220→183 KB, plaster_color 216→184; PSNR 39,5–40 dB, SSIM 0,986–0,989; normali: errore angolare medio 1,2–1,9° contro 1,5–2,5° del JPEG q85). WebP q80 **non conviene** (asphalt_color 255 KB > 220 KB attuali; 37,3 dB). Eccezione: `pitch_color` 2560×1700 178.177 → 56.743 (AVIF q60, 47,7 dB, SSIM 0,989) o 57.476 (WebP q80, 44,6 dB): **−121 KB**. Somma stimabile ≈ −0,45 MB | −0,7 s / −0,18 s | **medio**: doppia perdita (la sorgente è già mozjpeg q78); costo di decodifica AVIF su CPU **IGNOTO** (il pitch è la più grande); Safari < 16.4 | misurare `decode()` su dispositivo reale + confronto render | non adottare ora; forse solo `pitch_color` dopo la misura |
| P6 | **dimezzare a 512 px** le mappe tileabili 1024² | JPEG q80: 12 mappe 1.728.886 → 500.848 (−1,23 MB); GPU −4 MiB/mappa (−48 MiB). SSIM contro la 1024: asphalt 0,74/0,66, grass 0,75/0,60, plaster 0,63/0,59 (**perdita visibile del dettaglio ravvicinato**), concrete 0,93/0,81, paving 0,87/0,94, ground 0,85/0,83 | −1,9 s / −0,5 s | **alto** per asfalto, erba, intonaco (il dettaglio ravvicinato dà il fotorealismo); medio-basso per `concrete`/`paving` | solo selettivo: `concrete_*`+`paving_*` = −204 KB e −16 MiB GPU, con `capture-material.mjs` in pose ravvicinate | misurata (solo qualità/byte), non applicata |
| P7 | KTX2/Basis | VERIFICATO (V9, `docs/V9_ASSET_PIPELINE.md`): ETC1S −0,59 MB di file, memoria GPU −75 % (stima), PSNR 22,5–26,6 dB sul render; UASTC per le normali +4,6 MB. OSSERVATO: transcoder `basis_transcoder.wasm` 527.333 B (244.575 gz) + `.js` 57.529 (15.083 gz); `KTX2Loader` non è usato nel viewer. Dopo P1 restano ≈ 2,3 MB di JPEG da comprimere: guadagno netto di trasferimento **≤ 0** (STIMATO: ≈ −0,3 MB contro +0,26 MB di transcoder) | ≈ 0 | alto (qualità, avvio del wasm) | solo se un telefono reale mostra pressione di memoria (IGNOTO) | **non raccomandato** |
| P8 | attributi inutilizzati | TANGENT di `ROOF_V51_panels` −15.555 B grezzi (≈ −4 KB gz); gli altri attributi sono usati | trascurabile | basso | diff del tetto | marginale |
| P9 | quantizzazione intera delle posizioni (int16 + trasformata di nodo) | non provata: contraddice il vincolo di `optimize-v4.mjs` (posizioni locali float32); P2 ottiene gran parte del beneficio senza toccare il codice | — | alto | — | scartata |
| P10 | dedup, instancing (`EXT_mesh_gpu_instancing`), atlanti | il dedup è già attivo: triangoli «istanziati» 235.633 contro 235.301 reali = **332 triangoli** di margine → nessun beneficio. I sedili non sono nel GLB (buffer istanziati generati dal viewer: `seats.js`, `seat-renderer.js`); le 36 mesh `Lower_/Upper_/ARCH_/DETAIL_` pesano 369 KB. Gli atlanti dopo P1 pesano 16–17 KB ciascuno: fonderli non toglie byte | 0 | — | — | scartata |
| P11 | LOD meshopt (simplify) | non misurato. Geometria dei pilota (17 mesh LOD0/1/2) = 890.155 B compressi, LOD già presenti. Beneficio STIMATO ≤ 0,15 MB; i triangoli non sono il collo di bottiglia (`V9_PERFORMANCE_BASELINE.md`) | ≤ 0,05 s | medio (silhouette) | — | non eseguita |
| P12 | **split del GLB** scheletro → dettagli | geometria compressa per gruppo (OSSERVATO, `data/prod-split.json`): involucro tetto/capriate/facciata 2.090.119 (+ 89.950 di texture esclusive); terreno/sfondo URB 662.541 (+ 418.304); edifici pilota LOD 890.155; altri URB (campi, edifici) 369.661 (+ 1.881.246 = atlanti); file/gradinate/ARCH 369.123; struttura 319.999; insegne 251.851; campo 2.190 (+ 185.738 pitch). Texture condivise tra gruppi: 1.085.829 (concrete, asphalt, galvanized, plaster, atlante pilota). Il blocco **urbano** = ≈ 1,92 MB di geometria + 2,30 MB di texture esclusive ≈ **4,2 MB su 9,4 (45 %)**; dopo P1+P2 ≈ 2,8 MB su 7,1 (39 %, STIMATO). Scheletro ≈ 4,3 MB grezzi / ≈ 2,3 MB gzip (STIMATO) | −1,6 s / −0,4 s sul primo frame (STIMATO) | **medio-alto**: pop-in del contesto; il viewer elabora i mesh `URB_*` una volta in `onModel` (batching, `urban-policy`, fade): serve un secondo `onModel`; l'hero frame V9 mostra il contesto vicino | A/B hero camera a t=2 s e a regime; selezione/id invariati | proposta: tocca `scene-3d.js` (Lead) |
| P13 | differimento degli interni | il GLB contiene poco interno (369 KB di file/ARCH; sedili generati a runtime): guadagno ≤ 0,4 MB. Il costo vero è lo shader `prewarmInteriors` (non misurato qui) | ≤ 0,15 s | medio | — | non raccomandato come split del GLB |
| P14 | **ordine di caricamento** | oggi: html → entry → (import dinamico) `scene-3d.js` 248 KB gz → **solo allora** parte il GLB (nessun `preload`/`modulepreload` in `index.html`: OSSERVATO). `<link rel="modulepreload">` per il chunk scena + `<link rel="preload" as="fetch" crossorigin>` per il GLB lo scarica in parallelo al parse di 920 KB di JS | 0 B; STIMATO −0,2…−1,0 s (**non misurato**) | basso; preload non usato entro pochi secondi → avviso in console; l'URL deve coincidere con `MODEL_URL` | `performance` GLB-start prima/dopo su Chrome (fase successiva) | proposta (`index.html`/`build-pages.mjs`) |
| P15 | cache | Pages impone `max-age=600` (OSSERVATO) + ETag: dopo 10 min la rivalidazione è un 304. Un service worker per il GLB renderebbe istantanee le visite ripetute ma introduce rischio di versioni obsolete (nome del GLB versionato) | −100 % sulle visite ripetute | medio | — | proposta secondaria |
| P16 | brotli | GLB −467 KB, HDRI −73 KB, JS −27 KB rispetto al gzip, ma **Pages serve solo gzip** (OSSERVATO): vale solo se si cambia host | — | — | — | dipende dall'hosting (IGNOTO se previsto) |

Effetto cumulativo sul percorso critico (gzip; OSSERVATO per P1/P2/P3 su copie): GLB 5.796.672 → 3.845.418; HDRI 667.789 → ≈ 190.000 (512×256) o ≈ 410.000 (768×384). Percorso critico dopo P1+P2: **4.270.161 B** (424.743 + 3.845.418) contro 6.221.415 (−31,4 %); con HDRI (768×384) e texture lazy: ≈ 4,85 MB contro 7,06 MB (−31 %).

## 3. Budget proposto per V10 (punto di partenza = V9, OSSERVATO)

| Voce | V9 oggi | Raggiungibile con le voci misurate | **Budget V10 proposto** | Note |
|---|---:|---:|---:|---|
| GLB totale grezzo | 9,41 MB | 7,10 MB (V9) / 7,61 MB (exp-urb) | **≤ 7,5 MB** | il target del brief 4–6 MB è un obiettivo, non un risultato: sotto 7,1 MB servono split (P12) o rinunce di qualità |
| GLB totale gzip (reale su Pages) | 5,80 MB | 3,85 MB / 4,09 MB (exp-urb) | **≤ 4,2 MB** | |
| Texture nel GLB | 3,66 MB | 2,30 MB | **≤ 2,3 MB** (≤ 2,0 con P5-pitch + P6 selettivo) | memoria GPU STIMATA 125 MiB → ≤ 110 MiB con P6 selettivo |
| Geometria (attributi + indici) | 5,00 MB | 4,06 MB | **≤ 4,3 MB** | le geometrie V10 aggiungono +0,1…+0,6 MB: margine di soli ≈ 0,25 MB sopra V9 ottimizzato, ogni aggiunta va compensata |
| JS (gzip) | 268 KB (20 + 248) | — | **≤ 290 KB** | HEAD è 275 KB; escludere `cladding-v10` dalla build pubblica (≈ −6 KB gz) |
| HDRI (asincrono) | 668 KB gz | 190–410 KB | **≤ 410 KB** (768×384) | 512×256 solo dopo il test del cielo |
| Percorso critico desktop (primo frame) | 6,22 MB gz | 4,27 MB | **≤ 4,3 MB gz** (≈ 1,7 s a 20 Mbit/s, 6,8 s a 5 Mbit/s: STIMATI) | |
| Percorso critico mobile | 6,22 MB (stesso) | 4,27 MB | **≤ 3,0 MB gz**, richiede P12 (scheletro ≈ 2,3 MB gz + 0,43 MB JS/font ≈ 2,7 MB, STIMATO) | senza split il mobile paga come il desktop |
| Trasferimento totale prima visita | 7,06 MB gz | ≈ 4,85 MB | **≤ 5,0 MB** | |
| Deploy: file inutili | 3,45 MB | 0 | **0** | P4 |

## 4. Ordine consigliato e rischi aperti
1. **P4** (rischio zero, file del Lead) e **P14** (preload).
2. **P1+P2** da integrare in `scripts/optimize-v4.mjs` (mia competenza; non applicato per non alterare il GLB di produzione senza il test visivo, che richiede Chrome): `png2jpeg` per PNG opachi non-normal ≥ 20 KB e `roundMantissa` pos15/uv17 prima della scrittura Meshopt, dopo il `dedup`/`prune` esistente. Accettazione: catture A/B su pose fisse → diff immagini → validatore → test `v7-photoreal` (il limite 9 MiB non sarebbe più vincolante).
3. **P3** dopo il test visivo del cielo; **P6 selettivo** dopo catture ravvicinate.
4. **P12** solo se il budget mobile ≤ 3 MB è obbligatorio: è l'unico intervento con rischio funzionale.
Rischi aperti: (a) la parte «visiva» è PSNR/SSIM su texture e deviazioni in metri, **non** un confronto renderizzato; (b) i GLB sperimentali cambiano mentre li misuro (snapshot datato 2026-12-11 16:4x); (c) i tempi sono aritmetici; (d) se `optimize-v4.mjs` viene rieseguito dal `.blend`, P1/P2 vanno riapplicati.

## 5. Script riproducibili (`outputs/v10-experiment/payload/`)
`run-all.sh` (orchestrazione) · `inventory-dist.mjs` · `glb-raw.mjs`, `glb-audit.mjs`, `glb-transfer.mjs`, `attr-usage.mjs`, `split-analysis.mjs` · `extract-textures.mjs`, `tex-experiment.py`, `tex-measure.py`, `tex-downscale.py`, `hdr-experiment.py` · `geom-quant-experiment.mjs`, `apply-recompress.mjs`, `glb-diff.mjs` · `js-modules.mjs` + `vite.payload.config.mjs` (build in cartella scratch, mai in `dist-*`). Dati grezzi in `payload/data/`.
