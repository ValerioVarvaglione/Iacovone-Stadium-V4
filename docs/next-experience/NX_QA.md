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
