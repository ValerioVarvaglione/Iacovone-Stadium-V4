# NX · QA indipendente del checkpoint 1

Revisore: agente `iacovone-visual-qa-reviewer` (indipendente, sola lettura), sul commit 14b32fe. **Verdetto: RESPINTO.**

| Categoria | Esito | Motivo principale |
|---|---|---|
| Grafica notturna | PARTIAL | facciata blu opaca senza pannelli/LED reali, intradosso scuro, bloom saturo vicino ai fari |
| UX desktop | PARTIAL | legenda non coerente con lo shader, sheet tagliato con 5 posti |
| UX mobile (emulato) | FAIL | maniglia 40×4 px, azioni non raggiungibili con 6 posti, nessun Indietro |
| Vista fedele dal posto | FAIL | file 16–17 inferiori = parete nera (~900 posti); avviso con nome interno mesh; stima ostruzione tabelloni troppo bassa |
| Credibilità dei numeri | PARTIAL | confronti non a pari qualità, numerazione file, metrica byte instabile |
| Accessibilità / 2D | PARTIAL | buona la pianta 2D; numero posto incoerente 3D/2D; stati 3D solo a colore |
| Funzionale | FAIL | selezione non persistente |

## Risposta (commit successivo)

| Difetto QA | Azione | Verificato |
|---|---|---|
| 1 vista nera file 16–17 | occhio non spostato; massa errata nascosta solo in anteprima; nota «errore di modellazione, vista non garantita»; resta da correggere in Blender | `regress-nx.mjs` + screenshot |
| 2 zoom → abbaglio | zone di esclusione attorno ai fari, emissivo attenuato per distanza, truss nascosto negli avvicinamenti | `regress-nx.mjs` (0/64 pixel bruciati) |
| 3 niente persistenza | `selection.restore()` all'avvio | `regress-nx.mjs` |
| 4 numerazione | etichetta 3D = `index` come R3 e 2D | `regress-nx.mjs` |
| 5 sheet mobile | area maniglia 32 px, tocco sul riepilogo, elenco scorrevole, azioni fisse | screenshot mobile 6 posti |
| 6 legenda | libero = colori sociali, «Abbonati», «Non vendibile»; colori sold/reserved/blocked distinti | screenshot |
| 7 stima ostruzione | 15 raggi, percentuale reale | `view-audit.json` |
| 9 tasto Indietro | `pushState`/`popstate` | `regress-nx.mjs` |
| 10 hint, «Scegli posto» muto | hint nascosto al primo volo; il bottone mostra il motivo (Occupato, Riservato…) | |
| 11 documenti | confronto a pari qualità, righe 16–17, limiti camera | `NX_RISULTATI.md` |
| 8 picking di posti nascosti nella massa | **non risolto** (dipende dalla correzione Blender) | dichiarato |
| Grafica: facciata senza pannelli/LED, intradosso scuro | **non risolto** in questo checkpoint (richiede materiale/texture e illuminazione dedicata) | dichiarato |

Non rivalutato dal revisore dopo le correzioni: serve una seconda passata prima di considerare il checkpoint approvato.


## Secondo QA NX-2 (2026-12-17) — revisore indipendente `iacovone-visual-qa-reviewer`

**Verdetto: RESPINGO.** Metodo: viewer funzionante in Chrome headless (GPU M1 reale), input reale via CDP (mouse; touch emulato 414×896@2), confronto con `?look=nx1`, `?model=nx1` e R3. Telefono fisico non testato. Materiale: screenshot e JSON del revisore in `/private/tmp/claude-501/qa2/` (non versionati).

| Categoria | Esito | Evidenza |
|---|---|---|
| Difetto file 16–17 | PARTIAL | 21/21 posti: occhio a +1,18 m, 0/15 raggi bloccati, nessun muro nero (con `?model=nx1` il muro c'è ancora). Resta sottotetto piatto sopra le file 16–17 |
| Picking | **FAIL** | posti nascosti selezionabili (desktop 15/15, mobile 15/15, 13/13, 12/12); marquee dall'hero +6 posti invisibili. Causa: `occluders` vuoto |
| Flusso acquisto | PARTIAL | tutto funziona; nella vista dal posto non si poteva guardare intorno; toast sul foglio mobile |
| Qualità visiva | PARTIAL | A migliore di NX-1 e R3 su traliccio/facciata; mosaico TARANTO non leggibile; look B slavato (+536 k tri) |
| UX/UI | PARTIAL | maniglia 32 px, chip legenda 25 px, disclaimer 10,5 px; «Occupato/Venduto» incoerente; «trattenuti» non in legenda |
| Prestazioni | PASS (desktop) | orbita hero p50/p95 8,0/14,5 ms; vista dal posto 3,5/8,0 ms; 0 frame a riposo; mobile solo emulato |
| Regressioni | PASS script | regress 10/10, ma non coprivano i difetti trovati |
| Onestà contenuti | **FAIL** | «il test di occlusione scarta i posti» era falso; avviso tabelloni «7 %» contro ~59 % reale |

Difetti: P0-1 tabelloni/avviso, P0-2 posti nascosti, P1 sguardo libero, mosaico, sottotetto; P2 geometria LOD0/1 (schienale staccato), campiture nelle curve, look B, legenda/dimensioni, toast, rotella senza smorzamento, intoppo di rientro all'hero.

**Risposta (stesso giorno):** corretti P0-1, P0-2, i tre P1 e i P2 su legenda, dimensioni, toast, look B (rimosso); `pick-audit.mjs` aggiunto come prova di regressione. **Non corretti, dichiarati:** geometria dei LOD0/LOD1 del sedile, campiture rossastre nelle curve, rotella senza smorzamento, intoppo di 196 ms al rientro all'hero, prova di persistenza debole in `regress-nx`. Terzo QA da eseguire.


## Terzo QA NX-2 (2026-12-18, commit 90636f0) — revisore indipendente `iacovone-visual-qa-reviewer`

**Verdetto: RESPINGO.** Telefono fisico non testato (mobile = 414×896@2 emulato). Materiale del revisore in `/private/tmp/claude-501/qa3/` (non versionato); i suoi script sono in `outputs/iacovone-viewer/scripts/next/qa3-checks/`.

| Categoria | Esito del QA3 | Risposta (commit `d3f2651`) |
|---|---|---|
| Posti nascosti selezionabili | **PASS** (0 nascosti selezionati su 10 viste desktop e 6 touch; visibili 1.647/1.647 e 487/487) | invariato; riverificato con `pick3.mjs`: 0 nascosti, nessuna regressione |
| Avviso tabelloni (P0-1) | **FAIL**: `sight` senza `V10SB_display/cabinet`; mostrava 1–35 % contro 13–100 % reale; nessun avviso alla selezione | pannelli aggiunti; scarto mediano 3 punti (max 12) sui 24 campioni; avviso alla selezione 5/5 sui liberi ≥45 %, 0 falsi allarmi su 40 posti buoni |
| Prestazioni dei raggi (P0-2) | **FAIL**: 0,5–0,9 s di blocco a ogni selezione/ingresso/cambio posto; `pick()` 8–58 ms | BVH: ingresso 8–23 ms, selezione ≤16 ms, `pick()` 0,2 ms |
| Marquee (P0-3) | **FAIL**: 8 s dall'hero e 0 posti selezionati | tetto 120 ms invece del budget fisso; dall'hero 125 ms e 200 visibili; messaggio dedicato se l'area è troppo grande |
| Sguardo libero | PASS con riserve (troppo sensibile da desktop, FOV 100° deformato) | sensibilità legata a FOV/altezza schermo (circa 1,6× lo spostamento sullo schermo), FOV massimo 88° |
| Mosaico TARANTO | PARTIAL + regressione: sedili bianchi con bloom | spalla morbida nello shader: i sedili non selezionati restano sotto la soglia del bloom (verificato nelle viste di settore) |
| Soffitto file 16–17 | PARTIAL (credibilità bassa, «tenda a righe») | cassettoni con travi radiali ogni ~1,8 m, anelli ogni ~3,6 m e un apparecchio luminoso ogni due cassettoni; **schematico**, non una ricostruzione misurata (ESTIMATED) |
| UI P2 | PASS con difetti nuovi | avviso/disclaimer non si sovrappongono più (0 px²) e il disclaimer resta nello schermo mobile; chip «dove sono» corretto (usa il posto più vicino al centro senza occlusione, si nasconde se non c'è) |
| Regressioni funzionali | PASS | `regress-nx` 10/10, `pick-audit` PASS desktop/mobile, `npm test` 232/233 (1 saltato), flusso completo OK |
| Prestazioni di rendering | FAIL solo per i blocchi sincroni | benchmark rifatti sul codice finale (`nx7/nx2c-*.json`); stalli >50 ms nelle fasi: 0 |
| Onestà dei documenti | FAIL | corretti: affermazione sui tabelloni, benchmark segnati come precedenti alle correzioni, «≥125 fps» (lo zoom di settore è a 13,3 ms p95), `?look=b` |

**Non corretti, dichiarati (P2):** geometria LOD0/LOD1 del sedile (schienale staccato), campiture rossastre nelle curve, rotella senza smorzamento (zoom di settore con stallo fino a ~0,5 s nel mio test sul dev server), intoppo al rientro all'hero, prova di persistenza debole, «posto 0» (la numerazione dei posti parte da 0 nel layout e viene mostrata così, già in R3).
Estensione a tutto lo stadio: **non decisa**; il QA indica di attendere la chiusura dei P0 e un test su iPhone reale. **Un quarto QA non è stato eseguito.**

## Quarto QA NX-2 (2026-12-27, commit 1e7eae7) — revisore indipendente `iacovone-visual-qa-reviewer`

**Verdetto: RESPINGO. Non estendere a tutto lo stadio.** Autorizzato dall'utente. GPU M1 headless, mobile solo emulato, nessun telefono fisico. Materiale in `/private/tmp/claude-501/qa4/` (non versionato). Le correzioni successive sono descritte in fondo a questa sezione.

Confermate le correzioni dei tre P0 del QA3 a BVH costruito (avviso tabelloni: scarto dai pixel mediana 5,3 / p95 18,5 / max 21,8 punti su 338 posti; ingresso mediana 2,7 ms; marquee dall'hero 77–121 ms); regressioni PASS.

| Priorità | Difetto |
|---|---|
| P0-1 | Piloni (`V10I_truss_masts`) e tunnel fuori dai raggi: posti vendibili col campo coperto e nessun avviso |
| P0-2 | Selezione 3D bloccata fino alla ricarica dopo un rilascio del mouse fuori dal canvas (`pointerup` solo sul canvas, senza pointer capture) |
| P0-3 | Volo verso il posto interrotto da clic/rotella/tasto: l'interfaccia dice «Vista dal posto» ma la camera è a oltre 200 m |
| P1 | Posti visibili attraverso il tetto trasparente non selezionabili; posti nascosti selezionabili in fila 12 superiore (`V10I_back_screen` non occlude); messaggi marquee falsi e dipendenti dalla velocità del dispositivo; avviso alla selezione visibile ~2 s e non ripetuto alla conferma; blocco di 0,6 s (oltre 2 s con CPU ×4) prima che il BVH sia pronto |
| P2 | BVH costruito due volte; disclaimer/«Legenda» sovrapposti su mobile; marquee senza rettangolo; Indietro non chiude la pianta 2D; tolleranza di selezione desktop; hover poco distinto dai sedili bianchi; soffitto schematico; «posto 0» |

Prestazioni: orbita hero p50/p95 nel benchmark a rAF libero 15,7/28,9 e 23,2/46,5 ms (7 frame >50 ms nella seconda sessione, carico macchina ~5), 17,6 ms p95 a 60 Hz: i numeri `nx2c` non sono stati riprodotti sul panorama.

### Correzioni dopo il quarto QA (2026-12-29) — NON riverificate da un QA indipendente

| Rilievo | Correzione | Prova |
|---|---|---|
| P0-1 piloni e tunnel senza avviso | `render/sight.js`: travature, tunnel e fondale nei raggi; 63 punti su tutto il campo + 576 raggi sull’inquadratura | `warn-truth.mjs` desktop, 15.512 posti: 0 liberi muti fra i 388 con ≥20 % |
| P0-2 selezione bloccata | `setPointerCapture` + azzeramento del gesto a ogni nuovo puntatore primario e a `blur` | `regress-nx.mjs` (rilascio su pulsante e sul riepilogo) |
| P0-3 «Vista dal posto» con camera fuori | un input durante l’ingresso completa il volo | `regress-nx.mjs` (clic, rotella, tasto: distanza 0,00 m) |
| P1 posti visibili attraverso il tetto non selezionabili; posti nascosti selezionabili in fila 12 | l’occlusione del tocco segue ciò che è disegnato e opaco in quel momento; fondale incluso | `regress-nx.mjs`, `pick-audit.mjs` desktop e mobile PASS |
| P1 messaggi della selezione ad area | limite detto prima; cerca solo i posti che mancano; se i vicini sono nascosti sonda tutto il riquadro | CPU×4: 6 posti trovati dove prima 0 |
| P1 avviso che sparisce | riga fissa nel riepilogo e nella conferma | `regress-nx.mjs` |
| P1 blocco prima del BVH | la coda BVH si completa al primo raggio necessario | CPU×4: prima selezione 250 ms |

Controlli: `npm test` 242 (241 pass, 1 skip), `regress-nx` 28/28, `seat-integrity` 0 posti sepolti, console senza errori. Benchmark `nx9/nx2d-*.json` (stesso metodo, 2 sessioni): fotogrammi invariati rispetto a `nx7` (vista dal posto p95 7,8 ms desktop, 5,3 mobile emulato; orbita panorama p95 25,6 / 9,7). Costo dell’analisi di un posto ≈13 ms (p95 18) su M1, ≈50 ms con CPU×4. Su mobile emulato (7.756 posti) restano 2 posti di prima fila segnati «muti» dalla verifica per un artefatto (podio complanare al prato; vista libera, controllata a occhio). **Non fatto:** test su iPhone reale, i P2 del quarto QA, estensione a tutto lo stadio.

## Sostegni del tetto spostati (2026-12-29) — NON riverificato da un QA indipendente
Dopo lo spostamento: `warn-truth.mjs` desktop 312 posti con ≥ 20 % coperto (nessuno da un pilone), 0 senza avviso; `seat-integrity` 0 sepolti; `regress-nx` 29/29 (il caso «pilone» U-11-0240 ora verifica che il campo sia libero; il caso di avviso usa il tabellone); `pick-audit` PASS desktop e mobile emulato; `npm test` 242 (241 pass, 1 skip). `warn-truth` mobile e benchmark non rieseguiti.
