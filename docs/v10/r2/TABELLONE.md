# R2 — Tabellone (BT-A) · 2026-12-12 · NON definitivo, nessun valore è un rilievo

Sorgenti: `outputs/v10-experiment/stages/stage22_scoreboard_v10.py` (geometria), `outputs/iacovone-viewer/src/scoreboard-v10.js` (CanvasTexture), render `outputs/v10-experiment/render_sb.py`, catture `scripts/v10r2-bta/`. Build di prova: `build.sh r2-sb stage17_building_photo_v10 stage22_scoreboard_v10 stage19_envelope_v10` (stage19 per ultimo, ordine verificato). Anteprima: `?glb=r2-sb&sb=v10&clad=P&env=v10`.

## 1. Cosa mostrano le reference (private; nessun fotogramma è riprodotto)
| Voce | Classe | Evidenza |
|---|---|---|
| Numero | OSSERVATO: **1** schermo nel filmato 13 (t ≈ 8–12 s e ≈ 17 s, due passaggi di camera). IGNOTO: un secondo schermo (altra testata, lato ovest): non filmato. Le 12 foto non lo mostrano (foto 8 notturna: nessuno schermo visibile nel campo inquadrato). | fotogrammi 13 a 8,5 s e 10 s |
| Lato | OSSERVATO: sulla tribuna col mosaico TARANTO (= Tribuna Est, VERIFICATA da stampa in `sector-evidence.js`), dal lato in cui il mosaico inizia (la «T»): estremità **nord** della tribuna. STIMATO: la posizione laterale esatta (±12 m): la prospettiva dal campo non dà la coordinata lungo la tribuna. | idem |
| Orientamento | OSSERVATO: frontale verso il campo (ovest). | idem |
| Dimensioni | STIMATO **12,0 × 6,75 m** (±35 %), proporzioni 16:9 OSSERVATE (≈1,6–1,7). Metodo: rapporto con gli spicchi di seduta, altezza dell'anello (17 file × 0,4 m ≈ 6,8 m), fascia pubblicitaria (≈1–1,5 m). Nessun oggetto di scala, prospettiva non corretta. | idem |
| Tipo display | OSSERVATO: pannello nero rettangolare piatto, spento, nessuna griglia di pixel visibile. STIMATO: matrice LED (passo, fornitore: IGNOTI). Non è un tabellone elettromeccanico (nessun elemento meccanico visibile). | idem |
| Struttura / aggancio | OSSERVATO: davanti al traliccio d'acciaio della struttura posteriore, sopra la fascia blu dell'anello; capriate del tetto sopra. IGNOTO se appeso al tetto o appoggiato al traliccio. STIMATO nel modello: 3 montanti posteriori + corde + diagonali, passerella con parapetto, 4 tiranti alle capriate principali, 2 tiranti ai montanti del tetto. | idem |
| Anello superiore | OSSERVATO: nella baia dello schermo **non c'è anello superiore** (traliccio a vista). Il modello mantiene l'anello continuo (gli ID dei posti non cambiano): lo schermo è quindi collocato SOPRA il retro dell'anello superiore, appeso sotto le capriate. È una compromissione dichiarata. | idem |

**Posizione nel modello (STIMATA, non definitiva):** centro bx = +38 m, piano del display by = −62,0 (three: x = 38, z = +62), spigolo inferiore z = 17,6 m, superiore 24,35 m. Proprietà personalizzate sugli oggetti: `v10_position_status = ESTIMATED`, `v10_display_size_m`, `v10_scoreboard`. Sostituisce il vecchio `SIGN_screen_body/face` della V9 (scatola 10 × 4,2 m sul lato **ovest** a metà lunghezza, priva di evidenza); non c'è duplicato.

## 2. Asset Blender
`V10SB_display` (1 quad, UV 0..1; u cresce da sinistra a destra visto dal campo; materiale vetro scuro `V10SB_display_mat` con un'immagine 4×4 segnaposto sullo slot emissivo solo per far esportare le UV), `V10SB_cabinet` (cornice 0,28 m, cassa 1,0 m, 11 alette posteriori, cappa, bordo di servizio), `V10SB_structure` (3 montanti, 4 correnti, X, passerella+parapetto, 4 tiranti, 2+2 controventi). Categoria `SCOREBOARD`, `v6_group trusses`, host `ROOF` (copiati dall'oggetto V9): spariscono con la copertura. **1066 triangoli** (2 + 216 + 848), 3 materiali, 3 oggetti.

## 3. Viewer (`src/scoreboard-v10.js`, `?sb=v10`, solo dev/LAN)
- CanvasTexture 640×360 (16:9) come `emissiveMap`, `flipY=false`. Disegno **solo** alla creazione, a ogni `setContent` che cambia il contenuto e una volta quando i webfont sono pronti: nessun loop, nessun video; il render on demand resta (`requestRender()` dopo il ridisegno). Verificato: `setContent` con contenuto identico → 0 ridisegni; con contenuto nuovo → 1 (contatore `redrawCount()`).
- `SCOREBOARD_CONFIG` (JSON): `headline`, `home/away {name, badge, score, color}`, `clock`, `period`, `lines[]`, `sponsorStrip[]`, colori, `emissive {day, night}`. Default neutro: «Concept visivo non ufficiale», «SQUADRA A / B», badge a lettera, nessun logo o sponsor reale. API: `setContent(patch)`, `reset()`, `setNight(tod)`, `window.__scoreboard`.
- Emissività controllata: 0,9 di giorno → 1,8 di notte, sincronizzata in `mesh.onBeforeRender` (solo un uniform; nessun hook in `applyTod`). Verificato: 0,9 → 1,8 con `setTod(1)`.
- Visibilità: verificata con `scripts/v10r2-bta/vis-check.mjs`: i tre oggetti passano visibile/opacità 1 (explore) → invisibili/0 (settore) → di nuovo visibili.
- **Hook in `scene-3d.js` (2 righe, Edit localizzati):** import dinamico `SB_V10` (accanto a `INT_V10`, in fondo al file) e `SB_V10?.createScoreboard({ stadium, getTod: () => tod, requestRender })` dopo `INT_V10?.tuneModel(stadium)`.

## 4. Misure (macchina: Mac M1 8 GB, Chrome headless; **solo conteggi**, nessun tempo)
| | r2-ext (senza tabellone nuovo, vecchi box) | r2-sb | delta |
|---|---|---|---|
| GLB web | 9.820.364 B | 9.839.088 B | **+18.724 B** (+0,19 %) |
| triangoli (posa pitch-level) | 328.768 | 329.834 | **+1.066** |
| draw call (pitch-level) | 84 | 87 | **+3** (−2 nella posa «old-board-west» in cui i vecchi box scompaiono) |
| programmi shader | 45 | 48 | +3 (display emissivo, cabina, acciaio; compilati con la scena) |
| texture | 59 | 60 | +1 (canvas) |
Canvas 640×360 RGBA ≈ 0,9 MB di GPU + mip.

## 5. Immagini (`docs/v10/r2/scoreboard/`, 1440×900, canvas Three.js)
`threejs__before-{day,night}-*` = V10 sperimentale `exp-all` (nessun tabellone sul lato est; nella posa `old-board-west` si vede il vecchio box); `threejs__after-{day,night}-{pitch-level,mid-tier,oblique-rear,old-board-west}`; `blender__sb-*` (Eevee, geometria con schermo spento). Pose in `poses.json` (coordinate three).

## 6. Limiti e rischi
Posizione laterale, dimensioni e sistema di aggancio STIMATI; secondo schermo IGNOTO. Il display è piatto (nessuna curvatura verificata). Contenuti e colori sono segnaposto. I numeri di luminosità emissiva sono scelte artistiche, non misure. Il tabellone si vede solo con `?sb=v10`; la decisione di integrarlo nella build principale spetta al Lead. Il tabellone non è stato verificato su dispositivo mobile reale.
