# HANDOVER.md — stato e ripresa del progetto

> **CHECKPOINT V10 R3 (2026-12-12) — PUBBLICATA come preview sperimentale su richiesta/approvazione esplicita del proprietario.** gh-pages: vedi `git log origin/gh-pages -1`; precedenti: `43b7c42` (R2, sorgente `bbe50f3`), `c6d0362`, `4ebfea9` (recuperabili con push forzato esplicito, solo su richiesta). Ramo `milestone/v10-photographic-commercial-showcase`. Risparmio crediti: max 2 sub-agenti, niente nuove attività grafiche. **R3:** (1) URL pulito: `src/release-config.js` è la fonte unica dei default (modello `r3-all`, camera `smooth`, ecc.), nessun `replaceState`, vecchi link equivalenti, override sperimentali solo con `?debug=1`/`?exp=1`; build versionata (GLB con hash, `?v=` su texture/HDRI), 9,65 MB. (2) 3D mobile: tabella condizioni→fallback in `docs/v10/r3/URL_E_MOBILE.md`; causa più probabile (IPOTESI, mai provata su telefono reale) = «Continua senza 3D» dopo 6 s con GLB ~10 MB (a 1,6 Mbps ~57 s), ora 20 s; recupero 3D leggero (`recovery.js`, livelli 1–2, max 2 tentativi, «Riprova 3D» conserva i posti); `diagnostics.js` (`?debug=1`, copia JSON); iPhone 11: `docs/v10/r3/LAN_IPHONE.md`. (3) Camera: `camera-motion.js` + estensioni additive di `director.js`; `smooth` default; `cinematic` e `cam=fast` solo con `?debug=1&motion=`; analisi in `docs/v10/r3/ux/` (picco 3× la media e salto di accelerazione del vecchio inOutCubic). Frame time su macchina libera NON misurati. (4) Tabelloni: DUE (estremi SE/NE della Tribuna Est), ~15×8,4 m STIMATI (`TABELLONE_EVIDENZA.md`, `stage22`). Le 34 sedute U dentro i volumi (`src/scoreboard-bays.js`) restano con ID ma sono BLOCKED = «Non vendibile» (baie aperte senza anello superiore: video 13, foto 8). (5) Panchine spostate a OVEST (`stage20`, `BENCH_Y_SIGN`): video 13, primi 6 s, dugout davanti alla tribuna con sedili rossi opposta alla Tribuna Est; il tunnel giocatori resta a est (lato non documentato). (6) Glitch posto `L-16-0089`: le ultime 2 file dell'anello inferiore (tutti i settori) hanno l'occhio dietro il corpo in cemento e sotto il mezzanino; `eyeShot` in `scene-3d.js` sposta l'occhio dell'anteprima alla riga davanti con vista libera (ID invariati; architettura non toccata). Test saltato = `selection-contours` «rapporto misure», parte solo con `CONTOUR_REPORT=1`. Test: 218/219 verdi, 1 saltato. **Rimandato (crediti):** misure PERF su macchina libera, riduzione dei 111 programmi shader, caricamento progressivo completo (`progressive-v10.js` parziale, GLB unico), consolidamento rami (i 12 rami milestone sono tutti antenati del ramo V10; non esiste `main` locale; non eliminare nulla senza autorizzazione), Safari/iPhone reali. Riprendere: `npm test`; `node scripts/v9/build-pages.mjs <dir> --with-crest`; `node scripts/v10r3-rel/check-build.mjs <dir>`; deploy solo via worktree gh-pages.
> **BASELINE E RECUPERO (2026-12-13).** La V10 R3 è la baseline funzionale. Verificato: sorgente `e0ba197` (ramo remoto allineato), Pages `678bfb5`, `build-info.json` online = `e0ba197`, modello `r3-all-web.12664e241f.glb`. Recupero SENZA force push: tag annotati `v10-r3-preview` (→ `e0ba197`) e `pages-v10-r3` (→ `678bfb5`), pubblicati su `origin`; build precedenti `43b7c42`, `c6d0362`. **Criticità residue R3 (registrate, non risolte):** (1) visuale dalle ultime due file dell'anello inferiore: l'occhio dell'anteprima è spostato di fino a 4 file in avanti (`clearEyePosition`, `scene-3d.js`) perché la posizione reale è dietro il corpo in cemento; non è la visuale fedele del posto; (2) le 34 sedute U che intersecano i due tabelloni sono marcate «Non vendibile» ma restano visibili e attraversano i pannelli nel 3D; (3) nessuna verifica su smartphone fisici (solo emulazione; la causa del 3D assente su mobile resta un'ipotesi). Prossimo filone sperimentale, isolato e senza toccare la versione pubblicata: «Iacovone Next Experience» (`docs/next-experience/`).

Scritto alla chiusura della V9 (2026-12-05). Autosufficiente: non serve la conversazione che l'ha prodotto. Regole: `CLAUDE.md`. Cronologia: `PROGRESS.md`. Lavoro aperto: `ROADMAP.md`.

## Stato in una frase
La V9 è completa, testata (153/153) e **pubblicata** su https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/ **con lo stemma ufficiale** (scelta esplicita del proprietario, senza autorizzazione scritta del club). La V10 non è iniziata e non esistono rami V10.

## V10 IN CORSO (2026-12-05) — fermata al checkpoint di approvazione dei campioni
Ramo `milestone/v10-photographic-commercial-showcase` (da `4bf33a1`, HEAD V9). **Nulla di V10 è pubblicato né deve esserlo senza richiesta.** Consegnati due campioni, **in attesa dell'approvazione visiva del proprietario**: rivestimento metallico (`?clad=A|B|C`, default = V9) e un edificio urbano fotografico (GLB separato, visibile con `?glb=pilot` solo nel dev server o nella build LAN). Documenti: `docs/v10/` (`V10_REFERENCE_INVENTORY`, `V10_PHOTOGRAPHIC_AUDIT`, `V10_ARCHITECTURAL_DISCREPANCIES`, `V10_MATERIAL_PILOT`, `V10_ENVIRONMENT_PILOT`, `V10_PERFORMANCE_REPORT`, `V10_ASSET_PIPELINE`, `V10_VISUAL_QA`, `V10_AGENT_ORCHESTRATION`). Le reference reali (12 foto + 2 video) sono in `~/Desktop/Iacovone/03-Reference/reference-reali-iacovone` (originali, intoccati) e in `private/references/iacovone/` (ignorata da git). Non estendere i campioni al resto del modello prima dell'approvazione. Nove agenti in `.claude/agents/iacovone-*.md`. Anteprima per il telefono: `docs/v10/V10_PERFORMANCE_REPORT.md` (sezione LAN). Stemma: le build V10 usano lo scudo neutro; online resta lo stemma ufficiale pubblicato dal proprietario in V9 (vedi nota sotto).

## Dove sta cosa (verificare sempre con git, i riferimenti qui sotto sono quelli di chiusura)
```bash
cd ~/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4
git status --short                 # atteso: pulito, salvo outputs/iacovone-viewer/.DS_Store (non tracciato, non committare)
git rev-parse v9-stable^{commit}   # 242b587 = V9 stabile; la build pubblicata è 40e9a88 (= 242b587 + prove/documenti + opzione --with-crest)
git log --oneline -5
git log origin/gh-pages -3         # 4ebfea9 = build pubblicata con stemma; 37938cd = stessa V9 con scudo neutro; f7433d8 = build pre-V9
```
- Ramo di lavoro: `milestone/v9-advanced-graphics-performance` (da 7b49ba5 = tag `v9-baseline-premium-mobile`). Altri tag: `v5.1-stable`, `v9-stable` (annotato, su 242b587).
- Build online precedente (con stemma ufficiale): `gh-pages` f7433d8, sorgente 46a8873. La V9 la sostituisce; per tornare indietro serve un push forzato esplicito (`git push origin f7433d8:gh-pages --force-with-lease`), **solo su richiesta del proprietario**.
- Il ramo sorgente V9 e il tag `v9-stable` risultano **solo locali** (nessun push dei rami sorgente è stato richiesto; `origin` ha solo i rami fino a V7 e `gh-pages`). Pubblicarli è una decisione del proprietario.
- Non esiste un ramo `main` locale.

## Come riprendere (5 minuti)
```bash
cd outputs/iacovone-viewer
npm install && npm test                        # 153/153
python3 start_viewer_v9.py                     # http://127.0.0.1:8767/  (stemma ufficiale solo qui, da private/)
npm run build                                  # dist-premium
node scripts/v9/build-pages.mjs dist-pages && node scripts/v9/audit-dist.mjs dist-pages ../../docs/v9/dist-audit.json
```
Aprire `http://127.0.0.1:8767/?debug=1` per il pannello diagnostico (renderer, backend, GPU, FPS, frame P50/P95, draw call, triangoli, DPR, profilo, memoria JS se misurabile). `window.__iacovone` espone lo stato (`state()`, `introReport()`, `perfReport()`, `skipIntro()`, `setTodTarget()`…) usato dagli script di validazione.

## Che cosa è stato consegnato in V9 (dettagli nei documenti)
- Ambiente: suolo/strade/marciapiedi/cordoli ricostruiti alla radice, terreno graduato, 8 edifici professionali (pilota + 7, LOD0/1/2, **stimati**), 18 strutture piccole (`docs/V9_ENVIRONMENT_PILOT.md`).
- Prestazioni: render a richiesta, gestione memoria (0 crescita in 20 cicli), profili e governor adattivo, adattatore renderer, diagnostica (`docs/V9_PERFORMANCE_BASELINE.md`, `V9_MOBILE_COMPATIBILITY.md`).
- Asset: GLB valido (0 errori Khronos), un solo GLB, nessun duplicato (`docs/V9_ASSET_PIPELINE.md`, `docs/v9/dist-audit.json`).
- Intro cinematografica 3,8 s / 3,0 s, interrompibile, senza replay (`docs/V9_CINEMATIC_INTRO.md`).
- Giorno/notte: salto di luminanza a tod 0,5 eliminato; niente passata ombre per frame (`docs/V9_INTEGRATION_AND_DEPLOY.md` §4).
- Valutati e **non adottati** in produzione: WebGPU, Babylon, KTX2 (`docs/V9_RENDERER_COMPARISON.md`, `V9_ASSET_PIPELINE.md`).

## Decisioni e perché
| Decisione | Motivo |
|---|---|
| Build pubblica **con stemma ufficiale** | Prima pubblicata neutra (nessuna autorizzazione scritta del club, come chiedeva il brief V9); poi, alla domanda esplicita, il proprietario ha risposto «Ripristina stemma» (2026-12-05) assumendosi la responsabilità. Variante `build-pages.mjs --with-crest`. Resta aperta l'autorizzazione scritta del club (ROADMAP P0.1). |
| WebGL2 in produzione | WebGPU alla pari su questa scena (hero 7,3 vs 7,5 ms), Babylon più lento; copertura browser e rischio. |
| Nessun KTX2 | ETC1S −0,6 MB ma +0,6 MB di decoder e perdita qualità; UASTC +4,6 MB. |
| Intro unica e breve, senza rotazione | Brief V9: stadio grande dal primo frame, 3–4 s, niente 360°, interrompibile. |
| `ENV_SWAP` invece di crossfade fra ambienti | Fix minimo senza nuovi asset; il crossfade completo (e il cielo notturno) sono in ROADMAP P1.4. |
| gh-pages via worktree separato | Non cambiare ramo nella cartella condivisa. |

## Limiti noti (onesti)
- **Nessun telefono reale misurato.** «Mobile» = viewport 390×844, DPR 2, touch emulati su GPU Apple M1 reale (ANGLE/Metal), non SwiftShader.
- Lo stemma ufficiale è online senza autorizzazione scritta del club (responsabilità del proprietario). `crest/` esiste solo nel ramo `gh-pages`; la sorgente è `outputs/iacovone-viewer/private/taranto-crest.png` (non tracciata: va conservata a parte).
- Smoke mobile: 2 prove su 7 consecutive-al-desktop non hanno caricato la scena (causa non accertata, vedi `docs/V9_INTEGRATION_AND_DEPLOY.md` §8).
- Cielo notturno senza stelle; nessuna finestra illuminata di notte; hero piccola in orizzontale su telefono (844×390); un frame da 33–41 ms nel mobile emulato sotto il loader; un frame da 45 ms mai riprodotto in immersiva notte; favicon 404 (preesistente).
- Payload gzip +17 % rispetto alla build pre-V9. GLB a ~30 KB dal budget.
- Altezze e facciate degli 8 edifici pilota: stime. Orientamento: ingresso reale da verificare (audit aperto, non invertire).
- `npm audit` (solo dev): 4 moderate in strumenti a riga di comando, correzioni non applicate perché comportano rotture.

## Prove (tutte versionate in `docs/v9/`)
`intro/` (MP4, fotogrammi, confronti prima/dopo, `behaviour.json` 14/14) · `flow/` (percorso UI completo, console senza errori) · `final/` (hero, incroci, strada, orbita 360° a due elevazioni) · `pilot/`, `before/`, `small/` (confronti) · `perf/` (baseline per fase, idle, memoria, `tod-*`) · `dist-audit.json`, `smoke-local-*.json`, `live-smoke-*.json` (build pubblicata).

## Trappole già incontrate
- I test «di fonte» cercano pattern nel codice (es. `heroDirection = (…)` in `test/v7-live-review.test.js`): rifattorizzando, aggiornare il test con motivazione, non indebolirlo.
- Per un primo frame deterministico dell'intro usare `introPlan()`; il loader svanisce in 520 ms.
- Misure di frame: a 60 Hz P50 = 16,7 ms significa «nessun frame perso», non «la GPU impiega 16,7 ms»; il costo reale è la colonna «fermo» (render + `readPixels`).
- `sed -i` su macOS richiede `''`; usare Python per edit di testo.
- Comandi lunghi in background; mai `stash`/`reset`/cambio ramo nella cartella condivisa.
