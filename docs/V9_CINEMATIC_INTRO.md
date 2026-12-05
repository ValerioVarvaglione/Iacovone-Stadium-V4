# V9 — Introduzione cinematografica e rifinitura della camera hero

Sostituisce «partenza da ~650 m + 7 s di rotazione automatica» con **un solo movimento di 3,8 s (desktop) / 3,0 s (telefono)** che parte già con lo stadio grande, mostra la scritta IACOVONE STADIUM e si ferma sulla posa hero. Nessuna geometria è stata modificata. Codice: `src/scene-3d.js` (sezione *intro*, `introPlan`, `heroShot`), `src/director.js` (`ease.reveal`). Test: `test/v9-intro.test.js`.

## Come funziona
1. **Posa finale = hero esistente.** `heroShot({ az, el, scale })` riusa il solver `fitHero` (proietta gli 8 angoli del volume dello stadio, margine 0,94, tiene conto del pannello/foglio UI). Con `scale = 1` coincide con la posa hero della V9; l'intro non cambia la composizione finale.
2. **Arco di avvicinamento** (`INTRO_ARCS`): partenza con azimut ±6° e elevazione 15° (desktop) / 19° (telefono), scala iniziale 1,20 / 1,12 rispetto alla posa finale (cioè *più vicino a livello* e leggermente *laterale*), poi orbita lieve, salita moderata e arresto morbido. Nessuna rotazione a 360°. Desktop e telefono hanno archi **diversi** (non il ritaglio della stessa traiettoria), entrambi sullo stesso Camera Engine.
3. **Curva**: Catmull-Rom centripeta campionata a lunghezza d'arco; orientamento per quaternioni (slerp) con continuità di velocità; `ease.reveal = speedProfile(t, 0.65)` (parte già in moto, nessun fermo, decelerazione lunga e morbida). A metà percorso la scala ha un rigonfiamento del +5 % (`1 + 0.05 sin(πu)`) perché lo stadio resti intero a 1920×1080.
4. **Controllo collisioni**: `CAMERA_FLOOR = 30 m` (clamp in `onUpdate`) e verifica offline che nessun volume dell'ambiente (prefisso `STRUCT_`, edifici, strutture) intersechi il segmento camera→stadio (`blockers: {}`).
5. **Prewarm**: prima di partire si eseguono 4 render di riscaldamento (pose di inizio, 25 %, 75 %, fine) sotto il loader, così shader, ombre e texture sono pronti; `camera.lookAt(start.target)` evita che il primo frame parta dalla posa precedente. Il loader svanisce in 520 ms (`will-change: opacity`).
6. **Interrompibile**: tocco, trascinamento, rotella, tastiera o scelta settore la fermano *nello stesso istante* (la camera resta dove è, nessun salto) e consegnano il controllo a OrbitControls.
7. **Fine**: `autoRotateUntil = 0`, render a richiesta (0 frame a camera ferma), esplorazione manuale. **Nessun replay** tornando all'esterno da un settore o dall'anteprima. Con `prefers-reduced-motion` l'intro è saltata (posa hero diretta).

## Risultati misurati (Chrome headless, GPU Apple M1 reale, *non* un telefono)
| | Desktop 1440×900 | Mobile emulato 390×844 @2 |
|---|---|---|
| Durata (pianificata / misurata) | 3800 / 3806 ms | 3000 / 3007 ms |
| Frame pacing (rAF) P50 / P95 / P99 | 16,7 / 17,6 / 17,7 ms | 16,7 / 17,5 / 17,8 ms |
| Frame > 25 ms | 0 | 1 (33 ms, nei primi 100 ms, sotto il loader che svanisce) |
| Larghezza stadio sul viewport utile | 75 % → 92 % | 82 % → 94 % |
| Stadio sempre dentro il viewport (25 campioni) | sì | sì |
| Quota minima camera | 120,8 m | 176,9 m |
| Velocità di picco / accelerazione di picco | 91,8 m/s / 420 m/s² | 78 m/s |

Prima (build online f7433d8): partenza a (−430, 250, 430) ≈ 650 m, stadio a ~15 % della larghezza, terreno vuoto e limite della scena visibili nei primi fotogrammi, poi 7 s di rotazione.

Controlli comportamentali (`scripts/v9/intro-behaviour.mjs`, 14/14 **ALL PASS**, `docs/v9/intro/behaviour.json`): mouse / rotella / tocco interrompono; la camera resta ferma (0 m di salto, 0 m di deriva a 400 ms); orbita manuale dopo l'interruzione; scelta del settore a metà intro; ritorno all'esterno senza replay e senza auto-rotazione; rapporto intro invariato dopo il ritorno; l'intro termina sulla posa hero; 0 frame a riposo dopo l'intro; durata 3–4 s; reduced-motion salta l'intro.

## Prove
- Registrazioni reali (screencast CDP → MP4) e fotogrammi: `docs/v9/intro/v9-{desktop,mobile}-intro.mp4` e `*-first-frame.jpg`, `*-q1/q2/q3.jpg`, `*-final.jpg`; stesse per `live-before-*`.
- Confronti prima/dopo a fotogrammi allineati: `docs/v9/intro/compare-intro-desktop.jpg`, `compare-intro-mobile.jpg`.
- Dati: `v9-*-intro.json`, `live-before-*-intro.json`, `behaviour.json`.

## Limiti dichiarati
- Il fotogramma iniziale mostra già lo stadio ma la sua larghezza (75 %) è all'estremo basso dell'intervallo richiesto (70–85 %) per via del pannello UI laterale; sul telefono è 82 %.
- **Telefono orizzontale (844×390)**: lo stadio resta piccolo nel viewport utile (il pannello occupa molto): non risolto, vedi `ROADMAP.md` (V10).
- Il singolo frame da 33–41 ms nel mobile emulato cade sotto il loader nei primi 100 ms; non è stato osservato altrove.
- Nessuna misura su telefono reale.

## Riprodurre
```bash
cd outputs/iacovone-viewer && python3 start_viewer_v9.py            # http://127.0.0.1:8767/
node --experimental-websocket scripts/v9/intro-validate.mjs http://127.0.0.1:8767/ ../../docs/v9/intro v9 [--mobile]
node --experimental-websocket scripts/v9/intro-behaviour.mjs http://127.0.0.1:8767/ ../../docs/v9/intro/behaviour.json   # 14 controlli
npm test                                                       # include test/v9-intro.test.js
```
