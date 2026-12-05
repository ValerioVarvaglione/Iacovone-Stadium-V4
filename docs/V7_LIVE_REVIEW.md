# V7 — Correzioni dopo la revisione della versione online

Baseline: V7 pubblicata (cc06c2e). Confronti con la **stessa camera** in [`docs/v7-live-review/`](v7-live-review/). Nessuna pubblicazione.

| Voce | Esito | Cosa è stato fatto | Prova |
|---|---|---|---|
| **P0 fascio rosso e cerchio nella visuale dal posto** | **risolto** | L'indicatore era `SEAT_selection` (`seats.js`): toro + cilindro alto 6 m in rosso per ogni posto scelto nella mappa. Serve nelle viste settore e nei voli; ora si spegne appena la camera passa in modalità `eye` (anteprima) e resta spento quando si cambia selezione o si passa fra anteprime; riappare tornando alla mappa. `SEAT_marker` (non usato) segue lo stesso flag | test `v7-live-review.test.js`; verifica nel browser: mappa `visible=true`, anteprima `false`, secondo posto `false`, ritorno `true` ([`cmp_seat_view.jpg`](v7-live-review/cmp_seat_view.jpg)) |
| **P1 tunnel giocatori** | ridimensionato, **forma ancora PLACEHOLDER** | Prima: portale 9,1 × 4,5 m con architrave blu da 0,8 m. Ora apertura 4,2 × 2,7 m, portale snello (tot. ≈ 3,4 m), una sola fascia blu sottile, niente sopra la linea di vista. Nessuna fotografia reale mostra questo tunnel: le misure vengono da prassi di stadio (tunnel 3–4,5 m, luce libera ≈ 2,5–3 m), **non** da foto | `stage2_stadium.py`; test: larghezza ≤ 6 m, altezza ≤ 3,6 m |
| **P1 terreno urbano** | migliorato, **parziale** | Nuovo `stage13_ground_v7.py`: cordoli (0,2 m) e marciapiedi in pietra (2,8 m, rialzati 0,14 m) lungo le strade OSM attive, derivati dalle strisce stradali già in scena; tagliati agli incroci, negli edifici e nel piazzale. 831 tratti, ≈ 8.300 triangoli (`URB_sidewalks`, `URB_curbs`; evidenza *estimated*). Terreno naturale riportato su un tono secco meno rossastro, pavimentazione più fredda | [`cmp_ground.jpg`](v7-live-review/cmp_ground.jpg) |
| **P1 terreno: parcheggi, piazzali, recinzioni, accessi** | **non fatto** | OSM non ha poligoni di parcheggio né `barrier`; nessun riferimento fotografico utilizzabile. Non ho inventato aree: restano i piazzali asfaltati già esistenti. Nessuna vegetazione aggiunta |  |
| **P1 hero cinematica** | **fatto** | Prospettiva aerea a tre quarti (~23° di elevazione, stessa diagonale ovest/nord-ovest, quindi scritta leggibile e orientamento invariato); stadio ≈ 75 % della larghezza su desktop 16:10 (prima ≈ 55 %), ≈ 95 % su mobile; molto meno cielo e terreno vuoto; le palazzine adiacenti restano visibili e lo sfondo C sfuma nella foschia. Orbita Esplora limitata: distanza 70–470 m (era 50–560) e polare ≤ 75,6° (era 86°), per non mostrare il bordo non modellato | [`cmp_hero_default.jpg`](v7-live-review/cmp_hero_default.jpg), [`cmp_mobile_hero.jpg`](v7-live-review/cmp_mobile_hero.jpg) |
| **P1 copertura** | corretta | Bug trovato: il colore as-built e la metallicità erano finiti dentro un commento e non venivano applicati. Ora `0xc4ced8`, rugosità 0,55, metallicità 0,25 (foto aerea as-built: lamiera azzurro-argento chiara). Le nervature radiali seguono la pendenza (come le aggraffature). Normal map ancora spenta (bug tangenti): l'effetto lamiera è dato dai pannelli e dalle nervature, non da una texture | [`cmp_roof.jpg`](v7-live-review/cmp_roof.jpg) |
| **P1 5–10 edifici più visibili** | **non fatto: nessuna fonte** | Nessuna foto stradale di Mapillary/KartaView/Pugliacon/Commons è recuperabile (vedi [V7_URBAN_REFERENCE_BOARD.md](V7_URBAN_REFERENCE_BOARD.md)). Cambiare facciate, balconi e terrazze senza riferimenti sarebbe inventare: si lascia lo stato `PLACEHOLDER`. La semplificazione degli edifici lontani esiste già (strati A/B/C, impostori, batch) | |

## Prestazioni (Chrome headless, GL software, 1280×800; non sono stati misurati telefoni reali)

| Vista | prima (V7 base) | ora |
|---|---|---|
| Esplora | 5,80 ms · 105 draw · 230.846 tri | 6,54 ms · 109 draw · 247.182 tri |
| Settori | 4,83 ms · 66 draw · 277.822 tri | 4,96 ms · 51 draw · 265.910 tri |
| Vista dal posto | 9,35 ms · 89 draw · 864.521 tri | 8,27 ms · 72 draw · 853.136 tri |

GLB web 7,74 → 8,09 MB (backdrop + marciapiedi). Esplora costa ≈ 0,7 ms e 4 draw in più, in rumore di misura ±0,4 ms: il marciapiede è la voce più cara dell'ambiente ma resta sotto il 4 % dei triangoli. Dati: [`bench_live.txt`](v7-live-review/bench_live.txt).

## Non toccato
Orientamento, materiali interni, prato, reticolari, illuminazione, mosaico TARANTO. Test: 92 pass / 0 fail.
