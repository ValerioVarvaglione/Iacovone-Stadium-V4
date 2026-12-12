# R3 — URL pulito, configurazione di release, 3D su smartphone (REL)

> **ANNUNCIO AGLI ALTRI AGENTI (2026-12-12, fatto):** esiste `outputs/iacovone-viewer/src/release-config.js`, unica fonte della configurazione di release.
> `import { config, flag, RELEASE } from './release-config.js'`; `config().params` è un `URLSearchParams` con i valori EFFETTIVI (default di release + override ammessi).
> Nuove funzioni R3: aggiungi la chiave a `RELEASE` con il default **approvato** e leggila con `params.get('nome')` / `flag('nome')`; **non** leggere più `new URLSearchParams(location.search)`.
> In dev (`:5199`) un indirizzo senza parametri ora dà la build di release (r2-all + tutto il V10); `?release=off` riporta la baseline V9 (solo dev/LAN). I parametri sperimentali in produzione contano solo con `?debug=1` o `?exp=1`.
> Chiavi ancora in esperimento (es. `?motion=`, `?prog=`) non hanno default imposto: passano così come sono in dev, LAN o `?debug=1`. **UX e ASSET**: quando le funzioni sono approvate aggiungete `motion: '…'` / `prog: '…'` a `RELEASE` (una riga).

Classi di affidabilità: **OSSERVATO** (misurato/visto qui), **VERIFICATO** (documento o fonte citata), **STIMATO**, **IGNOTO**. Tutto ciò che riguarda smartphone è **emulato su Mac M1** (Chrome headless, viewport/DPR/touch/rete/CPU emulati): **nessuno smartphone reale, nessun Safari iOS, nessun Chrome Android è stato eseguito**.

## 1. URL pulito (TASK 1)

**Prima:** `build-pages.mjs --v10` iniettava in `index.html` uno script che, a ogni apertura senza parametri, faceva `history.replaceState` aggiungendo `?glb=r2-all&clad=P&env=v10&lp=low&int=v10&cam=fast&sb=v10&sky=B&night=r2`, e abilitava le funzioni solo con `VITE_PILOT_PREVIEW=1`.

**Ora:**
- `src/release-config.js` contiene `RELEASE` (model `r2-all`, clad `P`, env/int/sb `v10`, lp `low`, cam `fast`, sky `B`, night `r2`, veg `on`, led `soft`, pcss `on`) e `config(search)`: puro, non tocca mai `location` né `history`. Il build pubblicato **non contiene più alcuno script di redirect**; l'indirizzo resta `https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/` (OSSERVATO: index.html e bundle senza `replaceState`; `check-build.mjs` e `test/r3-build.test.js` lo verificano a ogni build).
- Le funzioni V10 sono **incluse di default** (chunk `environment-v10`, `interior-v10`, `scoreboard-v10` caricati in parallelo al GLB, ciascuno in try/catch: se un chunk manca il 3D parte senza quel modulo e il guasto compare in `?debug=1`). `VITE_PILOT_PREVIEW` non serve più alla build pubblica (resta riconosciuto solo come interruttore "anteprima sperimentale" nei test).
- **Politica degli override** (`USER_KEYS` / `EXPERIMENTAL_KEYS` in `release-config.js`):

| Parametro | Produzione senza debug | Produzione con `?debug=1` o `?exp=1` | Dev `:5199` / anteprima LAN |
|---|---|---|---|
| `debug quality scene intro theme crest renderer recovery exp` | valgono | valgono | valgono |
| `glb clad env lp int cam sb sky night veg led pcss hdri` (+ qualunque altra chiave sperimentale, es. `motion`) | **ignorati** (la pagina è identica) | valgono | valgono |
| `glb=<nome>` | solo il modello spedito; altrimenti **si ricade sul modello di release** (un vecchio link `?glb=exp-all` non porta più a un 404 → 2D) | idem | qualunque `public/v10/<nome>-web.glb` |
| `release=off` | ignorato | ignorato | baseline V9 (comportamento pre-R3 di un indirizzo vuoto, per gli script di confronto) |

- **Vecchi link condivisi** (`?glb=r2-all&clad=P&env=v10&lp=low&int=v10&cam=fast&sb=v10&sky=B&night=r2`): in produzione producono la stessa configurazione effettiva dell'indirizzo pulito e **non riscrivono l'URL** (test `r3-release.test.js`: confronto `params` identici; `check-build.mjs` lo ripete sulla build reale).
- **Build non di release** (`npm run build` → `dist-premium`, avviatore locale): senza metadati di release la configurazione ricade sulla baseline V9 (nessun GLB inesistente richiesto).
- **Versionamento e cache** (GitHub Pages serve tutto con `Cache-Control: max-age=600`, non configurabile):
  - GLB: `v10/r2-all-web.<sha256-10>.glb` (nome = contenuto; cambia solo se cambia il file). JS/CSS: hash di Vite. Texture e HDRI (caricati per nome da `public/`): `?v=<hash del contenuto>` iniettato al build (`ASSET_REV`, `assetUrl()`); ogni build pubblicata scrive `build-info.json` (commit, data, hash modello).
  - `index.html` è l'unico file non versionato: dopo un deploy una copia in cache può restare fino a 10 minuti. Se riferisce un chunk che non c'è più, il caricamento dinamico fallisce: **un solo ricaricamento semplice** (che rivalida `index.html`), poi 2D con motivo dichiarato (vedi §3). Consiglio al Lead (non applicato): copiare la nuova build **sopra** la vecchia in gh-pages senza cancellare subito `assets/` del deploy precedente, così le pagine in cache restano valide.
  - GLB V9 e tutti i GLB sperimentali non sono più nella build pubblicata (**1 solo GLB**, 9.944.348 B). Tolti anche i file non referenziati (`asphalt_*`, `plaster_*`, `construction_yard`, GLB V2–V5).
- **Peso OSSERVATO** (`scripts/v9/build-pages.mjs`): 17 file, **12,58 MB** su disco (baseline V9: 15,35 MB). Prima visita misurata dal server di prova: **11,39 MB** trasferiti, di cui il GLB 9,94 MB; l'HDRI (1,18 MB) **non si scarica più** perché con il cielo B (cupola e IBL propri di `atmosphere-v10`) non veniva usato: confronto pixel a 3 pose (`scripts/v10r3-rel/hdri-diff.mjs` + `image-diff.py`) = differenza media 0,08/255, 0,10 % dei pixel > 8 (è il testo fps del pannello debug), cioè nessuna differenza visibile (OSSERVATO). `?hdri=on` ripristina il vecchio comportamento per A/B.
- **Controllo automatico** `scripts/v10r3-rel/check-build.mjs <dist> [--remote=<url>]` (chiamato dal builder): `ok:false` se un riferimento del bundle non esiste, se compare un redirect, se i default del bundle ≠ `build-info.json`, se il vecchio link ≠ indirizzo pulito, se la produzione può risolvere al GLB V9, se c'è più di un GLB o un file non referenziato; con `--remote` scarica ogni URL referenziato via HTTP e segnala ogni non-200. `scripts/v9/audit-dist.mjs` → `ok: true` sulla build di release (la sua regola «ogni GLB citato nel codice deve essere spedito» è stata affinata solo per le build con `build-info.json`: i percorsi `${base}v10/${nome}-web.glb` e V9 sono irraggiungibili dalla configurazione di release, dimostrato da `check-build`; senza `build-info.json` la regola V9 resta identica).

## 2. P0 — il 3D non parte su smartphone (TASK 2)

### 2.1 Tutte le vie verso il 2D (codice letto, `main-premium.js` / `scene-3d.js` / `renderer-adapter.js` / `index.html`)

| # | Condizione | Messaggio mostrato (prima → ora) | Causa possibile | Classe |
|---|---|---|---|---|
| 1 | `?scene=0` | nessuno → `scene-off` | scelta dell'URL | OSSERVATO (codice) |
| 2 | nessun WebGL (`getContext('webgl2')` e `('webgl')` nulli) | nessuno | browser/WebView senza WebGL, GPU in blacklist, Lockdown Mode iOS, risparmio energetico | OSSERVATO (codice + emulato) |
| 3 | **solo WebGL1** (il controllo accettava `webgl` ma three r181 richiede WebGL2) | «Impossibile avviare la scena 3D…» (dopo un'eccezione in `new WebGLRenderer`) → ora subito `no-webgl2` con motivo «only WebGL1» | iOS ≤ 14 (WebGL2 disattivato di default), WebView datate | OSSERVATO (emulato) |
| 4 | **WebAssembly assente** → `MeshoptDecoder`/GLB `EXT_meshopt_compression` obbligatoria (OSSERVATO: `extensionsRequired` nel GLB) | «Impossibile caricare il modello 3D» dopo 2 ricaricamenti inutili → ora `no-wasm` subito | Lockdown Mode iOS (WebAssembly disattivato, STIMATO: non verificato qui), WebView ristrette | OSSERVATO (emulato `delete window.WebAssembly`) |
| 5 | `import('./scene-3d.js')` rifiutato | «Impossibile avviare la scena 3D» → ora `import`: un ricaricamento, poi 2D | chunk 404 per index.html in cache dopo un deploy (finestra ≤ 10 min), rete caduta, **browser che non analizza il bundle** (Safari ≤ 14: sintassi più recente; OSSERVATO con esbuild `--target=safari14` che fallisce) | OSSERVATO (404 iniettato) |
| 6 | `startScene` lancia: `createRenderer` (contesto non creato: antialias/`high-performance`, troppi contesti aperti), `MeshoptDecoder.ready` rifiutato, errore sincrono d'avvio (es. PMREM) | idem → ora `renderer-create` / `startScene` → recupero | GPU/driver, memoria, contesti WebGL esauriti (iOS ne concede pochi) | OSSERVATO (contesto negato per `antialias:true`) |
| 7 | GLTFLoader `onError`: rete, 404, risposta HTML al posto del GLB, parse | «Impossibile caricare il modello 3D» → `glb` (retry con recupero) / `asset-missing` (un ricaricamento, poi 2D) | copertura mobile, GLB in cache incoerente con il JS (nome non versionato fino a R2), 404 | OSSERVATO (404 iniettato) |
| 8 | **eccezione in `onModel`** (tutta la preparazione del modello è un blocco sincrono: texture canvas, moduli V10, batching, `urban-policy`, `renderer.compile`…) | stesso messaggio del GLB (prima il GLTFLoader catturava e chiamava `onError`) → ora `onModel` → recupero | qualunque TypeError su API assente; **`Array.prototype.at()` (sector-geometry.js, urban-policy.js) non esiste su iOS 15.0–15.3**: corretto con `src/compat.js` | OSSERVATO (canvas 2D nullo iniettato); `.at` STIMATO come causa reale possibile, non riprodotto su iOS |
| 9 | contesto WebGL perso e non ripristinato entro 4 s | «Impossibile caricare il modello 3D» → `context-lost` | pressione di memoria, app in background. **Bug certo corretto:** il conto dei 4 s partiva anche a pagina in background e scadeva prima del ritorno dell'utente (iOS perde il contesto in background) → 2D permanente; ora il conto parte solo a pagina visibile | OSSERVATO (test unitario + `loseContext()`) |
| 10 | (nuovo) modello scaricato ma scena non pronta dopo 45 s | — → `processing-timeout` → recupero | GPU lenta/compilazione degli shader | non osservato (soglia da PERF, in SwiftShader senza GPU la preparazione dura 2,2 s) |
| 11 | tocco su «Continua senza 3D» | «Anteprima 3D saltata» → `voluntary`, **ora compare dopo 20 s (prima dopo 6 s)** e offre «Riprova 3D» | il GLB pesa 9,9 MB: a 1,6 Mbps il download dura ~50 s, il pulsante era visibile quasi sempre su rete mobile | OSSERVATO (cronologia sotto) |
| — | **non portano al 2D**: errori di compilazione/link degli shader (three li scrive in console; la mesh non si vede, ma `renderer.compile` e il warm-up sono in try/catch), texture oltre `MAX_TEXTURE_SIZE` (three le ridimensiona), HDRI o moduli V10 non caricati (si prosegue senza), `renderer.render` che lancia dentro il ciclo (non c'è try/catch in `renderFrame`: la scena si **blocca**, non passa al 2D) | | | OSSERVATO (codice) |

### 2.2 Cosa ho riprodotto davvero (`scripts/v10r3-rel/mobile-lab.mjs`, Chrome headless M1, viewport 390×844 @3×, touch emulato)

| Scenario | Esito OSSERVATO |
|---|---|
| baseline, indirizzo pulito `?debug=1` | 3D in 4,8 s su localhost, 111 programmi shader, 0 richieste fallite (a parte `/private/taranto-crest.png` su localhost, assente in pubblico) |
| rete 4G (9 Mbps/170 ms) | 3D a 12 s (GLB 1,6→11,1 s); messaggio «Sto scaricando… 10 MB» a 6 s, nessun pulsante |
| rete 1,6 Mbps/150 ms («slow 4G») | **57 s** al 3D (JS 6 s + GLB 50 s); pulsante «Continua senza 3D» a 20 s (a 6 s nel vecchio codice) |
| rete 1,6 Mbps/562 ms («fast 3G») | 59 s, stessa cronologia |
| CPU 4× più lenta | 3D in 3 s, nessun guasto; warm-up shader 0,9 s |
| **senza GPU** (`--disable-gpu`, SwiftShader/Vulkan software) | **3D parte a livello 0**: scena pronta a 6,6 s (warm-up 2,2 s), intro lenta; nessun timeout scattato |
| seconda visita (cache `max-age=600` come GitHub Pages) | 1 sola richiesta (404 del crest locale), 0 B scaricati, 1,7 s |
| WebGL2 assente / solo WebGL1 | 2D immediato, causa `no-webgl2`, niente pulsante «Riprova» |
| WebAssembly assente | prima: 2 ricaricamenti inutili poi 2D (`glb`); ora `no-wasm` immediato |
| GLB 404 | un ricaricamento semplice, poi 2D `asset-missing` + «Riprova 3D» |
| chunk `scene-3d` 404 una volta | ricaricamento semplice → 3D normale (OSSERVATO: 1 richiesta fallita, poi 3D a livello 0) |
| chunk `scene-3d` 404 sempre | 2D `import` dopo un ricaricamento |
| creazione contesto negata con `antialias:true` | recupero livello 1 (senza MSAA) → **3D leggero attivo** |
| eccezione transitoria in `onModel` (livello 0) | livello 1 → 3D leggero |
| eccezione permanente (canvas 2D nullo) | livello 1 → livello 2 → 2D con «Riprova 3D»: **esattamente 2 tentativi**, nessun ciclo |
| contesto WebGL perso senza ripristino, con 2 posti scelti | dopo 4 s ricarica a livello 1, **posti ancora selezionati** (`L-00-0000`, `L-00-0001`), 3D attivo |
| «Riprova 3D» da 2D con 2 posti scelti | ricarica, posti conservati in `sessionStorage`, nuovo ciclo da livello 1, di nuovo ≤ 2 tentativi |
| `getParameter` ridotto (MAX_TEXTURE_IMAGE_UNITS=8, VARYING=8, MAX_TEXTURE_SIZE=2048) | 3D parte: **non è una riproduzione dei limiti reali** (cambia solo ciò che three legge, non ciò che la GPU compila) |

### 2.3 Budget degli shader (la domanda sui limiti GPU) — `mobile-lab.mjs budget`
Strumentato `linkProgram` in Chrome M1/ANGLE-Metal (111 programmi a fine caricamento, compresi seduta, gradinata e varianti trasparenti): **massimo 10 sampler per programma** (3 programmi oltre 8, nessuno oltre 12), **≤ 103 vettori uniform** (vertex+fragment, conteggio prudente), **≤ 12 varying** (stima da sorgente con preprocessore dei `#ifdef`), 6 attributi. Minimi garantiti da **WebGL2**: 16 unità texture, 15 varying, 224 uniform fragment / 256 vertex. Quindi un dispositivo che offre WebGL2 conforme **non dovrebbe** fallire sui limiti di sampler/varying/uniform (OSSERVATO sui valori, STIMATO come conclusione: un driver difettoso resta IGNOTO). Il livello 1 riduce i programmi a **43** (livello 2: 42) contro 111.
Altri controlli: nessun `FloatType` con filtro lineare (`OES_texture_float_linear` non serve: HDRI/PMREM/vegetazione usano half-float, lineare di base in WebGL2); `RGBELoader` non viene più eseguito col cielo B; l'unico render target multisample è il half-float 4× del `captureImpostor` della vegetazione (richiede `EXT_color_buffer_float/half_float`: se manca three scrive un errore ma non lancia: impostor incompleti, non 2D; IGNOTO su iOS); memoria GPU delle texture del GLB ≈ 126 MB (41 immagini, una da 2560×1700; STIMATO come RGBA8+mip), lontana dai limiti di un iPhone 11 ma non verificata.

### 2.4 Bug concreti trovati/corretti
1. **Pulsante «Continua senza 3D» dopo 6 s** su un modello da 10 MB: su rete mobile compare quasi sempre (OSSERVATO: a 1,6 Mbps il caricamento dura 57 s). Ora: messaggio esplicito a 6 s, pulsante a 20 s, «Riprova 3D» dopo la scelta. **È la causa più probabile del caso segnalato ma resta un'ipotesi**: non so cosa abbia premuto/visto l'utente.
2. **Perdita del contesto in background** → 2D permanente dopo 4 s (corretto, `watchContext`).
3. **WebGL1 accettato come «3D disponibile»** (corretto: 2D immediato con motivo).
4. **`Array.prototype.at`** su iOS 15.0–15.3 (corretto con `compat.js`); pagina morta su browser che non analizzano il bundle: ora un messaggio dopo 12 s invece di un caricamento infinito (`index.html`).
5. Moduli V10 caricati **in sequenza prima** dell'avvio del download del GLB (3 round trip): ora in parallelo.
6. Probe `getContext('webgl2')` non rilasciato: ora `WEBGL_lose_context` subito (iOS concede pochi contesti).
7. Richiesta di `/favicon.ico` (404 a ogni prima visita): ora icona `data:`.
8. Il report di diagnostica includeva lo **user agent completo**: ora solo browser/OS/versioni.
Cause **non verificabili qui** (IGNOTE): comportamento di Safari iOS/Chrome Android reali, pressione di memoria di iOS (kill della scheda: il codice la rileva al boot successivo e passa al livello +1, **mai osservata davvero**), WebView in-app (Instagram/Facebook), Lockdown Mode, Low Power Mode, GPU Mali/Adreno specifiche, rete reale dell'utente.

## 3. Recupero 3D leggero (TASK 3)

`recovery: 0|1|2` in `release-config.js` (`?recovery=N` per prova manuale; la sequenza automatica usa `sessionStorage`, `src/recovery.js`):

| Livello | Cosa cambia | Cosa resta |
|---|---|---|
| 1 «leggero» | DPR ≤ 1, senza MSAA né `high-performance`, ombre off (qualità LOW), niente cladding analitico (materiale V9 base), niente ambiente V10 (cielo, notte, vegetazione, LED, interni, tabellone), niente HDRI, niente intro, LOD LOW | stadio GLB 3D, selezione settori, visuale dal posto, giorno/notte |
| 2 «minimo» | come 1 con DPR 0,75, **nessun PMREM** (`scene.environment` nullo, metalness limitata a 0,2, luce ambiente) | idem |
Misure OSSERVATE (Chrome M1 emulato mobile, un solo run informativo, non una misura di prestazioni): livello 0/1/2 → programmi 111/43/42, texture 65/58/56, DPR 1,5/1/0,75; settore e visuale dal posto funzionano a tutti e tre (catture di verifica non versionate, in una cartella temporanea).

**Sequenza** (`recovery.js`, test `r3-recovery.test.js`): tentativo normale → errore/timeout/contesto perso → ricarica a livello 1 → (se fallisce) ricarica a livello 2 → **2D** con banner «Vista 2D attiva · Riprova 3D». Massimo 2 tentativi automatici; WebGL2/WebAssembly assenti → 2D subito; file mancante/cache obsoleta → **un** ricaricamento semplice poi 2D; senza `sessionStorage` funzionante **non si ricarica** (niente cicli); una scheda uccisa durante il caricamento (record ancora «loading») passa al livello successivo. «Riprova 3D» apre un nuovo ciclo (da livello 1 se il 0 aveva fallito, da 0 se la scelta era volontaria). La selezione dei posti e il settore viaggiano nel record (verificato: posti presenti dopo recupero, dopo «Riprova» e dopo ricaricamento).
Il livello riuscito resta per la sessione (`lastGood`), così un refresh non ripete il tentativo fallito.

## 4. Diagnostica `?debug=1` (TASK 4) — `src/diagnostics.js`
Il pulsante «Copia report JSON» ora esiste anche in modalità 2D e nei guasti (prima solo a scena avviata). Schema `iacovone-debug-report/2`: versione build (id = commit+hash modello, data, modalità), configurazione effettiva e override ignorati, browser/OS/versioni (senza UA), schermo/DPR/memoria/rete, WebGL (`UNMASKED_RENDERER` se disponibile, limiti, estensioni, WASM/SIMD, `isSecureContext`), **motivo esatto del 2D** (`mode3d.fallback2D`: causa, messaggio, fase, livello, decisione), recupero (livello, tentativi, record), tempi (`mainStart … sceneLoaded`), asset caricati e **falliti** (+ resource timing), errori shader, eventi di contesto, buffer di 50 errori (`console.error`, `window.onerror`, `unhandledrejection`, risorse, `vite:preloadError`) e il `perfReport` della scena. Nessun IP, cookie o UA completo. Su `http://` (anteprima LAN) `navigator.clipboard` manca: il pulsante prova `execCommand` e altrimenti mostra il JSON in un riquadro da selezionare a mano.
`window.__r3` (`cfg`, `diag`, `record()`, `report()`) è un hook di sola lettura per test e assistenza.

## 5. Test e strumenti (TASK 5)
- `npm test`: nuovi `test/r3-release.test.js` (default = release, vecchi link, modello inesistente, override, baseline, recupero, nessun `replaceState`, nessuna lettura sparsa di `location.search`), `r3-recovery.test.js` (sequenza, selezione, nessun ciclo, crash, `watchContext` in background, `createRenderer`, classificazione), `r3-diagnostics.test.js`, `r3-build.test.js` (build reale in cartella temporanea + `check-build`, con casi negativi). Ripuntato (con motivazione scritta nel test) solo `v10-material.test.js` «ambiente V10 spento di default»: la decisione del proprietario lo ha reso il default.
- Scenari coperti (emulazione): URL pulito, link vecchio, prima visita senza cache, visita successiva (cache), rete lenta (4G, 1,6 Mbps, 3G), caricamento interrotto (404/chunk), recupero dopo errore, desktop, senza GPU. **Safari iOS e Chrome Android: non eseguibili qui, solo emulati/analizzati nel codice.**
- `scripts/v10r3-rel/`: `check-build.mjs`, `mobile-lab.mjs` (scenari, rete/CPU/GL), `recovery-views.mjs`, `hdri-diff.mjs`, `image-diff.py`. LAN: vedi `LAN_IPHONE.md`.

## 6. Modifiche proposte fuori dai miei file / hunk toccati in `scene-3d.js`
Hunk miei in `scene-3d.js`: import (`release-config`, `diagnostics`), `CFG` e `createRenderer(...recovery)`, `renderer.debug.onShaderError`, `watchContext` (callback diag), `capMetal`/luce ambiente/`envs` (recovery 2), blocco HDRI condizionato da `CFG.hdri`, `dprMax` con tetto di recupero, `CLAD_VARIANT`, `assetUrl` (HDRI + 2 texture), blocco di boot (moduli V10 in parallelo al GLB, `host.onError(error, stage)`, `heartbeat`), 3 `diag.mark`, `perfReport` (device senza UA, merge diag), guardia del pulsante debug. Anche `seat-geometry.js` (1 riga `assetUrl`).
Proposte: (a) PERF/UX: `renderFrame` senza `try/catch` → una eccezione blocca la scena senza passare al recupero: catturare, contare 3 errori consecutivi e chiamare `host.onError(err, 'onModel')`; (b) ASSET: il GLB parte solo dopo il chunk `scene-3d` (6 s su 1,6 Mbps): un `<link rel="preload" as="fetch" crossorigin>` nell'`index.html` anticiperebbe il download, ma il modo corretto di far coincidere la richiesta con `FileLoader` non è verificabile qui su Safari (rischio di doppio download da 10 MB): non fatto; (c) UX: `premium.css` usa `color-mix()` (Safari ≥ 16.2) senza alternative; (d) PERF: `initialProfile` su Safari riceve `deviceMemory` indefinito (default 8): gli iPhone partono da MEDIUM, non da LOW.

## 7. Documenti permanenti: testo proposto (il sistema ha negato la modifica diretta di `CLAUDE.md` e `AGENTS.md`: da applicare a cura del Lead)
**CLAUDE.md**, nuova sezione prima di «Comandi»:
> ## Configurazione di release (R3, 2026-12-12)
> `outputs/iacovone-viewer/src/release-config.js` è l'**unica** fonte dei default: l'indirizzo pubblicato non riceve parametri (nessun `replaceState`), le funzioni V10 approvate sono il default; i parametri sperimentali (`glb clad env lp int cam sb sky night veg led pcss` e ogni chiave non d'uso) valgono in produzione solo con `?debug=1` o `?exp=1` (sempre in dev/LAN). Non leggere `location.search` altrove: usa `config().params` / `flag()`; le nuove funzioni aggiungono la loro chiave a `RELEASE` con il default approvato. Recupero del 3D (`recovery` 0|1|2, `src/recovery.js`, massimo 2 tentativi, poi 2D con «Riprova 3D» che conserva i posti) e diagnostica `?debug=1` (`src/diagnostics.js`): `docs/v10/r3/URL_E_MOBILE.md`.

e nei «Comandi»: `node scripts/v9/build-pages.mjs dist-pages` (build di release, lancia `scripts/v10r3-rel/check-build.mjs`); `node scripts/v10/build-lan-preview.mjs && python3 scripts/v10/serve-lan.py dist-lan-v10 --qr` (telefono in rete locale, `LAN_IPHONE.md`); `node --experimental-websocket scripts/v10r3-rel/mobile-lab.mjs <scenario> --dist=dist-pages` (emulazione guasti mobile).
**AGENTS.md**, verifiche standard: dopo `build-pages.mjs` aggiungere «`check-build.mjs` `ok: true` (lo lancia il builder); nessun parametro nell'indirizzo».
**HANDOVER.md / PROGRESS.md**: a fine ciclo R3 (cifre: `npm test` 217 test, 214 verdi, 2 rossi non miei, 1 saltato; build 12,58 MB, 1 GLB 9.944.348 B).
