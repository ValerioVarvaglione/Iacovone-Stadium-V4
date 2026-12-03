# Iacovone V4 — verifica visiva e tecnica

3 dicembre 2026 · branch `milestone/digital-twin-urban-fidelity-v4` · scena Blender 3D Jutsu rev. 18.

## Risultato osservato

La scena mantiene **661 impronte edilizie OSM**. La passata visiva aggiunge sei atlanti di facciata con finestre, cornici, ombre di solaio e variazioni di intonaco; tetti con materiali separati; texture metalliche e di terreno; 20 nuovi alberi nelle adiacenze, sei panchine e 18 lampioni. Una verifica del viewer ha individuato alberi sul Campo B: gli oggetti sono stati spostati, con una distanza minima di 9,46 m dal limite del campo nel modello. Non è stato ampliato il perimetro geografico.

Il cambio rispetto alla V3 è visibile nelle facciate, nel piazzale, nella vegetazione e nelle inquadrature. **L'edificato rimane una ricostruzione indicativa**: le impronte non forniscono altezze, prospetti o finiture. Il modello non è un rilievo dello stato costruito.

## Provenienza e materiali

| Elemento | Provenienza | Uso |
|---|---|---|
| Impronte, viabilità e Campo B | [OpenStreetMap, ODbL 1.0](https://www.openstreetmap.org/copyright); vedi [reference board](REFERENCE_BOARD_V4.md) | Geometria urbana georeferenziata; attribuzione nel viewer. |
| Texture baked in Blender | Generazione procedurale originale negli script `v4-source/` | 17 materiali con immagini collegate al Principled BSDF; 18 immagini packed nella scena. |
| Asfalto, mappe diffuse/normal/roughness | [Poly Haven, Aerial Asphalt 01](https://polyhaven.com/a/aerial_asphalt_01), [CC0](https://polyhaven.com/license) | Applicate nel viewer al piazzale e alle strade. |
| Intonaco, mappe diffuse/normal/roughness | [Poly Haven, Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall), [CC0](https://polyhaven.com/license) | Applicate nel viewer al basamento in cemento. Le facciate mantengono gli atlanti baked. |
| HDRI | [Poly Haven, Construction Yard](https://polyhaven.com/a/construction_yard), [CC0](https://polyhaven.com/license) | Riflessioni ambientali nel viewer; non è lo sfondo fotografico della scena. |
| Rossoblù e nome del club | [SS Taranto Calcio, sito ufficiale](https://www.sstarantocalcio.it/news/458602483206/ss-taranto-calcio-chiusa-la-consultazione-online-ecco-il-nuovo-logo-scelto-dai-tifosi) | Identità cromatica. I valori esadecimali del concept sono scelti artisticamente, non estratti come specifica ufficiale. |

Il GLB Blender include 19 immagini e materiali PBR con texture collegate. La variante web aggiunge tangenti MikkTSpace per le normal map. Nel browser sono state caricate tutte e nove le mappe Poly Haven previste (tre per ciascuna superficie bersaglio) e l'HDRI (`hdriLoaded: true`). Le texture Poly Haven sono applicate **a runtime nel viewer**; non sono incorporate nel file `.blend` o nel GLB. Questa distinzione evita di attribuire al file Blender materiali che esistono solo nel viewer.

## Stato delle ricostruzioni

| Stato | Elementi |
|---|---|
| **verified** | Impronte OSM dei 661 edifici, posizione e contorno OSM del Campo B, tracciati OSM; forma generale dello stadio e distribuzione cromatica osservate nelle reference e nelle foto di cantiere. |
| **estimated** | Altezze degli edifici, sei tipologie di facciata, tetti, vegetazione e arredo, quote e dettagli del Campo B, materiali della facciata dello stadio, proporzioni ricavate prospetticamente. |
| **placeholder / concept** | Scritta `IACOVONE STADIUM`, composizione grafica, colori esatti della UI e volumetrie di fondo prive di riscontro fotografico puntuale. La scritta non rappresenta segnaletica ufficiale. |

La [reference board V4](REFERENCE_BOARD_V4.md) distingue fotografie, rendering del progettista, elaborati ufficiali e dati OSM. Nessuna immagine generata da AI è usata come prova del reale; le reference fotografiche non sono texture del modello.

## Verifiche

| Controllo | Esito |
|---|---|
| Blender | Scena rev. 18: 661 edifici; 17 materiali con texture su Principled BSDF; 18 immagini packed; render dalla camera Campo B ispezionato. |
| GLB Blender | 8,96 MB, 36 materiali, 19 immagini, 88.516 triangoli. |
| GLB web | 11,89 MB, tangenti generate; validatore glTF: **0 errori**. Restano sei avvisi per atlanti 384×384 non power-of-two e 296 avvisi di UV non usate in mesh secondarie. |
| Build e test | `npm run build` e `npm test` superati; due test sui posti. |
| Viewer reale | Caricamento modello, texture e HDRI; esterno giorno/notte, Campo B, settore, posto e ritorno all'esterno verificati con screenshot. |
| Prestazioni browser | Su viewport desktop del browser di prova, profilo MEDIUM e GLB web finale: esterno 198–199 draw call, ~88.5k triangoli; transizione settori 171 draw call, ~196.4k triangoli (157 a regime nella prova precedente); posto 158 draw call, ~205.5k triangoli. Le transizioni campionate erano circa 59–60 fps; p95 frame time 17,3–17,7 ms. Sono misure locali, non una garanzia per altri dispositivi. |

### Screenshot del viewer

- [Esterno hero](viewer-v4-hero.jpg)
- [Stadio e Campo B](viewer-v4-campo-b.jpg)
- [Notte](viewer-v4-night.jpg)
- [Mappa settori](viewer-v4-sector.jpg)
- [Vista dal posto](viewer-v4-seat.jpg)

## Rigenerazione

Partire da `iacovone-v3.blend` e applicare in Blender, nell'ordine, `v4-source/build_urban_from_v3.py`, `lookdev_v4.py`, `finish_scene_v4.py`, `facade_atlas_v4.py`, `roof_surfaces_v4.py`, `forecourt_detail_v4.py` e `fix_campo_b_clearance_v4.py`; poi esportare GLB. Lo script `build_urban_from_v3.py` incorpora il ritaglio OSM usato; `osm-2km-compact.json` conserva i dati di supporto. Per il viewer, generare tangenti con `gltf-transform tangents` e ricostruire la build con `npm run build`. Le dimensioni V3 restano parametriche in `build_iacovone_v3.py`; le stime urbane principali sono modificabili negli script V4.

## Limiti da mantenere visibili

Le geometrie urbane non sono facciate fotogrammetriche; una parte degli edifici resta semplificata a distanza. Non è stata verificata una tavola quotata completa del nuovo involucro. Il cielo e l'illuminazione notturna sono direzione artistica. Alcune masse OSM prossime al piazzale possono non riflettere lo stato definitivo del cantiere; vanno confrontate con ortofoto recenti prima di presentare il modello come digital twin metrico.
