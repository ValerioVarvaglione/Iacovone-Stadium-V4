# V6 · B — Strutture urbane di origine non verificata attorno a Campo B

Branch `milestone/v6-professional-technical-art`. Registro completo per oggetto: [`outputs/urban-registry-v6.json`](../outputs/urban-registry-v6.json) (69 voci: 66 edifici attivi + 3 annessi archiviati). Pipeline: `outputs/v4-blender-source/stage5_small_structures.py`. Screenshot: `docs/v6-screenshots/B-*.jpg`.

## 1. Che cosa erano
Le «costruzioni sconosciute» a sud e a nord di Campo B sono **edifici OSM di 17–59 m²** (`building=yes`, ultima modifica OSM 13/02/2016). La tipologia procedurale della V4 li aveva trasformati in palazzine residenziali con balconi, ringhiere e finestre, alte 6–15,5 m: una pianta di 17 m² diventava una torre di 15,5 m. Nessuna fonte lo giustifica.

## 2. Che cosa dicono le fonti (e che cosa no)
| Elemento | Esito |
|---|---|
| Impronta, posizione | **VERIFICATA** (OSM, snapshot 2026-12-03, ODbL): coordinate e area per ogni oggetto nel registro |
| Data | l'unica data disponibile è l'**ultima modifica OSM** (2016-02-13 per quasi tutti): **non** è una data di rilievo |
| Ortofoto | Esri World Imagery, consultata per riferimento (non salvata nel repository; il servizio non dichiara la data di ripresa, ma mostra lo stadio precedente): conferma **volumi bassi, a un piano, con copertura piatta** a sud di Campo B e due piccoli edifici bianchi a sud della vecchia tribuna (OSM 397710646 e 397711074, già archiviati) |
| Foto da terra | **nessuna raccolta**: la funzione reale è **SCONOSCIUTA** salvo dove un tag OSM la dichiara (cabine elettriche `power=substation`, capannoni `building=shed`, un fast-food, un autolavaggio) |
| Appartenenza al vecchio complesso sportivo | **PROBABILE** (entro 40 m da Campo B o dalle vecchie tribune) ma non dimostrata |
| Altezza | **STIMATA**: l'ortofoto verticale non la fornisce |

## 3. Decisione applicata
Regola unica, basata sull'evidenza e non sul fatto che «c'erano già»: ogni edificio attivo con impronta **< 150 m²** e senza tag residenziale (`apartments`, `residential`, `house`) è ricostruito come **volume estruso dall'impronta con tetto piatto**: 3,0 m (capannone), 3,5 m (cabina), 4,0 m (attività commerciale), 3,2 m altrimenti; **niente balconi, ringhiere, finestre da appartamento**; una porta; intonaco liscio dello stesso colore (i vecchi materiali `URB_*` portano un atlante di facciata con finestre disegnate). **18 edifici corretti**: 397709778, 397711733, 397711571, 397710948, 397711299, 397710809, 397710836, 397711332, 397710801, 397710783, 397710658, 397710598, 397710746, 397710827, 397711249, 397710619, 397711043, 397711433.
Non cambia nulla altrove: stessi oggetti, stesse posizioni; nessun edificio o albero aggiunto. Restano archiviati (non esportati) i 3 annessi 2016 dentro l'impronta del nuovo stadio, 592 edifici oltre i 230 m, 61 alberi, 60 arredi.

## 4. Oggetti entro 70 m da Campo B + annessi archiviati
| OSM id | lat, lon | m² | tag OSM | ultima modifica | dist. Campo B (m) | altezza | decisione |
|---|---|---|---|---|---|---|---|
| 397711299 | 40.452068, 17.271263 | 17 | yes  | 2016-02-13 | 4.0 | 15.5 → 3.2 m | CORRECTED -> AUXILIARY_SMALL 3.2 m, flat roof, no balconies |
| 397711571 | 40.452041, 17.271202 | 18 | yes  | 2016-02-13 | 6.0 | 6.2 → 3.2 m | CORRECTED -> AUXILIARY_SMALL 3.2 m, flat roof, no balconies |
| 397710809 | 40.453148, 17.271286 | 59 | yes  | 2016-02-13 | 7.6 | 6.2 → 3.2 m | CORRECTED -> AUXILIARY_SMALL 3.2 m, flat roof, no balconies |
| 397710161 | 40.451875, 17.271405 | 571 | yes  | 2016-02-13 | 27.3 | 6.2 m | KEEP (typology unchanged) |
| 397710401 | 40.453531, 17.271698 | 1063 | yes  | 2016-02-13 | 45.6 | 6.2 m | KEEP (typology unchanged) |
| 397710646 | 40.451950, 17.270578 | 121 | yes  | 2016-02-13 | — | — | ARCHIVED (not exported): inside the footprint of the new stadium; belonged to the pre-renovation complex (OSM 2016) |
| 397711074 | 40.451955, 17.270770 | 169 | yes  | 2016-02-13 | — | — | ARCHIVED (not exported): inside the footprint of the new stadium; belonged to the pre-renovation complex (OSM 2016) |
| 397711114 | 40.452164, 17.270988 | 17 | yes  | 2016-02-13 | — | — | ARCHIVED (not exported): inside the footprint of the new stadium; belonged to the pre-renovation complex (OSM 2016) |

## 5. Intersezioni su tutta la scena finale (`scripts/runtime-intersections.mjs`, esito in `docs/v6-runtime-intersections.json`)
Eseguito sulla scena viva (GLB **più** geometria aggiunta a runtime: posti istanziati LOD, terrazze, ringhiere, scritta, dettagli): 66 edifici × 29 solidi dello stadio (compresa la nuova struttura V6 e la scritta) × oggetti runtime. **0 sovrapposizioni**, nessun edificio entro 3 m dallo stadio (minimo 8,8 m dall'involucro convesso dei solidi). Le sovrapposizioni tra edifici sono verificate sui triangoli/spigoli di base reali (esatte per impronte a L), non sull'involucro convesso. Cupola del cielo e terreno sono esclusi per definizione.

## 6. Limiti
- Senza foto da terra o rilievo non si può dire a che cosa servissero (spogliatoi, biglietterie, locali tecnici…): il modello li mostra come **volumi bassi non identificati**.
- L'ortofoto ha data non dichiarata; le strutture potrebbero non esistere più nel cantiere del nuovo stadio. Se esiste un rilievo aggiornato, questi 18 volumi vanno confrontati con quello.
- Le altezze degli edifici **≥ 150 m²** restano quelle stimate dalla tipologia V4 (6,2–18,6 m): non verificate in questa passata.
