# V6 · A — Struttura che spariva in modalità settore

Branch `milestone/v6-professional-technical-art` (base `4fd5787`). Nessuna pubblicazione. Screenshot reali del viewer in `docs/v6-screenshots/` (prefisso `A-prima-` / `A-dopo-`).

## 1. Causa esatta (verificata nel file Blender e nel viewer)
| Livello | Fatto accertato |
|---|---|
| Modello `.blend` | Gli anelli (`ARCH_lower_rake`, `ARCH_upper_rake`, `ARCH_mid_concourse`) sono **gusci a una faccia**, senza spessore, senza corpo di calcestruzzo sotto. L'unico «corpo» dello stadio era l'involucro `FACADE_*` (zoccolo z 6,6–9,1 m, vetrata 8,7–12,4 m, pannelli 12,4–24,8 m). `BASE_V51_frame` arriva a 9,0 m ed è fatto di montanti sottili. **Non esistevano** fondazioni, muri portanti, solette con spessore, pilastri propri. |
| Viewer | `fadeTargets()` mette a 0 sia `roof[]` sia `facade[]` in `overview`/`focus`/`drawer`; `facade[]` conteneva **tutte** le mesh `FACADE_*` (zoccolo e vetrata compresi, cioè l'unico muro portante apparente). |
| Effetto | Senza tetto e senza involucro il rake superiore (10,4–16,9 m) e la soletta a 10,7 m restavano appesi sopra montanti sottili; a terra il prato si vedeva attraverso il piano terra (`A-prima-struttura-da-sotto-ovest.jpg`). |

Non era un problema di sola visibilità: nascondere meno cose avrebbe lasciato un modello vuoto sotto gli spalti. Servono **geometria portante vera** e **regole diverse per funzioni strutturali diverse**.

## 2. Correzione nel sorgente Blender (`outputs/v4-blender-source/stage4_structure.py`, nuovo, eseguito da `run_all.sh`)
Solidi chiusi, spazzati lungo la stessa pianta a rettangolo arrotondato degli anelli esistenti (raggio e semiasse corto interpolati dagli anelli noti, UV in metri con tile da 2 m):

| Oggetto | Gruppo | Funzione |
|---|---|---|
| `FOUND_podium_slab` | foundation | platea/basamento z −0,7…0,25 m sotto tutta l'impronta |
| `FOUND_pier_footings` | foundation | plinti sotto ogni pilastro |
| `STRUCT_outer_piers` | pillars | 64 pilastri 3,2×1,7 m, h 4,35 m (arcata del piano terra) |
| `STRUCT_outer_lintel` | structure | architrave continuo z 4,6–6,6 m, a filo con lo zoccolo |
| `STRUCT_rear_wall` | structure | muro posteriore del concourse: le aperture dell'arcata si leggono come accessi incassati |
| `STRUCT_lower_stand_body` | lower_stand | corpo pieno sotto il rake inferiore + muro di testa fino all'intradosso |
| `STRUCT_mezzanine_slab` | upper_stand | soletta a sbalzo con fascia frontale (sotto `ARCH_mid_concourse`) |
| `STRUCT_upper_stand_wedge` | upper_stand | cuneo/impalcato sotto il rake superiore (intradosso 9,4→12,4 m) |
| `STRUCT_upper_back_wall` | upper_stand | muro di spina dell'anello superiore sopra la vetrata (12,4→17,0 m) |

Nuovi triangoli: 2 328 (+0,09 MB sul GLB web). Ogni mesh esportata porta la proprietà `v6_group` (extras glTF): `foundation · structure · pillars · lower_stand · upper_stand · envelope_base · facade_skin · roof · trusses · seats · accesses · pitch · urban`.

**Evidenza:** sezioni **STIMATE** dai profili del modello (nessun disegno strutturale esiste); passo dei pilastri e aperture del piano terra sono una **PROPOSTA** (`PLACEHOLDER` nelle proprietà degli oggetti). Non rappresentano gli accessi reali.

## 3. Matrice di visibilità (`src/visibility-matrix.js`, testata)
| Gruppo | explore | overview | focus | drawer | eye |
|---|---|---|---|---|---|
| foundation, structure, pillars, lower_stand, upper_stand, envelope_base, seats, accesses, pitch, urban | ✔ | ✔ | ✔ | ✔ | ✔ |
| roof, trusses (compresi i fari) | ✔ | ✘ | ✘ | ✘ | ✔ |
| facade_skin (pannelli in lamiera stirata + scritta esterna) | ✔ | ✘ | ✘ | ✘ | ✔ |

`FACADE_base_plinth`, `FACADE_dark_glazing`, `FACADE_glass_reveal` **non** sono più rivestimento: restano (nel viewer entrano in `envelopeBase[]`, mantengono il trattamento giorno/notte). Le transizioni di dissolvenza esistenti non sono cambiate.

## 4. Camera di settore alzata (parametri, Camera Engine non toccato)
- `overviewShot`: elevazione ≈35° → ≈57°.
- `focusShot`: quota 66 → 92 m, distanza 112 → 104 m.
- `checkPath`: 13 percorsi (esplora→settore, panoramica→settore, settore→posto, ×4 settori + esplora→posto): **0 intersezioni**, quota occhi 1,18 m.

## 5. Verifiche
- 68 test Node (6 nuovi in `visibility-matrix.test.js`: ogni mesh classificata, `v6_group` scritto da Blender ≥90 %, oggetti strutturali presenti, in settore spariscono solo roof/trusses/facade_skin).
- Screenshot reali: prima/dopo da sotto, dall'angolo, dettaglio arcata; panoramica e settori con camera alzata.

## 6. Limiti residui (non nascosti)
- I vecchi montanti di `BASE_V51_frame` restano nelle aperture dell'arcata: leggermente ridondanti con i nuovi pilastri; da sistemare nel passaggio di estensione.
- Materiali dei nuovi solidi ancora a tinta unita (`V6_concrete`, `V6_concrete_dark`): i PBR CC0 arrivano nella fase D–E, dopo la verifica del campione.
- Non esistono fonti per la struttura reale: l'arcata è un'ipotesi coerente con la geometria, non il progetto.
