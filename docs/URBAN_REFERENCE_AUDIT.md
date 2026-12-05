# Audit di riferimento urbano — V3

Ambito: contesto dello stadio Iacovone (Taranto). Non è stato ampliato il quartiere; è stato **ridotto** l'attivo (vedi [SPATIAL_INTEGRITY_REPORT.md](SPATIAL_INTEGRITY_REPORT.md)).

## Cosa è documentato per gli edifici
| Attributo | Fonte | Classe |
|---|---|---|
| Impronta (contorno, posizione) | OpenStreetMap, ritaglio `outputs/iacovone-osm-context-v4.geojson` (389 way, 216 `building`) © OpenStreetMap contributors, ODbL | **VERIFICATA** (come mappata; 3 annessi del 2016 non più esistenti sono esclusi) |
| Altezza / numero di piani | nessun tag `height` né `building:levels` nei 216 edifici del ritaglio | **STIMATA** (valori del generatore) |
| Facciata (finestre, balconi, cornici, intonaco, tetti) | atlanti procedurali originali (`outputs/v4-source/`, `V4_VISUAL_REPORT.md`) | **PLACEHOLDER** coerente con l'area, non derivata da foto |
| Colori | palette procedurale (sabbia, crema, perla, pesca, grigio) | **STIMATA** |
| Vegetazione | posizioni dal GLB; forma e colore procedurali (V3: `vegetation.js`) | **PLACEHOLDER** |
| Campo B | impronta OSM (way 85729793) | impronta **VERIFICATA**, aspetto scenografico |

Nessuna immagine generata con AI è usata come prova; nessuna texture di Google Maps/Earth/Street View.

## Fonti urbane previste dal brief e stato
| Fonte | Stato |
|---|---|
| OSM | usata (impronte, strade) |
| Wikimedia Commons | consultata nella fase V4 (metadati in `work/v4-research/commons-info.json`); nessuna foto di edificio riusata |
| Mapillary, KartaView, Pugliacon, Salinella (foto per edificio) | **non usate**: nessun download in questa passata; nessuna facciata del quartiere è quindi derivata da fotografie |

## Classificazione per priorità visiva (zone)
| Zona | Distanza dal perimetro | Edifici attivi | Trattamento |
|---|---|---|---|
| A | ≤ 150 m | 33 | massimo dettaglio disponibile (finestre, balconi, ringhiere, porte) |
| B | 150–330 m | 106 | batch semplificati |
| C | > 330 m | 0 (519 fuori scena, dati intatti) | esclusi dalla scena attiva |
| Esclusi (zona stadio) | < 3 m dal perimetro | 3 | annessi OSM 2016 obsoleti |

## Miglioramenti V3 al contesto
- Alberi: chiome da 20 triangoli a ciuffi irregolari (~900 triangoli, 5 blob, colore per albero tra leccio, pino, olivo, alloro) con luce piena in alto e ombra sotto; 61 alberi.
- Terreno aperto: da bitmap grigio-verde scuro (leggibile come acqua) a terra battuta mediterranea procedurale; asfalto del piazzale non più violaceo.
- Bordo della scena: il terreno (1,8 km) sfuma nel colore dell'orizzonte oltre ~420 m, quindi nessun bordo visibile dalle inquadrature previste.
- **Non fatto:** balconi/persiane/cornicioni aggiuntivi sugli edifici prioritari, lampioni e cordoli nuovi: avrebbero richiesto geometria nuova nel sorgente Blender. Residuo noto.

## Per migliorare la fedeltà (richiede azioni esterne)
1. Foto di facciata con licenza compatibile (Commons/Mapillary) per i 5–8 edifici più visibili dall'hero, da usare come riferimento per colori e ritmo delle aperture.
2. Altezze: rilievo o stima fotografica per edificio; oggi sono ipotesi.

## Aggiornamento V7 (2026-12-05)
Audit completo dei riferimenti e strati ambientali: vedi [V7_REFERENCE_REGISTRY.md](V7_REFERENCE_REGISTRY.md), [V7_URBAN_REFERENCE_BOARD.md](V7_URBAN_REFERENCE_BOARD.md), [V7_ENVIRONMENT_LAYERS.md](V7_ENVIRONMENT_LAYERS.md). Esito invariato: nessuna foto stradale disponibile; facciate PLACEHOLDER, altezze STIMATE.
