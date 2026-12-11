# V10 EXPERIMENT — Ricostruzione dell'intero involucro esterno (stage 19)

Stato: 2026-12-10. **Esperimento isolato, non integrato, non approvato.** Sorgente: `outputs/v10-experiment/stages/stage19_envelope_v10.py` (copia sperimentale: parte dal `.blend` di base copiato in `work/v10/exp/exp-env.blend`; la baseline non viene scritta). Build: `outputs/v10-experiment/build.sh exp-env stage19_envelope_v10` → `public/v10/exp-env-web.glb` (solo dev/LAN, `?glb=exp-env`). Gradinate, posti, ID, settori, anelli, aree, orientamento, Camera Engine, ticketing e logica di visibilità non sono toccati.

## Cambio di metodo (richiesta del proprietario)
| Ciclo 1–2 | Esperimento |
|---|---|
| 192 prismi separati, poi correzioni per tratti (56 moduli su 192) | **una sola superficie chiusa continua** su tutto l'anello (spline periodica Catmull-Rom sui punti dell'anello V9, 4 suddivisioni per modulo, normali analitiche lisce, nessuna cucitura di ombreggiatura) |
| scanalature e «cuscinetti» come geometria | **nessuna scanalatura geometrica**: giunti, rilievo e toni sono lavoro del materiale (`src/cladding-v10.js`) con UV continue (u = arco lungo l'anello, v = arco lungo il profilo, in tasselli da 1,2007 m, numero intero di tasselli sull'anello) |
| «bombatura» scelta a occhio (0,62 → 1,05 m) per far sparire le intersezioni | **profilo derivato da dati**: profilo fotografico V9 (anelli a z 12,35 / 16,15 / 20,75) + **scarto richiesto dalla struttura misurata** + franco di rivestimento; poi involucro convesso (inviluppo superiore del profilo per ogni modulo) e lisciatura |
| rullo di gronda spesso sopra il bordo del tetto | **gronda a botte**: la parete raggiunge un colmo a z≈22 e rientra sotto il bordo del tetto con una spalla arrotondata che termina esattamente sul bordo esterno della membrana (foto 5 e 7) |
| tetto a bande per tratti | **membrana continua** su tutto l'anello (spessore 0,16 m), vertici condivisi con la pelle al bordo |
| pilastri bianchi, architrave, zoccolo, telaio in cemento | **colonne a traliccio d'acciaio scure** (2 correnti da 0,8 m + diagonali) ogni ≈9 m + trave di testa; muro posteriore (`STRUCT_rear_wall`) con materiale scuro |

## Relazione terrazze ↔ involucro (analisi, VERIFICATA sui dati del modello)
Scansione di ogni vertice non-pelle fra z 12 e 25 rispetto alla linea della pelle V9 (`work/v10/exp/envelope_excess.json`):
- **Upper_ROW_11** (ultima fila dell'anello superiore) esce dalla linea della pelle V9 di **fino a 1,15 m (mediana 0,73 m) a z≈17,5** in 56 moduli; **STRUCT_upper_back_wall** di 0,6–0,9 m a z≈12,0–12,5. Prima di z=17 e dopo z=18 nessuna struttura tocca la pelle; capriate, montanti e tralicci del tetto stanno ≥1,6 m all'interno.
- Quindi la pelle V9 attraversa la propria struttura: il difetto non è una questione di «bombatura» ma di **anello della pelle troppo stretto** rispetto alla gradinata costruita in V9. Questo spiega le linee scure (terrazza che affiora) del ciclo 2.
- Scelta di progetto: **non si toccano le file di sedili** (vincolo del proprietario: posti e ID invariati); la pelle viene portata all'esterno **solo dove la struttura lo richiede**: scarto richiesto = quota della struttura + franco di rivestimento **0,25 m (STIMATO**: staffe e sottostruttura). Scarto massimo risultante **1,20 m a z≈17,75 e 1,16 m a z≈12,25 (derivato dai dati più il franco; non una misura architettonica verificata)**. Alternativa non adottata: ridurre l'ultima fila (modifica del modello dei posti).
- Controllo a posteriori su tutti i vertici strutturali fra z 12,4 e 20,7: **margine minimo pelle–struttura +0,316 m** (≥ franco 0,25 m; prima dell'inviluppo convesso era 0,259 m; nessuna struttura affiora). Misurato con `poke2` su `exp-env.blend` (associazione colonna per vertice più vicino: approssimata).

## Proporzioni (STIMATE, ±30 %, da foto 3, 5, 7, 9, 11 e proporzioni dal filmato del drone — mai i colori)
Colmo della botte a z≈22 con sporgenza ≈+0,3 m oltre l'anello 2; rientro di ≈2 m fino al bordo del tetto a z≈25,0; strato di rivestimento 0,25 m; correnti dei tralicci ≈0,8 m di distanza, passo ≈9 m (osservato nei fotogrammi 3, 8, 72, 76 s; il passo è STIMATO). Il materiale ha solo l'effetto delle immagini 5 e 7 come riferimento qualitativo (pelle argento liscia a botte, bordo di copertura sottile).

## Costi (VERIFICATI nel GLB)
`exp-env-web.glb` 9.370.244 B contro 9.406.488 di V9 (**−0,4 %**: la pelle continua pesa meno di 192 prismi + 8 oggetti rimossi); pelle 43.008 triangoli (22.301 vertici), membrana 12.288, colonne 10.496; rimosse (poligoni V9): 3.456 di facciata, 5.760 di tetto, 1.440 di nervature, 2.032 del telaio di base, 704 architrave, 384 pilastri, 176 zoccolo, 52 fascia Costo di rendering: vedi `PERFORMANCE_EXP.md`.

## Render Blender e Three.js (distinti)
`docs/v10/exp/envelope/blender__env-*.png`: render Cycles di sola geometria (pelle in argento procedurale, cielo Nishita), prima dell'export; le immagini del viewer sono `threejs__…`. Nel Blender si vede una superficie liscia a botte con riflessi continui: la qualità percepita dipende soprattutto dal materiale e dalla luce nel viewer (agente Material & Lighting).

## Limiti noti
- Tutte le dimensioni sono STIME; il franco di 0,25 m e il rientro della gronda non sono rilievi.
- La superficie è liscia: senza il lavoro del materiale (giunti, rilievo a losanghe) appare «plasticosa».
- Sotto la pelle il «vuoto» scuro è una scelta di materiale su `STRUCT_rear_wall` (le foto mostrano struttura in acciaio scuro, non muro pieno); la struttura vera dietro i tralicci non è modellata.
- Nessuna colonna a V come nella foto 5: solo tralicci verticali (V non verificabile con le reference).
- Il tetto non ha ancora le nervature: restano lavoro dello shader (`applyRoofSeams`).
