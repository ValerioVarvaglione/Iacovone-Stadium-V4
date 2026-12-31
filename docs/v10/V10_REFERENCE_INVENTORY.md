# V10 — Inventario delle reference reali

Stato: 2026-12-05 · Ramo `milestone/v10-photographic-commercial-showcase`. **Nessuna fotografia o video è in questo repository**: gli originali restano in `~/Desktop/Iacovone/03-Reference/reference-reali-iacovone` (mai modificati, compressi o cancellati); le copie di lavoro e i derivati (fotogrammi, schede di contatto, confronti) stanno in `private/references/iacovone/` (ignorata da git). Nulla è stato inviato a servizi esterni. Le immagini portano filigrane/loghi di terzi (es. «VDC» nella foto 9): **non sono state rimosse** e nessun derivato è incluso nella build pubblica.

Diritti: provenienza e licenza delle foto/video **sconosciute** (UNKNOWN). Uso: solo riferimento privato per la modellazione. Non pubblicare derivati senza chiarire i diritti.

## Fotografie (12)
| # | File | Pixel | Byte | SHA-1 (8) | Contenuto OSSERVATO |
|---|---|---|---|---|---|
| 1 | reference-iacovone1.JPG | 1920×1440 | 434.465 | d3146a28 | Vista da collina, luce calda di sera: stadio sul lato lungo, blocchi residenziali bianchi a L in primo piano (4 piani, balconi continui, zoccolo rosso/bianco), pini, terreno secco. **Foto chiave per il pilota urbano.** |
| 2 | reference-iacovone2.JPG | 960×720 | 137.411 | ee07dda2 | Tele sulla copertura e sulle reticolari dell'anello opposto: manto in lamiera chiara con nervature, struttura reticolare scura a vista, seggiolini rossi. |
| 3 | reference-iacovone3.JPG | 960×720 | 118.349 | 7f2985c4 | Tele sul lato lungo: facciata argentata con giunti verticali curvi e forte variazione tra pannelli, copertura a falde con giunti, edificio bianco con scatola scala sul tetto. |
| 4 | reference-iacovone4.JPG | 960×720 | 120.993 | 9c888348 | Angolo arrotondato dello stadio e blocco a L bianco in primo piano (balconi, tende a strisce, tetto bitume a scatole scalari). |
| 5 | reference-iacovone5.JPG | 960×720 | 120.745 | 5a49421e | Testata/angolo: sbalzo della copertura sulla facciata, curvatura convessa, pilastri esterni a V sotto la pelle. |
| 6 | reference-iacovone6.JPG | 960×720 | 140.881 | c9099f26 | Contesto: tensostrutture bianche (temporanee), blocchi residenziali con balconi, pini, campo secondario. |
| 7 | reference-iacovone7.JPG | 960×720 | 124.862 | 36ec623f | Dettaglio facciata in luce radente: pelle metallica con micro-rilievo, giunti verticali, sbalzo del tetto. |
| 8 | reference-iacovone8.JPG | 2048×1072 | 349.926 | c09f8a7f | Interno **serale** da bordo campo: proiettori sull'anello superiore, prato verde intenso, seggiolini blu/rosso con mosaico «TARANTO», seggiolini neri in primo piano (temporanei). |
| 9 | reference-iacovone9.JPG | 2048×1152 | 955.866 | c7c6401b | Foto da drone, pianta completa: guscio argentato a «cuscino», apertura del tetto con angolo smussato, cantiere intorno, blocchi residenziali, strade. Filigrana «VDC». |
| 10 | reference-iacovone10.JPG | 614×800 | 76.787 | 7d5c9f07 | Esterno **notturno**: facciata illuminata (blu/magenta), lampioni ad alta pressione (luce calda), asfalto scuro. |
| 11 | reference-iacovone11.JPG | 1179×955 | 327.137 | 9198e9d5 | Drone a quota media: stadio, campo B/campi, strade e rotatoria, città e mare in lontananza. |
| 12 | reference-iacovone12.jpg | 1206×756 | 192.219 | 29d3d9fc | Drone alto verso la città e la laguna: contesto urbano lontano, campo B, verde. |

## Video (2) — entrambi sono **registrazioni dello schermo** di un telefono (non i file originali del drone)
| File | Codec | Pixel | fps | Durata | Byte | SHA-1 (8) | Note |
|---|---|---|---|---|---|---|---|
| reference-iacovone13.MP4 | HEVC + AAC | 1206×2622 | 60 | 27,34 s | 52.375.031 | 47a6b4c6 | Clip di un lettore social; contenuti analizzati nell'audit (prime 25 estrazioni). |
| reference-iacovone14.MP4 | HEVC + AAC | 1206×2622 | 60 | 77,71 s | 148.525.967 | 07bb2f10 | **Filmato da drone, priorità alta**: viste esterne e interne. Contenuto ruotato di 90°, **color grading verde-acqua/arancio molto marcato** (i colori NON sono affidabili per i materiali); i primi ~9 s sono dentro l'interfaccia del lettore con bande nere. |

Tagli di montaggio rilevati con ffmpeg (`select=gt(scene,0.25)`): 1,25 · 2,9 · 4,0 · 4,9 · 12,0 · 14,7 · 20,4 · 23,2 · 34,3 e poi **ogni ~2,8 s** fino a 70,9 e 75,1 s. Le inquadrature sono quindi brevi e ripetute (stesse viste ripassate più volte).

## Fotogrammi estratti (privati)
- `video-frames/v13_*`, `video-frames/v14_*` (25 fotogrammi della prima passata) e schede di contatto `notes/contact-v13.jpg`, `contact-v14.jpg`, `sheet-*.jpg`.
- **Filmato 14, estrazione densa (1 fps, 78 fotogrammi, 603 px di larghezza)**: `video-frames/v14_1fps/tNNN.jpg` (NNN = secondo + 1) e 4 schede con timestamp `notes/v14-1fps-0…3.jpg`.
- **Fotogrammi a piena risoluzione per categoria** (`video-frames/v14_cat/`): A panorama/copertura 10, 21, 41, 66 s · B curvatura della facciata 3, 6, 72, 76 s · C struttura e reticolari 56, 58, 60 s · D gradinate/mosaico 0, 24, 48 s · E bordo campo, bandierina, centrocampo 34, 36, 52, 63 s · F contesto 44, 47, 69 s · G proporzioni dall'alto 17, 37 s.
- Scheda di contatto delle 12 foto: `notes/stills-contact.jpg`.

## Mappa dei timestamp del filmato 14 (da schede 1 fps; il ritmo di 2,8 s vale dopo 34 s)
| Intervallo | Contenuto | Uso |
|---|---|---|
| 0–1 s | interno basso lungo il campo, seggiolini con «TARANTO» | gradinate |
| 2–8 s | esterno obliquo, orbita lenta sul guscio (con interfaccia del lettore) | facciata, copertura |
| 9–14 s | alto obliquo → quasi zenitale su campo e tetto, città e mare | proporzioni, contesto |
| 15–22 s | zenitale sul campo con tribuna; poi tutto lo stadio con tetto | pianta, apertura del tetto |
| 23–30 s | volo interno radente lungo la linea laterale: gradinata a mosaico, strutture a vista, oggetti neri a bordo campo | gradinate, bordo campo |
| 31 s | stacco nero | — |
| 32–36 s | volo radente sull'erba fino alla bandierina d'angolo | bordo campo, linee |
| 37–42 s | zenitale e poi obliquo su copertura | proporzioni |
| 43–47 s | stadio con contorno urbano e mare | contesto |
| 48–53 s | lungo la gradinata, poi centrocampo dall'alto | gradinate, linee |
| 54–61 s | volo interno lungo la tribuna con **reticolari a vista dietro l'anello** | struttura, reticolari |
| 62–64 s | cerchio di centrocampo dall'alto | campo |
| 65–70 s | obliquo sul tetto, poi arretramento largo con contesto | tetto, contesto |
| 71–77 s | orbita esterna lenta sulla facciata e sul tetto, con fondale marino (74–75 s dissolvenza al nero) | **curvatura, continuità del rivestimento** |

Il registro del lavoro di audit e la matrice delle discrepanze sono in `V10_PHOTOGRAPHIC_AUDIT.md` e `V10_ARCHITECTURAL_DISCREPANCIES.md`.
