# V9 — Integrazione finale e pubblicazione su GitHub Pages

Questo documento registra l'audit di integrazione con la build online, la decisione sullo stemma, il controllo degli asset, l'indagine giorno/notte e la procedura di pubblicazione. Commit sorgente della build pubblicata **40e9a88** (contiene **242b587** = tag `v9-stable` più l'opzione `--with-crest`), commit `gh-pages` **4ebfea9** (stemma ufficiale ripristinato su richiesta esplicita del proprietario); il commit `gh-pages` precedente **37938cd** era la stessa V9 con scudo neutro. URL https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/ .

## 1. Audit di integrazione con la build online
- Build online precedente: `origin/gh-pages` f7433d8, costruita dal sorgente **46a8873** (ramo con intestazione, tipografia, CTA blu istituzionali, loader, foglio mobile, scelta area, mappa posti, hero desktop, anteprima immersiva e stemma ufficiale).
- Verificato: 46a8873 è **antenato** di V9 (`git merge-base --is-ancestor`), e nessun file UI di quel ramo è stato modificato in V9 oltre a `premium.css` (solo `.intro`) e `scene-3d.js`. Non è servito alcun recupero selettivo di file: l'identità visiva dell'online è già nel sorgente V9.
- **Stemma:** la V9 è stata prima pubblicata con lo scudo neutro (37938cd) e poi, su richiesta esplicita del proprietario, con lo stemma ufficiale (4ebfea9): vedi § 2.

## 2. Stemma ufficiale — decisione
Storia: il 2026-12-05 il proprietario aveva deciso di mostrare lo stemma ufficiale sull'anteprima pubblica, **assumendosene la responsabilità** (`docs/CLUB_BRAND_AUDIT.md`: «Non risulta alcuna autorizzazione scritta del club»; file solo nel ramo `gh-pages`, cartella `crest/`, build con `VITE_PUBLISH_CREST=1`). Il brief di integrazione V9 chiede invece di **verificare l'autorizzazione e, in mancanza, usare il placeholder neutro**. Nel repository e nella documentazione non esiste alcuna autorizzazione scritta del club, quindi per la V9 si è scelta l'opzione prudente e reversibile (stemma neutro). Se il proprietario conferma di voler mantenere lo stemma sotto la propria responsabilità, il ripristino è una build con `VITE_PUBLISH_CREST=1` e la cartella `crest/` in `gh-pages` (vedi sotto). Regola (in `src/theme/theme.js`, `crestSource`):
- `localhost` / `127.0.0.1` → `private/taranto-crest.png` (cartella `private/`, **non tracciata**, servita da `start_viewer_v9.py`): preview privata con stemma ufficiale.
- host pubblico → placeholder neutro, salvo `VITE_PUBLISH_CREST=1` (mai impostato da `scripts/v9/build-pages.mjs`).
**Stato finale:** dopo la scelta esplicita del proprietario («Ripristina stemma», 2026-12-05) la build online **mostra lo stemma ufficiale**, sotto la sua responsabilità e **senza autorizzazione scritta del club**. Il file sta solo nel ramo `gh-pages` (`crest/taranto-crest.png`), mai nei rami sorgente. Per tornare allo scudo neutro: `node scripts/v9/build-pages.mjs dist-pages` (senza `--with-crest`) e pubblicare con `rsync --delete` (la cartella `crest/` sparisce). Per (ri)pubblicarlo con lo stemma serve l'autorizzazione scritta del club, poi `VITE_PUBLISH_CREST=1` + il file in `private/`. Il testo «Concept visivo non ufficiale» resta.

## 3. Controllo degli asset della build pubblica (`scripts/v9/audit-dist.mjs`, `docs/v9/dist-audit.json`)
- 19 file, 15,35 MB sul disco (stima trasferita ~14,6 MB, il GLB non è comprimibile); GLB 9.406.488 B (budget 9.437.184 B).
- Un solo GLB (`iacovone-v4-professional-web.glb`) e referenziato dal codice; **nessun duplicato**.
- Font: Inter (sottoinsieme) e Barlow Condensed 700/800, tutti OFL self-hosted; nessun altro.
- Nessun file in `private/` né stemma; nessun Babylon, WebGPURenderer, KTX2 transcoder, TSL, validatore o import dal laboratorio; nessun percorso assoluto in HTML; `.nojekyll` presente.
- Compatibilità sottopercorso: build con `--base ./`; smoke locale della build finale su `/Iacovone-Stadium-V4/` (`docs/v9/smoke-local-subpath.json`: GLB caricato, 0 errori di console; su `127.0.0.1` la regola dello stemma cerca `private/taranto-crest.png` e riceve 404 → scudo neutro, comportamento atteso solo in locale; favicon 404 preesistente). La verifica su host pubblico reale è `docs/v9/live-smoke-*.json`.

## 4. Transizione giorno/notte e «discontinuità nel cielo»
Segnalazione: scatti durante la transizione e una discontinuità visibile nel cielo.

**Misure** (`scripts/v9/tod-probe.mjs`, `tod-continuity.mjs`; `docs/v9/perf/tod-*.json`):
- La cupola del cielo **non ha cuciture geometriche**: la luminanza lungo 12 azimut e la banda dell'orizzonte sono continue.
- La discontinuità reale era un **salto di luminanza a tod = 0,5**: l'ambiente IBL passava di colpo dall'HDRI diurno al procedurale notturno (scalino di luminanza media del canvas **−27** su 255 nella vista esterna, **−16 / −18** in settore / immersiva, build online). Letto come «salto nel cielo» perché il cielo e le superfici cambiano illuminazione nello stesso frame.
- In più `applyTod` marcava `shadowDirty` a ogni frame di transizione: una passata ombre inutile per frame (80 su 80 frame) con scatti di CPU.

**Correzioni** (solo `src/scene-3d.js`, nessun asset):
1. `ENV_SWAP = { day: 0.04, night: 1.0 }`: l'intensità ambientale scende verso 0,04 prima del passaggio e riparte da 1,0 dopo, quindi lo scambio dell'IBL avviene quando il suo contributo è quasi nullo.
2. Rimosso `shadowDirty = true` da `applyTod` (il sole segue comunque il tod; la mappa ombre si aggiorna quando serve).

**Risultati dopo la correzione** (stessi script):
- Scalino massimo di luminanza fra tod adiacenti: **−4,3** (esterno), 1,8 (settore), 2,2 (immersiva) contro −27 / −16 / −18 prima.
- Frame di transizione: 0 passate ombre per frame, 0 nuovi programmi (36 → 36), P95 ≈ 17,5 ms, nessun frame segnalato (desktop e mobile emulato).
- Un singolo frame da 45 ms è comparso una volta nella transizione giorno→notte in immersiva desktop e non è più stato riprodotto: non attribuito.

**Resta (strutturale, → V10, vedi `ROADMAP.md`)**: cielo notturno procedurale senza stelle/luna; a metà transizione HDRI-giorno e procedurale-notte producono un grigio medio poco naturale; nessuna finestra illuminata di notte (serve una maschera di emissività per finestra, cioè lavoro sul GLB).

## 5. Procedura di pubblicazione (usata)
Mai cambiare ramo nella cartella condivisa: `gh-pages` si usa tramite un **worktree separato**.
```bash
cd outputs/iacovone-viewer
npm test && npm run build                               # dist-premium (tracciata)
node scripts/v9/build-pages.mjs dist-pages              # build pubblica (stemma neutro; audit-dist deve dare ok)
# variante con stemma (solo su richiesta esplicita del proprietario): node scripts/v9/build-pages.mjs dist-pages-crest --with-crest
#   (copia private/taranto-crest.png in crest/; audit-dist la segnalerebbe giustamente: non eseguirlo su questa variante)
node scripts/v9/audit-dist.mjs dist-pages ../../docs/v9/dist-audit.json
git worktree add /tmp/pages-wt origin/gh-pages --detach
rsync -a --delete --exclude .git dist-pages/ /tmp/pages-wt/ && touch /tmp/pages-wt/.nojekyll
cd /tmp/pages-wt && git add -A && git commit -m "Pubblica V9 (sorgente <hash>)" && git push origin HEAD:gh-pages
cd - && git worktree remove /tmp/pages-wt
node --experimental-websocket scripts/v9/pages-smoke.mjs "https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/?debug=1" ../../docs/v9/live-smoke-desktop.json
node --experimental-websocket scripts/v9/pages-smoke.mjs "https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/?debug=1" ../../docs/v9/live-smoke-mobile.json --mobile
```
Rollback: `git push origin f7433d8:gh-pages --force-with-lease` ripristina la build precedente (con stemma ufficiale) — solo su richiesta esplicita.

## 6. Diagnostica `?debug=1` sulla build pubblicata
Il pannello `#debug-metrics` (aggiornato ogni secondo) riporta: renderer richiesto/attivo e backend, GPU, FPS, frame P50/P95, draw call, triangoli, CPU del frame, DPR, profilo (e passo adattivo), geometrie/texture, memoria JS (`n/d` se il browser non la espone: Safari/iOS). Il pulsante «Copia report JSON» copia negli appunti: **non viene inviato nulla**. Esito sulla build online: `docs/v9/live-smoke-*.json`.

## 7. Limiti residui
Nessuna misura su telefono reale; payload gzip +17 % rispetto alla build precedente; nessuna finestra illuminata di notte; telefono orizzontale con hero piccolo; favicon 404 (preesistente); facciate e altezze degli 8 edifici pilota **stimate**.

## 8. Verifica sulla build pubblicata (2026-12-05, Chrome headless su GPU Apple M1; mobile = emulato)
Script: `scripts/v9/pages-smoke.mjs` (con `?debug=1`) e `scripts/v9/live-shots.mjs`. Dati: `docs/v9/live-smoke-desktop.json`, `live-smoke-mobile.json`; immagini: `docs/v9/live/`.
| | Desktop 1440×900 | Mobile emulato 390×844 @2 |
|---|---|---|
| Scena caricata, errori di console | sì, 0 | sì, 0 |
| Richieste / byte trasferiti | 50 / 7,03 MB | 50 / 7,02 MB (GLB 5,78 MB gzip) |
| Richieste fallite | solo `favicon.ico` 404 (preesistente) | idem |
| Richieste allo stemma | `crest/taranto-crest.png` → 200, visibile nell'intestazione (build 4ebfea9; con la build neutra 37938cd erano 0) | idem |
| Intro (durata, P95) | 3809 ms, 17,5 ms | 3004 ms, 17,5 ms (3 prove su 4: 17,4–17,5) |
| Pannello `?debug=1` | WebGL2 (webgl), GPU, fps 60, frame P50 16,7 / P95 17,5 ms, draw 108, tri 289.460, cpu 1,8 ms, DPR 1, MEDIUM, geo 104, tex 60, memoria JS 64 MB | stessi campi, DPR 1,5 |
| Report JSON | `renderer.backend/active/gpu`, `quality.profile/dpr`, `frame.p50/p95/p99/fps/cpuP50`, `scene.drawCalls/triangles`, `memory.usedJSHeapMB` presenti | idem |

**Anomalia aperta (smoke mobile):** due prove mobile (`docs/v9/live-smoke-mobile-first-attempt-unloaded.json`, `…-second-attempt-unloaded.json`) sono terminate con la scena non caricata dopo 60 s (GLB ancora in trasferimento, non fra le richieste completate). Entrambe giravano **subito dopo** la prova desktop nella stessa sequenza di script; le prove mobile lanciate da sole (5 in totale) sono tutte passate. Causa **non accertata**: può essere un artefatto dell'harness (istanze Chrome consecutive) o uno stallo di rete; non è stata osservata su un utente reale. Se un telefono reale non caricasse la scena, partire da qui. Screenshot della build online con stemma (hero giorno/notte, desktop e mobile): `docs/v9/live/v9-live-crest-*-hero-{day,night}.jpg`. La registrazione video dell'intro online non è stata rifatta: `intro-validate.mjs` presuppone il server locale (analisi del percorso con `introPlan()` prima della fine dell'intro); le registrazioni dell'intro sono quelle della build locale identica (`docs/v9/intro/`).
