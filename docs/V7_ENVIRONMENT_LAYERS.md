# V7 — Ambiente a strati (Smart Environment)

Principio: **non ampliare la città**, renderla più compatta e leggera. Nessun edificio spostato; orientamento dello stadio invariato; nessuna funzione nuova.

## Strati

| Strato | Raggio | Contenuto | Trattamento |
|---|---|---|---|
| **A** immediato | ≲ 180 m (+ Campo B, oggetti sciolti) | edifici attivi con finestre/balconi, alberi, strade, Campo B | massimo dettaglio disponibile (invariato) |
| **B** medio | ≈ 180–440 m + fascia lontana (batch MEDIUM/FAR) | blocchi semplificati con facciata in atlante condiviso, un draw per batch | visibile in Esplora e Panoramica settori; nascosto in dettaglio settore e vista dal posto; FAR nascosto in profilo LOW |
| **C** sfondo | 330–640 m | `URB_backdrop_impostors`: 261 volumi da impronte OSM archiviate, **1 mesh, 1 materiale, vertex colour, 8.156 tri**, 14.488 vertici | solo in Esplora, sfumato dalla nebbia (smoothstep 240→720 m, 90 %); mai presentato come foto reale di Taranto |

Etichette: `v7_layer = 'C'`, `evidence = estimated`, `footprint_evidence = verified (OSM)`, `height_evidence = estimated`.

## Camera-aware (`ENV_LAYERS` in `main-premium.js`)

| Modalità | Strati visibili | Intento |
|---|---|---|
| explore | A B C | stadio + adiacenze credibili + sfondo atmosferico |
| overview (settori) | A B | stadio protagonista, contesto secondario |
| focus / drawer | A | contesto minimo |
| eye (vista dal posto) | — | massima qualità interna: geometria urbana disabilitata |

Il terreno resta sempre visibile (nessun bordo, nessuna piattaforma). Il backdrop si dissolve con `ctxDim` come il resto del contesto.

## Prestazioni (stesso browser headless Chrome, GL software, 1280×800, dpr 1, K=10)

| Vista | ms/frame prima → dopo | draw prima → dopo | triangoli prima → dopo |
|---|---|---|---|
| Esplora (giorno) | 5,80 → 5,70 | 105 → 106 | 230.846 → 239.002 (+8.156 backdrop) |
| Settori | 4,83 → 4,98 | 66 → **49** | 277.822 → **257.748** |
| Vista dal posto | 9,35 → **8,33** | 89 → **73** | 864.521 → **853.148** |
| Esplora (notte) | 6,25 → 5,48 | 106 → 107 | 230.848 → 239.004 |
| Vista dal posto (notte) | 9,43 → 8,36 | 89 → 73 | 864.521 → 853.148 |

Peso GLB web: 7,74 → 7,89 MB (+0,15 MB per il backdrop). Dati grezzi: [`bench_env_prev.txt`](v7-environment/bench_env_prev.txt), [`bench_env_new.txt`](v7-environment/bench_env_new.txt).

Lettura onesta: il guadagno è nelle modalità interne (−16 / −17 draw, −20 k / −11 k tri), dove prima si disegnava contesto invisibile o irrilevante. In Esplora l'ambiente costa +1 draw e +3,5 % tri per la profondità atmosferica. I ms/frame in GL software hanno rumore ≈ ±0,4: **nessun telefono reale è stato misurato**. Tecniche già presenti e non rifatte: istanze (alberi, seggiolini), AO per vertice, DPR adattivo, KTX2/Meshopt nel GLB. L'atlante e le LOD urbane dedicate non sono stati aggiunti perché il costo urbano era già basso (≈ 32 k tri totali).

## Confronti

- Hero: [ovest](v7-environment/cmp_hero_west.jpg), [est](v7-environment/cmp_hero_east.jpg) — stessa camera fissa, prima/dopo (copertura chiara as-built, orizzonte con sagome di fondo).
- Settori: [panoramica](v7-environment/cmp_sector_overview.jpg), [ovest](v7-environment/cmp_sector_west.jpg), [est](v7-environment/cmp_sector_east.jpg) — blocchi lontani rimossi, stadio protagonista.
- Vista dal posto: [ovest](v7-environment/cmp_seat_west.jpg).
- Mobile 390×844 @2x: [hero](v7-environment/cmp_mobile_hero.jpg), [settore](v7-environment/cmp_mobile_sector.jpg), [obliqua](v7-environment/cmp_mobile_oblique.jpg).

## Limiti

- Composizione "aerea obliqua cinematica" non cambiata: nessuna nuova camera; sky/vuoti ridotti solo dal backdrop e dall'haze.
- Sagome del backdrop: volumi estrusi senza dettaglio, altezze stimate.
- Test: `node --test` → 88 pass / 0 fail (incluso test backdrop: 1 mesh, ≤ 12 k tri, raggio minimo ≥ 230 m, nessun vertice dentro gli edifici attivi).
