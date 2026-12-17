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
