# V10 R2 — Campione di baking (PBR & BAKING PIPELINE, punto 8)

Ruolo: ASSET (asset-pipeline-engineer), 2026-12-12. Ramo `milestone/v10-photographic-commercial-showcase`. Nessun commit, nessun file di `src/` toccato.
Classi: **OSSERVATO** (misurato da me), **STIMATO** (calcolo/interpretazione), **IGNOTO**. Macchina: MacBook M1 8 GB, Chrome headless su `ANGLE Metal Renderer: Apple M1` (WebGL 2.0). **Nessun telefono**: i tempi sono di GPU desktop; il mobile non è stato nemmeno emulato in questa prova. Durante le misure di frame time un altro agente aveva Chrome aperto sulla stessa GPU: rumore ±0,3 ms (OSSERVATO come dispersione tra ripetizioni).
Le texture sono derivate dal NOSTRO modello procedurale (nessuna foto riprodotta). Dimensioni e dettagli del campione sono **STIMATI** (valori di prova, non rilievo): il campione misura la pipeline, non il dettaglio reale dello stadio.

## 1. Campione
Tre pezzi sul centro del campo (`V10BK_*`, un solo oggetto LP `V10BK_atlas`, un materiale, 66 triangoli, 114 vertici, categoria copiata da `PITCH_base`; ID/orientamento intatti):
| Pezzo | Descrizione | HP (OSSERVATO) | Pixel atlante |
|---|---|---|---|
| P1 campata di pelle | 2,40 × 3,60 m, due strisce da 1,20 m, rilievo a cuscini rombici (cella 0,18 m, come `cladding-v10.js`), giunto a sormonto + scanalatura, bordi arrotolati, nervatura con rivetti, colature di ruggine | 1.920.000 tri (griglia 3 mm) | 512×768 (4,7 mm/px) |
| P2 gradinata in cemento | 3 gradini × 2,40 m: giunti di casseforme, fori dei tiranti, smusso sul nasello, scheggiature, fessura capillare, porosità | 603.600 tri (4 mm) | 512×~430 (4,7 mm/px) |
| P3 piastra d'appoggio | 0,90 × 0,90 m: piastra su malta, 4 rondelle + dadi + estremità bullone, graffi, macchie di ruggine | 259.200 tri (2,5 mm) | 512×512 (1,8 mm/px) |
Totale HP **2.782.800 triangoli → LP 66**. Atlante 1024² (87,5 % utilizzato): colore sRGB, normale tangente OpenGL, ORM (R = AO cotto, G = rugosità, B = metallo: lo stesso imballaggio dei PBR V6/V7, `optimize-v4.mjs` lo riusa come occlusione). Margine di bake 16 px.
Cycles **CPU** (8 GB): normale 1,8 s, AO (64 campioni) 9,9 s, colore 10,5 s, rugosità 11,4 s, metallo 10,8 s, lightmap 2×~2 s (OSSERVATO; la costruzione HP ≈ 1,8 s).

## 2. Confronto per tecnica (camere identiche, canvas Three.js 1440×900)
Catture in `docs/v10/r2/baking/` (`threejs__<variante>__<vista>.jpg`, riquadri `board__*`, render Cycles `blender__{hp,lp,lpflat}__*`, dati `baking-measure*.json`, `baking-analysis.json`, `encode-matrix.json`). Viste: `wide`, `skin` (1,7 m), `stair`, `plate`, `far` (45 m).
Varianti: **c0** = LP + colore + rugosità/metallo; **n** = c0 + normale cotta; **nao** = n + AO cotto (ORM.R); **geo** = nessuna mappa, geometria HP grossolana (12/8/6 mm, 315.600 tri); **lm_dbl**, **lmsky_ao**, **lm_only** = lightmap; **probe** = sonda riflessi; **sep** = 3 mesh/3 materiali con ritagli dell'atlante.

### 2.1 Normal bake high → low
| Misura | skin | stair | plate |
|---|---|---|---|
| Cycles, SSIM sul pixel del campione, LP senza normale → HP | 0,755 (19,7 dB) | 0,971 (35,6 dB) | 0,836 (23,2 dB) |
| Cycles, LP + normale cotta → HP | **0,976 (34,8 dB)** | **0,988 (36,2 dB)** | 0,828 (23,4 dB) |
| Three.js, energia di dettaglio (|Laplaciano| medio) c0 → n → geo (12–6 mm) | 1,72 → **3,65** → 2,48 | 2,92 → **4,20** → 3,58 | 2,41 → **3,52** → 2,44 |
Lettura (OSSERVATO): sulla pelle la normale cotta ricostruisce il rilievo (`board__blender-lpflat-lp-hp__skin.jpg`: LP+bake ≈ HP). Sulla piastra, vista dall'alto e metallo a specchio, **nessun guadagno misurabile** (l'HP differisce per sagoma e ombre dei dadi, che la normale non ricrea; le HP sono fogli aperti, senza testate: le SSIM di `stair`/`plate` sono limiti inferiori). Anche la geometria a 12 mm resta meno dettagliata della mappa a 4,7 mm.
Costo: frame time **non distinguibile dal rumore** (isolato, vista `skin` a tutto schermo: c0 1,71–1,82 / n 1,80–1,87 / nao 1,91 ms; vista `far`: 0,25–0,30 ms per tutte), programmi shader: c0 e n +1 (primo draw 27 ms contro 8–11), nao +0 (stessa chiave di cache di materiali già presenti). Geometria al posto della mappa: **+1,2 … +1,7 ms** a frame intero (7,25–7,36 contro 5,59 `skin`; 7,27 contro 6,0 `far`), isolato 3,2/1,77 ms contro 1,9/0,27; GLB compresso Meshopt **1.913.572 B (745.925 gz)** per 315.600 tri, contro 258.613 B di normale JPEG q92.
**Codifica** (`encode-matrix.json`, normale 1024², lossless 829 KB): JPEG q92 4:4:4 **258.613 B** (errore medio 0,83°, p99 3,5°); JPEG q85 167.967 B (1,07°/4,9°); **AVIF q75 79.599 B (1,11°/5,1°)**; WebP q92 111.690 B (1,40°/10,4°); JPEG q78 (percorso di `optimize-v4`) 72.495 B (1,76°/11,9°); palette 256 colori (percorso `optimize-v4` per PNG opachi) 336.298 B (0,66° medio ma **massimo 40°**). Decodifica in Chrome (M1, `createImageBitmap`, mediana): JPEG q92 14 ms, AVIF q75 6,7 ms, PNG 9,4 ms (1024²). IGNOTO su telefono.
**Verdetto: ESTENDERE SOLO dove** il dettaglio è unico e piccolo (giunti, rivetti, piastre, cemento con difetti) e visto da < ~5 m, mai come texture unica su tutta la pelle. Costo di scala (STIMATO dal campione): 14,5 m² di superficie dettagliata = 1024² × 3 mappe = **16 MiB GPU** e **≈ 0,42 MB** nel GLB → ~1,1 MiB GPU e ~29 KB per m²; 100 m² unici costerebbero ~110 MiB GPU, oltre il budget (la V9 ne ha ~125 STIMATI). La pelle ripetuta (~640 m di perimetro, altezza non misurata) resta alla mappa tileabile/procedurale già in `cladding-v10.js`.

### 2.2 Ambient occlusion cotta
OSSERVATO: luminanza media del campione n → nao: skin −0,5 %, stair −2,7 %, plate −0,9 %; pixel con differenza > 6/255: 1,5 % / 4,8 % / 2,2 % (p99 fino a 27/255 sulla gradinata, ai nasi e alle fessure: `board__threejs-ao-diff-x10__*`). Frame time 0, programmi 0, byte: il canale R dell'ORM è già incluso (113.479 B per tutto l'ORM, JPEG q85, errore R medio 0,7 %). In piena luce l'AO attenua solo la luce indiretta (IBL/hemi): effetto piccolo di giorno. Il viewer ha già l'AO a vertice (`COLOR_0`, stage11) per le grandi forme.
**Verdetto: ESTENDERE SOLO come canale R di un ORM già presente** (zero byte e zero draw in più); **NON** produrre mappe AO dedicate. Giova nel cemento sotto tettoia e di notte (non misurato la notte a parte).

### 2.3 Lightmap (UV2)
Cotte in Cycles su UV1 smart-project 256² (sole 2,8 come `sun.intensity` e direzione di `sunOffset`; cielo ambiente 0,6 STIMATO; occlusori di prova: terreno e una tettoia sopra la gradinata, **non** geometria dello stadio).
| Variante | stair | plate | Esito |
|---|---|---|---|
| lm_dbl (lightmap giorno SOPRA sole+hemi+IBL dinamici) / nao | **×1,21** | **×1,20** | doppio conteggio: +20 % di luminanza |
| lmsky_ao (visibilità cielo come `aoMap` canale 1) / nao | ×0,98 | ×1,00 | compatibile, ma = un AO a bassa risoluzione |
| lm_only (luci dinamiche spente) / nao | ×0,54 | ×0,48 | senza il resto della scena resta buio e non segue giorno/notte |
Di notte (`tod=1`): `skin` dinamica 46,3, lightmap-only 4,5 (OSSERVATO): la luce cotta è congelata. Sul metallo (`skin`, `plate`) la lightmap diffusa non contribuisce (diffuso ≈ 0).
Costo: +1 programma e primo draw 48 ms (contro 8); servono UV2 uniche non sovrapposte: **+8 B/vertice** → se applicate a 393.250 vertici ≈ +3,1 MB grezzi, ≈ +1,9 MB Meshopt / +0,85 MB gz (STIMATO dal rapporto della TEXCOORD_0 V9). Non c'è un'estensione glTF per la lightmap: nel GLB di prova viaggia nello slot emissivo (solo per conservare `TEXCOORD_1`; `emissiveFactor` azzerato da `finalize-glb.mjs`) e `src/` dovrebbe riassegnarla a `lightMap` canale 1.
**Verdetto: NON ESTENDERE.** Il sole è fisso ma l'intensità, la luna, l'IBL e i riflettori cambiano con `tod` (`applyTod`), quindi una luce cotta con sole/cielo è incompatibile con il ciclo giorno/notte e raddoppia il contributo. Unica forma ammessa: **occlusione del cielo (senza sole) come `aoMap` su UV1**, già coperta dall'AO a vertice; per evitare doppi conteggi: nessun `lightMap` con luci/IBL dinamici accesi.

### 2.4 Riflessi ambientali precalcolati (sonda)
Sonda runtime: `CubeCamera` 256² half-float dal punto (−1;1,8;0) con il campione nascosto + `PMREMGenerator.fromCubemap`, assegnata come `envMap` solo al materiale del campione (`envMapIntensity` = `environmentIntensity`; la `scene.environment` HDRI resta per tutto il resto).
OSSERVATO: sulla pelle (`board__threejs-nao-probe__skin.jpg`) la luminanza scende da 165 a 90 e il riflesso diventa verde-campo in ogni cuscino: l'HDRI generico non sa che la parete poggia sull'erba. Sulla piastra differenza piccola (118 → 115 sul canale G); `wide` −21 %.
Costo: GPU 256 → cubo 3,0 MiB (liberabile) + PMREM 768×1024 half **6,0 MiB**, uguale a ciascuna delle due `scene.environment` del viewer (768×1024 half, OSSERVATO); 128 → 1,5 MiB; 512 → 24 MiB. Tempo **a freddo ≈ 4,4–4,8 s** (+20 programmi shader: 63 → 83, il passaggio nel cubo ha chiavi di programma diverse) e **a caldo 3,3–4,8 ms per il cubo + 4,9–7,8 ms per il PMREM** (128/256/512), una tantum. Frame time del campione con la sonda: invariato. Parallasse: una sonda puntuale è corretta solo vicino al suo punto; la pelle perimetrale (~640 m) richiederebbe decine di sonde.
Precalcolata offline (Cycles → HDR) NON costruita: peso STIMATO ≈ 330 KB per un 512×256 RGBE (OSSERVATO su `sky_day_1k` ridotto in PAYLOAD_PLAN, non su una sonda); vale solo per il giorno, serve una seconda per la notte.
**Verdetto: SOLO DOVE** una superficie metallica verticale/specchiante sta vicino a una grande superficie colorata che l'HDRI non conosce (campata di pelle a livello campo, cartelloni, pali delle porte): 1–3 sonde, 128–256 px, catturate dopo il pre-riscaldamento shader e rigenerate al cambio `tod` (day/night come le due PMREM esistenti). **Non** per tutto lo stadio. Doppio conteggio: il materiale con `envMap` proprio ignora `scene.environment`; mai sommare `lightMap` e sonda. Il codice (CubeCamera/PMREM) appartiene a `src/` (ML/PERF): qui solo la misura.

### 2.5 Atlante
| Misura | atlante (1 mesh) | separato (3 mesh) |
|---|---|---|
| draw call del campione (isolato) | **1** | 3 |
| materiali / immagini | 1 / 3 | 3 / 9 |
| programmi shader | +0 | +0 |
| memoria GPU texture (RGBA8 + mip, STIMATA) | 16,0 MiB (+0,33 MiB lightmap) | 14,0 MiB |
| frame time isolato `far` | 0,27–0,31 ms | 0,30–0,32 ms |
| scarto di pixel vista `far` (stessi pixel, mip diversi) | media 0,215/255, p99 5, 0,46 % dei pixel > 8 (max 40) | — |
Il margine di 16 px contiene il bleeding nei mip alti ma non lo annulla (max 40/255 ai bordi delle isole). L'atlante costa +14 % di memoria per il 12,5 % di area inutilizzata. Sul GLB il risparmio di byte è trascurabile (il PAYLOAD_PLAN P10 già lo dice): il guadagno è nelle chiamate di disegno e negli oggetti.
**Verdetto: ESTENDERE** per gli elementi hero che condividono materiale e sono cotti insieme (un atlante 1024² per gruppo, margine ≥ 16 px, 12,5 % di scarto accettato). Non fondere texture tileabili.

## 3. Payload e formati (OSSERVATO)
`public/v10/r2-bake-web.glb` = **9.876.264 B** (gzip 6.171.743) contro il controllo `r2-bake-ctl-web.glb` costruito allo stesso modo senza campione **9.438.032 B** (gzip 5.774.354): **+438.232 B grezzi, +397.389 gz**: normale 258.613 + ORM 113.479 + colore 46.258 + lightmap 16.742 (PNG palettizzato dall'ottimizzatore) + ≈ 3 KB di geometria/JSON.
**Problema dell'ottimizzatore attuale** (`scripts/optimize-v4.mjs`, non modificato da me): (1) ogni PNG opaco > 20 KB viene palettizzato a 256 colori (la normale scende da 829 KB a 336 KB e l'errore angolare massimo arriva a 40°); (2) ogni texture il cui nome termina con `_orm` e supera 512 px viene ridotta a 512 (ha dimezzato l'AO); (3) ogni JPEG è ricodificato a q78 (normale: errore p99 11,9°). Nel GLB di prova ho rimesso le codifiche volute con `bake/finalize-glb.mjs` (JPEG q85 colore e ORM, q92 normale).
**Patch proposta (file del Lead/competenza ASSET, non applicata)** in `scripts/optimize-v4.mjs`, all'inizio del ciclo sulle texture:
```js
if (/^v10bk_/.test(name)) { stats.textures.after += input.byteLength; continue; }   // baked maps are encoded by bake/postprocess + encode-matrix: never palettise / resize / re-encode them
```
Poi `finalize-glb.mjs` non serve più (ma serve ancora `emissiveFactor`, o meglio la rimozione dello slot emissivo non appena `src/` assegna la lightmap).
KTX2/Basis: **NON valutato** (nessun encoder `toktx`/`basisu` nel sistema e nessuna nuova dipendenza ammessa; il solo transcoder è già in `three/examples`). AVIF: −69 % sulla normale rispetto a JPEG q92 con errore medio 1,11° (p99 5,1°); richiede `EXT_texture_avif` (supportata da `GLTFLoader` r181 secondo PAYLOAD_PLAN) e **non è stata adottata** nel GLB di prova.

## 4. Riproduzione
```
outputs/v10-experiment/bake/run_bake.sh all                    # Cycles (sotto lock): normale, AO, colore, ORM, lightmap, HP grossolana
python3 -I outputs/v10-experiment/bake/postprocess.py          # PNG dell'atlante in work/v10/exp/bake/tex/
node outputs/v10-experiment/bake/encode-matrix.mjs             # matrice formati/errori + file in work/v10/exp/bake/enc/
outputs/v10-experiment/build.sh r2-bake stage23_bake_sample_v10   # GLB (build.sh + optimize-v4 invariati)
node outputs/v10-experiment/bake/finalize-glb.mjs work/v10/exp/r2-bake-web.glb work/v10/exp/r2-bake-final-web.glb   # rimette le codifiche; copia in public/v10/r2-bake-web.glb
outputs/v10-experiment/bake/run_render.sh                      # render Cycles HP vs LP
node --experimental-websocket outputs/v10-experiment/bake/capture-variants.mjs   # catture + frame time (server :5199, ?glb=r2-bake)
node --experimental-websocket outputs/v10-experiment/bake/measure2.mjs            # programmi, compilazione, sonda
python3 -I outputs/v10-experiment/bake/compare.py              # SSIM/PSNR, luminanza, riquadri
```
Banco di prova in pagina: `bake/page-lib.js` (nessuna modifica a `src/`). File di prova in `outputs/iacovone-viewer/public/v10/` (ignorati da git): `r2-bake-web.glb`, `r2-bake-ctl-web.glb`, `r2-bake-geo.glb`, `r2-bake-lm-*.png`, `r2-bake-enc/`.

## 5. Non verificato / limiti
Mobile (neanche emulato); decodifica e memoria GPU **reali** (solo stime aritmetiche; `renderer.info` non misura i byte); KTX2; sonda precalcolata offline e sonda notturna; AO di notte; effetto su Safari/AVIF; estensione a una vera tribuna del modello (il campione non è nel modello vero); confronto con foto reali (nessuna usata); le HP di `stair`/`plate` sono fogli aperti; rumore dei tempi ±0,3 ms con un altro Chrome attivo.
