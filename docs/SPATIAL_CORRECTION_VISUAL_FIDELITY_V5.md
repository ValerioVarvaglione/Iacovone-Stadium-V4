# Spatial correction + visual fidelity pass

Branch `milestone/spatial-correction-visual-fidelity` (da `0360010`). Nessun push. Screenshot reali del viewer in `docs/v5-screenshots/` (Chrome headless, GPU M1, 1440×900). Audit dei settori: [SECTOR_ORIENTATION_AUDIT.md](SECTOR_ORIENTATION_AUDIT.md).

## 1. Errori trovati
| # | Errore | Gravità | Prova |
|---|---|---|---|
| 1 | **Contesto urbano speculare** rispetto allo stadio (Campo B, strade, isolati invertiti est↔ovest) | alta | registrazione OSM: RMS 325 m senza riflessione, 9,7 m dopo la correzione |
| 2 | Piazzale d'asfalto sotto 7 edifici e sotto il bordo di Campo B | media | test `plaza-clearance` (prima: bounding box sovrapposti, 5 edifici) |
| 3 | Prato di Campo B scuro e piatto (bitmap V3) | bassa | screenshot `prima-dopo-*` |
| 4 | Facciata in lamiera stirata trasparente fino a 130 m: dall'esterno si leggeva l'interno (prato verde, posti) come puntinatura | media | screenshot a 60 m dal fianco nord |
| 5 | Mosaico TARANTO poco leggibile: glifi 5×7 a 2,0 m su file da 0,9 m (tratti da 2 o 3 posti, a scatti), contrasto blu/rosso basso | media | tracciato 2D dai posti e screenshot |
| 6 | Posti LOD0 a due lastre senza spessore | bassa | screenshot da vicino |
| 7 | Nervature della copertura più chiare dei pannelli (effetto «wireframe CAD») | bassa | hero |

Non erano errori: i nomi dei settori (veri una volta corretto il contesto), l'assenza di edifici dentro lo stadio, di alberi e di arredi (già archiviati in V4).

## 2. Correzioni applicate
- **Blender** (`stage1b_geo_mirror.py`, nuovo, eseguito da `run_all.sh`): riflessione del contesto attraverso l'asse lungo dello stadio con normali capovolte (1078 mesh); ritaglio del piazzale con booleane esatte attorno a 7 impronte (+2 m) e a 3 m dalla recinzione di Campo B (8 → 188 vertici). Stadio, scritta, tunnel e bandierine invariati. File `.blend` V5.1 e backup non toccati.
- **Posti** (`seat-geometry.js`, solo LOD0): guance laterali stampate e bordo arrotolato dello schienale; da 622 k a 793 k triangoli nel punto di vista dal posto (solo da vicino).
- **Mosaico** (`seat-paint.js`, `branding.js`): font 4×7, pixel di 2,7 m = 3 posti (≈ quadrati con 2 file), una sola cella tra le lettere, contorno bianco di un posto, blu delle lettere più chiaro (`0x2f78ff`), contorno parametrico (`outlineMetres`, `outlineRows`). Ancora composto da colori per-istanza dei posti: ID e inventario invariati.
- **Scritta esterna**: bagliore notturno raddoppiato (retroilluminata). Il blu 3D da 88 m e la posizione sul lato est restano come da V3/V4 (verificati nell'hero giorno e notte).
- **Facciata**: i fori della lamiera si chiudono tra 10 e 60 m (prima 45–130 m).
- **Campo B**: prato con la texture dell'erba del campo principale, tinta più scura e naturale.
- **Copertura**: nervature dello stesso tono scuro dei pannelli.

## 3. Mappatura finale dei settori
| Etichetta | Chiave | three.js | Geografia |
|---|---|---|---|
| Curva Nord | `north` | +x | nord |
| Curva Sud | `south` | −x | sud |
| Tribuna Est | `east` | +z | est (lato di Campo B) |
| Tribuna Ovest | `west` | −z | ovest (mosaico TARANTO) |

## 4. Elementi rimossi dalla scena
In questa passata: **nulla di nuovo** (si è corretta la posizione, non ridotto altro). Restano esclusi dalla V4: 3 annessi OSM del 2016 dentro l'impronta, 592 edifici oltre i 230 m, 61 alberi, 60 elementi di arredo (tutti in `ARCHIVE_NOT_EXPORTED`, non cancellati, non esportati). La parte di piazzale sotto edifici e Campo B è stata ritagliata.

## 5. Edifici mantenuti
66 edifici OSM nel GLB: 33 entro 150 m (il più vicino a 17,2 m dal perimetro) e 33 tra 150 e 230 m. Impronte **VERIFICATE** (OSM), altezze **STIMATE**, facciate **PLACEHOLDER**. Nessuna estensione del quartiere.

## 6. Miglioramenti ai dettagli architettonici
Posti con spessore (guance e bordo), mosaico leggibile, lamiera stirata coerente con la distanza, nervature di copertura meno «CAD», scritta retroilluminata, Campo B credibile. **Non fatti** (richiedono geometria nuova nel sorgente Blender o texture non disponibili): parapetti vetrati nuovi, gradini scolpiti tra le file, schermi LED, mappe PBR scaricate da librerie CC0, baking delle texture.

## 7. Prestazioni (stesse condizioni, `__iacovone.bench`, ms per fotogramma sincroni)
| Vista | dpr 1 | dpr 2 | Draw call | Triangoli | V4 precedente (dpr 1 / dpr 2, draw, tri) |
|---|---|---|---|---|---|
| Esterno | 6,1 ms | 10,8 ms | 94 | 160 k | 5,0 / 10,4, 95, 160 k |
| Settore | 4,9 ms | 12,3 ms | 61 | 272 k | 5,1 / 13,5, 64, 272 k |
| Dal posto | 8,5 ms | 14,3 ms | 81 | 793 k | 7,3 / 15,2, 78, 622 k |

Chrome headless è limitato a 30 Hz in questo ambiente (anche per la build precedente): si confrontano i millisecondi, non gli fps. Una sola macchina (M1), nessun dispositivo fisico. Three.js/WebGL invariati; nessun esperimento WebGPU in questa passata.

## 8. Verifiche
- 62 test Node (7 nuovi: orientamento geografico ×5, piazzale ×2); il test geografico fallisce sul GLB precedente.
- Camera Engine **non modificato**: 0 intersezioni su tutti i percorsi, quota occhi 1,18 m.
- Screenshot: `docs/v5-screenshots/` (hero giorno/notte, settore, mosaico frontale e obliquo, vista dal posto, scritta, quattro confronti prima/dopo; a sinistra il «prima»).

## 9. Limiti residui
- Mosaico: leggibile dalla tribuna opposta e dal settore; dagli angoli molto obliqui le file in rampa lo spezzano ancora in colonne.
- La facciata del progettista è più speculare e continua della nostra lamiera opaca.
- Prima/dopo ottenuti con lo stesso codice del viewer e il GLB precedente: mostrano la correzione spaziale, non le modifiche ai materiali.
- Nessuna libreria CC0 scaricata; nessun baking; edifici senza foto di facciata.
- Misure su un solo Mac, solo Chrome.
