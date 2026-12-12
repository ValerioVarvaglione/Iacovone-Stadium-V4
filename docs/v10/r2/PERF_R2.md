# PERF_R2: notte, transizioni, banco di misura (ciclo R2, 2026-12-12)

Solo misure e proposte: nessun file di `src/` è stato modificato. Classi: OBSERVED = misurato in questa esecuzione; ESTIMATED = interpretazione; UNKNOWN = non verificato.

## Ambiente (OBSERVED)

- Apple M1, 8 GB. Chrome 158 headless, GPU reale `ANGLE (Apple, ANGLE Metal Renderer: Apple M1)` (registrata in ogni JSON). **Non è uno smartphone.** Desktop 1440x900 DPR1; il «mobile» è **solo emulato** (390x844 DPR2 touch sulla stessa GPU desktop).
- Sito pubblicato: `https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/?nc=1` (rediretto a `?glb=exp-all&clad=P&env=v10&lp=low&int=v10&cam=fast`); profilo AUTO = MEDIUM, DPR 1, `lp=low`. Dev 5199 equivalente: stessi numeri di luminanza; 52 programmi invece di 45 (la dev ha modifiche non committate: `scene-3d.js`, `seats.js`).
- Altri agenti usavano la macchina: i tempi hanno rumore (tra due esecuzioni identiche lo stesso frame fermo varia fino al 40 %, vedi `perf/before-run1-vs-run2.md`). Campioni piccoli (2-4 ripetizioni); un Chrome alla volta, chiuso a fine prova.
- Script versionati in `outputs/iacovone-viewer/scripts/v10r2/`; dati in `docs/v10/r2/perf/`.

## COMPITO 1: diagnosi del night mode

### Riproduzione: l'artefatto c'è anche nella configurazione pubblicata
Stessi risultati su pubblicato e dev 5199 (`night-published.json`, `night-dev5199.json`; sweep in `tod` a passi di 0.01 e 0.002 con render + readPixels del solo canvas, UI esclusa).

**1. Taglio netto della cupola del cielo a tod ≈ 0.49-0.50 (causa principale visibile, OBSERVED).**
In `lighting-v10.js` `update()` esegue `dome.material = w > 0.002 ? domeMaterial : originalDomeMaterial`. La cupola V10 è solo diurna (`uNight` dichiarato e mai usato, nessuna dissolvenza) e quella V9, a tod 0.49, è già a metà strada verso la notte. Il cielo cambia quindi intero in un solo frame (giù a 0.500, su a 0.488: `domeSwapAt` registrato nel log di render).
- Vista dal posto: luminanza media -9 su ~97 (-9 %) in un passo di 0.002 di tod, **una fascia orizzontale cambia di 43.7 livelli su 255**; differenza media per pixel 9.3 (il passo peggiore è 39 volte la mediana dei passi: 2.9 volte in hero).
- Vista hero: fascia del cielo +15.3 livelli, luminanza -2.0 (-2 %). Vista orizzonte: fascia +42 livelli (luminanza media quasi invariata perché è già ~212 e il cambio è locale).
- Prova per ablazione (`night-diag.mjs`, fase D): rirenderizzando tod 0.49 con **un solo gruppo di stato** riportato al valore di 0.48, tenere fermo `dome` elimina **-9.02 di -8.96** (100 %); IBL, nebbia, luci, esposizione, materiali: |Δ| ≤ 0.1 ciascuno; tutto fermo → 0.
- Cattura: `perf/captures/pop-published-seat-2x2-before-top_after-bottom_tod048-left_049-right.jpg` (riga alta = pubblicato 0.48 / 0.49: il cielo passa da grigio-azzurro a blu scuro; riga bassa = con la correzione proposta). MAD tra i due fotogrammi 7.3 → 0.9.

**2. Cambio dell'environment map (ENV_SWAP) a tod 0.5: presente ma piccolo in luminanza (OBSERVED).**
`scene.environment` cambia mappa a 0.488/0.5 con intensità 0.04 → 1.0 (hard cut dei parametri). Nell'ablazione la vista settore (-0.25 su ~91, 0.3 %, a 0.500→0.502) è spiegata da `env` (-0.29); in hero e dal posto è sotto 0.2. La calibrazione V9 regge in luminanza. **Il colore non è stato misurato** (UNKNOWN: un salto di tinta a luminanza uguale non è escluso).

**3. Hitch del primo passaggio giorno→notte a freddo (OBSERVED, ~100 ms su un solo frame).**
- Pagina nuova, primo giorno→notte in tempo reale: intervallo massimo tra render **134.5 / 114.6 ms** (pubblicato, 2 prove) e 154.3 (dev); controllo in `night-warmup.mjs`: 65.1 / 132.5 / 79.6 / 109.2 ms (mediana 109). Il tempo CPU di `render()` resta ≤ 13 ms: il blocco non è JS ma GPU/driver (creazione pipeline Metal al primo uso dello stato notturno: ESTIMATED, non isolato).
- Primo frame notturno diretto (render + readPixels): 107 / 42 / 25 / 22 ms (pubblicato) contro ~15 ms a regime.
- `renderer.info.programs` **non cambia** (45 → 45): non è compilazione di nuovi programmi three.js né bake PMREM (0 chiamate a `PMREMGenerator` durante le transizioni).
- Da caldo: p50 16.7, p95 17.5, max 18 ms, 0 frame > 33 ms, ~78 frame per 1.4 s (60 fps): il passaggio è fluido.
- **Riscaldamento in pagina** (`setTod(1)`, render, `setTod(0)`, render, 10-28 ms di costo, 4 coppie alternate): massimo intervallo del primo giorno→notte **17.7 / 32 / 17.8 / 30.2 ms (mediana 30) contro 109 ms** del controllo.

**4. Ombre, dirty flag, render on demand, memoria (OBSERVED).**
- Rigenerazioni della shadow map durante le transizioni: **0** su 16 transizioni (la correzione V9 «niente `shadowDirty` in `applyTod`» regge). La luce solare resta `castShadow` per tutta la transizione (nessun cambio del flag nel log).
- A transizione finita: 0 render in 1 s (il loop si ferma).
- 20 cicli giorno↔notte (setTod diretto + render): programmi/geometrie/texture costanti (72/237/59 dopo aver visitato le viste; `grew: false`).
- Costo a regime per tod (render + readPixels, rumoroso): hero 14 ms di giorno, 15 di notte; vista orizzonte (solo cielo e terreno) 1.8 ms di giorno contro ~8 ms di notte (ESTIMATED: cupola procedurale V9 + luci puntuali sul terreno, non isolato).

**5. Orizzonte.** Gradiente massimo per riga nella vista orizzonte: 0.39-0.42 a tod 0-0.4, 0.63-0.93 tra 0.5 e 0.8, di nuovo 0.4 a 1: nessun salto discontinuo nella linea d'orizzonte oltre al taglio della cupola (punto 1); l'aumento 0.5-0.8 è una linea più netta (fog/ground notturni), non un pop.

**6. Scoperta collaterale, grave: il governor AUTO può causare uno stallo di secondi (OBSERVED, 3 volte su ~50 transizioni registrate).**
Quando una finestra di 90 frame ha p95 > 30 ms (basta un hitch isolato da ~400 ms o un carico esterno), `QualityGovernor` abbassa MEDIUM → LOW; `applyProfile()` pone `sun.castShadow = false` e **tutti i programmi con ombre vengono ricompilati (45 → 69-72)**. Registrato dentro una transizione: `profile MEDIUM>LOW`, programmi 45→69, un frame da **6 363 ms** (`night-warmup-published.json`, run WARM 3) e uno da 7 758 ms in `night-published.json` (rep 1; una prima esecuzione, poi sovrascritta, ne aveva registrato uno da 6.9 s). Riprodotto in isolamento con `shadow-toggle.mjs` (spegnere `castShadow` a runtime): primo frame **9 301 / 387 / 926 ms** (programmi 45→72), contro **82 / 99 / 101 ms** se si precompila una volta a caricamento con `castShadow=false` (costo del precompile 163 / 313 / 231 ms, +34 programmi). Succede anche mentre si registra uno schermo (la screencast fa salire il p95): per questo le registrazioni usano `?quality=MEDIUM`.

### Correzioni minime proposte (le applica il Lead; il blocco notte/atmosfera è del collega ML)

**A. Dissolvenza continua della cupola** (`src/lighting-v10.js`). Prototipo in pagina (`night-proto.mjs`, `night-proto-cost.mjs`): la cupola V9 resta sotto, la V10 sfuma con alpha = `w` (lo stesso peso già usato dal resto del modulo). Risultato: salto massimo di fascia vista dal posto 43.7 → 1.2, hero 15.3 → 0.8, orizzonte 42 → 0.7; luminanza dal posto -8.96 → +0.55 per passo. Costo ms/frame nel rumore (±5 ms con carico); a `w ≥ 0.999` la cupola è la stessa di oggi.
```diff
-const domeMaterial = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...skyUniforms(preset, new THREE.Vector3(0, 1, 0), { disc: 1 }), uNight: { value: 0 } }, vertexShader: SKY_VERT, fragmentShader: DOME_FRAG });
+const domeMaterial = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...skyUniforms(preset, new THREE.Vector3(0, 1, 0), { disc: 1 }), uNight: { value: 0 }, uOp: { value: 1 } }, vertexShader: SKY_VERT, fragmentShader: DOME_FRAG });
+// la cupola V9 resta sotto: nessuno scambio di materiale, quindi nessun taglio
+const underDome = dome ? new THREE.Mesh(dome.geometry, originalDomeMaterial) : null;
+if (underDome) { underDome.renderOrder = -11; underDome.frustumCulled = false; underDome.name = 'SKY_dome_v9'; scene.add(underDome); }
 // DOME_FRAG
-  uniform float uNight;
+  uniform float uNight; uniform float uOp;
-    gl_FragColor = vec4(c, 1.0);
+    gl_FragColor = vec4(c, uOp);
 // update(tod)
-    if (dome) dome.material = w > 0.002 ? domeMaterial : originalDomeMaterial;
+    if (dome) { const fading = w < 0.999; domeMaterial.transparent = fading; domeMaterial.uniforms.uOp.value = fading ? w : 1; dome.material = domeMaterial; dome.visible = w > 0.002; }
+    if (underDome) { underDome.visible = w < 0.999; underDome.position.copy(dome.position); }
```
Nota: `underDome.position` va riallineato anche nel loop (`sky.mesh.position.copy(camera.position)` in `renderFrame`): oppure aggiungere `underDome` come figlio **e** non nascondere `dome` (variante provata con `--child`, stessi numeri). `transparent` cambia la variante del programma: includere un frame a tod 0.3 nel warm-up (B) così non si compila al primo uso.

**B. Warm-up dello stato notturno** (`scene-3d.js`, fine di `prewarmInteriors()`, dietro il loader; costo misurato 10-28 ms):
```diff
+  // warm-up: disegna una volta lo stato notturno e uno intermedio, poi torna al giorno (nessun hitch al primo giorno→notte)
+  const savedTod = tod; for (const t of [1, 0.3]) { tod = t; applyTod(); renderer.render(scene, camera); } tod = savedTod; applyTod();
```
**C. Precompila la variante senza ombre del sole** (stessa funzione) e non valutare il governor durante una transizione di tod:
```diff
+  if (sun.castShadow) { sun.castShadow = false; try { renderer.compile(scene, camera); } catch {} sun.castShadow = true; }   // +160-310 ms, +34 programmi: il passaggio a LOW non ricompila più (9 s / 387 / 926 ms → ~100 ms)
 // adaptResolution()
-  const change = governor.evaluate({ now: performance.now(), busy: director.active || document.hidden });
+  const change = governor.evaluate({ now: performance.now(), busy: director.active || document.hidden || Math.abs(tod - todTarget) > 0.002 });
```
Non provato end-to-end (solo le due parti in pagina: precompile + toggle). Non cambiare `ENV_SWAP`: il suo effetto in luminanza è ≤ 0.3 %.

## COMPITO 2: registrazioni reali (`docs/v10/r2/video/`)

Metodo: CDP `Page.startScreencast` (JPEG q70, 1024x640, un frame compositor su due) su Chrome headless desktop con GPU reale M1 (non smartphone), pagina pubblicata, `?quality=MEDIUM` fissato; timestamp originali dei frame → `ffmpeg` (`/opt/homebrew/bin/ffmpeg`, libx264 crf 28, 30 fps costanti). In alto a destra un overlay con etichetta e `tod`. Script: `record-transitions-r2.mjs`. Percorso Esterno→Settore→Anello→Area→Anteprima con `go()` (le stesse chiamate della UI), `cam=fast`. La statistica dei frame viene dai render dell'app **durante la registrazione** (la screencast aggiunge costo: è un limite superiore; i numeri non registrati sono nel Compito 1).

| Clip | KB | Durata | Frame app p50 / p95 / max (ms) | > 33 ms / > 50 ms | frame persi (stima) | max CPU render |
|---|---|---|---|---|---|---|
| `day-night-published.mp4` | 260 | 3.9 s | 16.7 / 23.3 / 27.1 | 0 / 0 | 3 | 2.4 ms |
| `night-day-published.mp4` | 295 | 3.9 s | 16.7 / 17.5 / 17.7 | 0 / 0 | 0 | 2.1 ms |
| `path-day-published.mp4` | 1084 | 7.0 s | 16.8 / 29.3 / 205.7 | 7 / 4 | 50 | 121 ms |
| `path-night-published.mp4` | 1102 | 9.3 s | 16.7 / 26.1 / 105.0 | 4 / 3 | 20 | 24.7 ms |

I percorsi **non sono privi di hitch** nemmeno senza governor (frame fino a 205 ms nel giorno, 105 nella notte; i programmi passano da 45 a 47 al primo ingresso nel settore): non attribuiti a una funzione, campione unico, con screencast attiva. Dati: `video/recordings-published.json`.

## COMPITO 3: banco di misura

- `bench-r2.mjs <url> <label> [--mobile] [--quality LOW|MEDIUM|HIGH] [--cpu N] [--out f.json]`: 5 pose (hero, facciata ravvicinata, tabellone, visuale dal posto, cielo/orizzonte), draw call, triangoli, programmi, geometrie, texture, ms/frame (mediana di 2 serie x 15 render con readPixels, ombra non rigenerata = costo a regime), payload KB (CDP Network), heap dopo GC, GPU, UA, data, risoluzione, DPR.
- `compare-r2.mjs a.json b.json [--out t.md]`: tabella markdown prima/dopo (file con `runs` = mediana dei run; più file separati da virgola). `profiles-table-r2.mjs`: tabella LOW/MEDIUM/HIGH.
- **Posa «tabellone» = PLACEHOLDER**: camera a 45 m davanti al riquadro di `SIGN_screen_body` (insegna con schermo del modello attuale); BT-A sta rifacendo il tabellone: sostituire con `--poses file.json`.
- Prima (V10 pubblicata), `perf/before-published.json`, 2 esecuzioni consecutive, desktop M1, DPR1, MEDIUM:

| Posa | ms/frame run 1 / run 2 | draw call | triangoli | programmi |
|---|---|---|---|---|
| hero | 15.0 / 13.1 | 131 | 375 064 | 45 |
| facciata | 14.8 / 9.3 | 127 | 370 371 | 45 |
| tabellone (placeholder) | 12.8 / 7.4 | 122 | 371 883 | 45 |
| dal posto | 16.1 / 15.0 | 93 | 958 969 | 47 |
| cielo/orizzonte | 5.4 / 8.1 | 3 | 27 348 | 47 |

Payload a regime 7 110 KB (di cui GLB 5 857 KB, compresso da Pages), caricamento 19.5 s / 8.4 s (rete, non confrontabile con la dev), heap dopo GC 37.1 MB, geometrie 117-125, texture 58-59. **Il rumore tra run identici arriva al 40 %** (facciata, tabellone): confrontare solo differenze maggiori, con più run. Il frame dal posto (15-16 ms) è vicino al limite dei 16.7 ms anche su M1 desktop.
- Profili in **emulazione mobile** (390x844 DPR2 sulla GPU desktop, nessun telefono; `perf/mobile-emu-profiles.md`, un run per profilo):

| Posa | LOW (DPR 1) | MEDIUM (DPR 1.5) | HIGH (DPR 2) |
|---|---|---|---|
| hero | 10.5 ms · 235 call · 282k tri | 15.6 · 131 · 361k | 13.2 · 131 · 361k |
| dal posto | 10.1 · 88 · 339k | 9.1 · 89 · 959k | 12.6 · 89 · 959k |

LOW disegna più draw call (lastre di fila al posto dei sedili) ma meno triangoli; a parità di scena i tre profili restano tutti tra 2.5 e 15.6 ms su questa GPU, quindi **non dicono nulla sul 30 fps di uno smartphone** (UNKNOWN).

## Cosa NON è stato verificato
Nessun telefono fisico; nessun GPU time (timer query non usati); colore del salto IBL; causa del hitch GPU da ~100 ms al primo frame notturno (solo il rimedio è provato); correzioni A-C non applicate né provate nel sorgente (solo in pagina); hitch dei percorsi di camera non attribuiti; costo del tabellone vero (posa placeholder); campioni piccoli, macchina con carico esterno.

## Riproduzione
```
cd outputs/iacovone-viewer
node --experimental-websocket scripts/v10r2/night-diag.mjs <url> <label> [--reps 3]
node --experimental-websocket scripts/v10r2/night-proto.mjs <url> <label> [--child]
node --experimental-websocket scripts/v10r2/night-warmup.mjs <url> <label>
node --experimental-websocket scripts/v10r2/shadow-toggle.mjs <url> <label>
node --experimental-websocket scripts/v10r2/record-transitions-r2.mjs <url> --tag published
node --experimental-websocket scripts/v10r2/bench-r2.mjs <url> <label> [--mobile --quality LOW]
node scripts/v10r2/compare-r2.mjs before.json after.json --out tabella.md
```
