# V9 — Ambiente urbano: terreno, strade, pilota edifici, strutture piccole

Riferimento di partenza: la **build online** (GitHub Pages, f7433d8, non toccata da V9). Confronti con la stessa camera in [`docs/v9/before`](v9/before) / [`after-ground`](v9/after-ground), [`hero-before`](v9/hero-before) / [`hero-after`](v9/hero-after), [`pilot`](v9/pilot), [`small`](v9/small).
Regola di evidenza invariata: **impronte VERIFICATE** (OSM, registrazione V4), **larghezze, altezze, dettagli di facciata STIMATI**. Nessun contesto urbano è stato ampliato.

## 1. Regressioni della build online → esito

| Difetto segnalato | Causa trovata | Esito |
|---|---|---|
| marciapiedi frammentati / sovrapposti agli incroci | V7 derivava i marciapiedi da 831 strisce indipendenti (una per via, nessuna logica di incrocio): ogni incrocio era una sovrapposizione di rettangoli | **risolto alla radice** (`ground_geometry_v9.py`, `stage14_ground_v9.py`): la rete è **una sola regione** (unione delle vie bufferizzate alla larghezza di classe → chiusura morfologica r = 4,5 m = raccordi reali agli incroci), marciapiede = regione − carreggiata − edifici − piazzale − parcheggi, cordolo = anello di 18 cm solo dove c'è marciapiede. Nessuna superficie coplanare con un'altra |
| geometria triangolare anomala del suolo | frammento isolato di 77 m² del piazzale (taglio V4.1) | rimosso (`stage14`), test `v9-ground.test.js` verifica che `ENV_asphalt_forecourt` sia un unico corpo connesso |
| terreno uniforme / deserto | un parallelepipedo di 8 vertici con texture ripetuta | `URB_terrain` graduato (9.025 vertici, 17.672 triangoli): colore macro baked in `COLOR_0` (verde/sabbia/neutro, moltiplica soltanto, mai più chiaro dell'albedo), sfumatura verso carreggiate e contatti; stage15 |
| foschia troppo intensa | densità fog 0,00046 | `FOG_DAY` 0,00036 / `FOG_NIGHT` 0,00058: **ridotta senza usarla per nascondere errori**; gli errori geometrici sono stati corretti nel modello |
| stadio parzialmente fuori inquadratura in Esplora | hero a distanza fissa | solver (`heroShot`, `fitHero`): proietta gli 8 angoli dell'AABB dello stadio con una camera sonda, margine 0,94, tiene conto di pannello e sheet; verificato su 8 viewport da 390×844 a 1920×1080 ([`hero-after`](v9/hero-after)) |
| costruzioni piccole anonime vicino allo stadio | 18 impronte < 150 m² (stage5: capanni/chioschi/cabine, altezza 3,0–4,0 m STIMATA) rese come scatole nude | dettaglio minimo senza inventare nulla (vedi §4) |
| edifici ripetitivi / facciate procedurali | atlante di facciata V4 + tinta | niente ritocchi cromatici: **pilota Blender professionale** (vedi §3) |

## 2. Suolo (numeri)
`URB_ground_asphalt` 3.904 tri · `walk` 6.190 · `kerb` 9.634 · `footways` 1.212 · `markings` 298 · terreno 17.672: ≈ 38.900 triangoli totali, budget test < 48.000. Il test `v7-live-review` che cercava `URB_sidewalks/URB_curbs` è stato **ripuntato** su `URB_ground_walk/URB_ground_kerb` (motivo nel commento del test: gli oggetti per-via non esistono più), non indebolito.

## 3. Pilota edifici (stage16)
- **1 pilota + 7 estensioni** (8 su 66 edifici; la regola era 5–10 *solo dopo validazione e solo se il miglioramento è significativo*): estensione decisa dopo il confronto nel browser, perché a distanza hero il miglioramento è **modesto** e a distanza ravvicinata è **chiaro** ([`pilot/cmp-*.jpg`](v9/pilot)). Non è stato esteso ad altri edifici.
- Materiali PBR reali: intonaco ambientCG (CC0) a 2 m + atlante procedurale originale 4×4 celle (vetri, telai, serrande, ringhiere, pietra, tetto, cemento, metallo): nessun asset acquistato.
- Dettagli (solo pilota LOD0): spalle e davanzali, vetri arretrati, telai, cassonetti e serrande parzialmente abbassate, balconi con soletta e ringhiere a balaustri, zoccolo in pietra, cornicione, parapetto, testa scala, serbatoi, unità di servizio. Estensioni (LOD1): decal di finestre/porte, balconi con pannello ringhiera, solai, terrazza.
- Luce cotta nel colore vertice (AO a 40 raggi con BVH + sporco da zoccolo): moltiplica soltanto (≤ 1).
- **LOD** (`src/lod-pilot.js`): pilota 280 m / 520 m, estensioni 460 m (LOD0 solo per il pilota), isteresi ±7 %, livelli sparsi ammessi; un solo livello visibile alla volta; non entrano nei batch urbani.
- Triangoli: pilota 8.012 / 1.626 / 80; estensioni LOD1 1.742–4.882, LOD2 80–260; **scena hero 288.662 tri contro 289.000 con il solo pilota** (le estensioni sono LOD1/2 dal hero).
- Etichetta: ricostruzione **STIMATA**, «non una replica dell'edificio reale» (extras `v9_reconstruction`).
- Test: `test/v9-pilot.test.js` (8 id, LOD2 sempre presente, un solo LOD0, evidenza *estimated*, budget triangoli, isteresi).

## 4. Strutture piccole (18, altezza stimata ≤ 4,0 m)
Stessa impronta OSM, stessa altezza stimata; aggiunti: zoccolo in pietra, porta sul lato strada, finestra o griglia di aerazione (per le cabine da 3,5 m), solaio con sporgenza e gocciolatoio, unità di servizio sulle più grandi, AO cotta. 56–74 triangoli ciascuna. **Restano nei batch urbani normali** (nessuna draw call in più: hero 114 → 108 draw call). È un miglioramento **a distanza ravvicinata**: dall'alto restano volumi piccoli, perché le fonti dicono che sono piccoli volumi bassi a tetto piano. Non è stato inventato nulla (nessuna tettoia, nessun recinto, nessuna insegna).

## 5. Limiti dichiarati
- Nessuna fotografia a terra: i dettagli di facciata sono verosimili ma **non** derivati da foto dell'edificio reale.
- La notte non ha finestre illuminate: richiederebbe una maschera di emissività per finestra (l'atlante mappa ogni finestra sull'intera cella): non fatto, segnalato come lavoro futuro.
- Ingresso/orientamento: audit mantenuto **aperto**, lo stadio non è stato invertito (nord = +x, est = +z invariati; test di orientamento verdi).
