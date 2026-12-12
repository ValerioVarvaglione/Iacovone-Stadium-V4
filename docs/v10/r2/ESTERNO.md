# R2 — Involucro esterno (BT-A) · 2026-12-12 · NON definitivo

Sorgente: `outputs/v10-experiment/stages/stage19_envelope_v10.py` (modificato; versione precedente invariata nei criteri: pelle continua periodica, nessun pannello separato, pianta invariata). Build di prova: `build.sh r2-ext stage17_building_photo_v10 stage19_envelope_v10` → `?glb=r2-ext`. Riflessi e micro-rigature (materiale) non toccati: `cladding-v10.js` è di ML.

## Misure dalle foto (3, 4, 5, 7, 9, filmato drone) e correzioni
| Punto | Osservato / stimato | Correzione |
|---|---|---|
| **Quota inferiore della pelle** (limite n.1 del QA: 12,35 m ereditata dalla V9, mai misurata) | OSSERVATO: altezza delle gambe d'acciaio / altezza della pelle ≈ 0,3–0,55 (foto 9: ≈0,4–0,5; foto 5: ≈0,4; foto 4: ≥0,27, alberi e case coprono la base). Con il bordo del tetto a 25 m (dato del modello) → bordo inferiore a **z ≈ 5,8–8,9 m: STIMATO 7,5 m (±1,5 m)**. La V9 dava 12,35 m, cioè un rapporto ≈ 1,0: incoerente con le foto. | `ZBOT = 7.5`. Pelle da 7,35 (orlo ripiegato) a 25,1 m. Il profilo sotto 12,35 segue la struttura (scansione estesa fino a z 7). |
| Orlo inferiore | OSSERVATO (foto 9): spigolo netto, pelle che sporge sopra le gambe. | orlo ripiegato verso l'interno (3 righe, 0,34 m × 0,15 m, STIMATO). |
| Bombatura della gronda | OSSERVATO (foto 4, 7, 9): botte moderata sui tratti rettilinei, «a cuscino» più marcata negli angoli; filo di scossalina sottile e chiaro sul bordo del tetto (foto 7). | sovra-bombatura **0,30 m massimo negli angoli** (curvatura della pianta, STIMATA), nulla sui rettilinei; risvolto di scossalina 0,10 m sul bordo della membrana (riga extra a t = 0,012). Il colmo resta a z ≈ 22 (V10 precedente, STIMATO). |
| Colonne / struttura inferiore | OSSERVATO (foto 9): cavalletti di acciaio grigio chiaro, coppie di gambe verticali con ginocchi e puntoni inclinati, campate libere larghe in cui si vedono scala, rampa e cemento. | 56 cavalletti ogni ≈ 9 m: 2 gambe scatolari 0,32 m (interasse 1,8 m, STIMATI), corrente, X, 2 ginocchi alla trave di testa, 2 puntoni al muro posteriore; trave di testa continua. Acciaio grigio (0,30; metallico 0,55). AO nei vertici (R = AO, usato da `vertex-ao.js`): scuro ai piedi e sotto lo sbalzo. |
| Nicchia scura | Foto 9: dietro le gambe si vede cemento e sottostruttura in ombra, non un vuoto nero. | `STRUCT_rear_wall`: albedo (0,12; 0,13; 0,15) invece di (0,035…); resta una zona in ombra, ma non nera. |
| Strisce LED del vecchio zoccolo | `LIGHT_facade_strip_00..09` a z ≈ 9,7 m stavano **2,5–2,9 m fuori** dalla pelle (misurato) e fluttuavano. | rimosse con lo zoccolo (le usava il bagliore notturno di ML: va rivalutato con lui). |

Non verificabile dalle foto: spessore reale della pelle, forma esatta dell'orlo inferiore, numero/sezione dei profili, colore dell'acciaio fuori dal sole (foto 9 = sole radente, grading del filmato mai usato per i colori).

## Verifiche sul modello (VERIFICATE, dati del .blend)
Margine pelle–struttura (stima ≈ ±0,06 m, metrica approssimata): minimo **+0,26 m** (`Upper_ROW_11`), `STRUCT_upper_back_wall` +1,26, `FACADE_dark_glazing` +1,37, `STRUCT_upper_stand_wedge` +1,56: nessuna struttura affiora. Gradinate, posti, ID, anelli, orientamento e pianta non toccati (stesso asse nord = +x, est = +z).

## Costi (r2-base0 = stage17 + stage19 precedente → r2-ext)
| | prima | dopo | delta |
|---|---|---|---|
| GLB web | 9.728.164 B | 9.820.364 B | **+92.200 B (+0,95 %)** |
| pelle (triangoli) | 43.008 | 58.368 | +15.360 |
| membrana tetto | 12.288 | 13.824 | +1.536 |
| colonne | 10.496 | 9.152 | −1.344 |
| triangoli di scena (posa pitch-level) | 314.008 | 328.768 | +14.760 (+4,7 %) |
| draw call (stessa posa) | 86 | 84 | −2 (strisce LED rimosse) |
| programmi shader | 45 | 45 | 0 |
Conteggi da `renderer.info` (Chrome headless, M1); nessun tempo di frame misurato (non è compito mio, vedi PERF).

## Immagini (`docs/v10/r2/exterior/`, 1440×900)
`threejs__before-*` (= `exp-all`, V10 sperimentale precedente) e `threejs__after-*` (= `r2-ext`) per `facade-close`, `hero`, `low-corner`, `under-skin`. Pose in `poses.json`.

## Limiti
Ombre di contatto a terra non aggiunte (richiederebbero un decal trasparente: peso e ordinamento da valutare con PERF/ML); resta l'AO sui piedi delle colonne e la proiezione d'ombra del viewer. Nessun AO nella pelle: il colore di vertice verrebbe moltiplicato nell'albedo (macchia) e il materiale è di ML. La pianta non è stata modificata (spigoli verticali «a faccette» di foto 1 e 7 non riprodotti: servono rilievi). Il fondo bruno-arancio dietro le gambe nelle catture è luce di rimbalzo del terreno nel viewer, non il colore dell'albedo.
