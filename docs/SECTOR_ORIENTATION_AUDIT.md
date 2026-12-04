# Audit dell'orientamento dei settori — passata «Spatial correction + visual fidelity»

Branch `milestone/spatial-correction-visual-fidelity`. Test automatico: `outputs/iacovone-viewer/test/geo-orientation.test.js` (5 test; 4 su 5 **falliscono** sul GLB precedente, passano sul nuovo). Pipeline Blender: `outputs/v4-blender-source/stage1b_geo_mirror.py`.

## Domanda
I nomi Curva Nord / Curva Sud / Tribuna Est / Tribuna Ovest sono veri nel mondo, non solo nell'inquadratura?

## Metodo (nessuna assunzione sull'inquadratura)
1. **Asse del modello.** Campo principale 105 × 68 lungo X (Blender e three.js); nel viewer `north` = +x, `south` = −x, `east` = +z, `west` = −z.
2. **Fonte geografica.** `outputs/iacovone-osm-context-v4.geojson` (OpenStreetMap, © contributors, ODbL): impronte degli edifici, campo principale (way 298330262), Campo B (way 85729793) e le tribune **nominate in OSM**: Curva Nord (397709745), Curva Sud (397709746), Gradinata Est (397709747), Tribuna (397712072).
3. **Registrazione.** Le impronte OSM dei 66 edifici attivi sono state abbinate ai loro centroidi nel GLB con una sola rotazione + traslazione (Procrustes 2D). Prima prova: **con** riflessione consentita il residuo era 4 m (661 edifici), **senza** riflessione 878 m.
4. **Verifica delle tribune e di Campo B** dopo la registrazione.

## Errore trovato
Il contesto urbano ereditato da V3/V4.0 era **l'immagine speculare** della mappa OSM rispetto al sistema dello stadio: +X puntava a nord ma +Y puntava a **est** (sistema sinistrorso). Nello stadio, invece, `east` è +z (destrorso: nord × alto = est). Conseguenze:

| Elemento | Prima (speculare) | Realtà OSM |
|---|---|---|
| Campo B | sul lato `west` (−z) | a **est** del campo principale → lato `east` (+z) |
| Strade e isolati | invertiti est↔ovest rispetto allo stadio | — |
| Etichette dei settori | formalmente giuste per lo stadio, **false rispetto all'intorno** | — |

Residuo test sul GLB precedente: RMS 325 m, Campo B a z = +71 con rotazione −154°, tre tribune sul lato sbagliato.

## Correzione
`stage1b_geo_mirror.py` riflette tutto il contesto (Campo B, strade, marciapiedi, parcheggi, terreno, 66 edifici attivi e archivio) attraverso l'asse lungo dello stadio (Blender y → −y), appiattendo le normali. **Lo stadio non è toccato.** Il campo principale resta l'ancora: la posizione di Campo B rispetto al campo coincide con l'OSM al decimetro (verificato prima e dopo). Le etichette non cambiano: ora sono vere.

## Mappatura finale (verificata)
| Chiave interna | Asse three.js | Direzione geografica | Etichetta pubblica | Prova |
|---|---|---|---|---|
| `north` | +x | **nord** (≈ −10° da nord geografico) | Curva Nord | OSM «Curva Nord» a (83, −41) m |
| `south` | −x | sud | Curva Sud | OSM «Curva Sud» a (−83, −37) m |
| `east` | +z | **est** | Tribuna Est | OSM «Gradinata Est» a (0, +57) m; Campo B a (−38, +117) m |
| `west` | −z | **ovest** | Tribuna Ovest | OSM «Tribuna» a (30, −61) m |

Misure del test (66 edifici abbinati, rotazione ≈ −100°, **RMS 9,7 m**, soglia 12 m). Le tribune OSM sono quelle del vecchio stadio: sono usate per il lato, non per la forma.

## Cosa è stato verificato nel viewer
- Etichette fluttuanti, pulsanti, pannello laterale, evidenziazione del settore e testi descrittivi usano `SECTOR_LABEL` / `SECTORS` della stessa chiave: nessun nome da correggere (test `le etichette pubbliche…`).
- **Mosaico TARANTO** su `west` = **Tribuna Ovest**, anello inferiore; guarda la Tribuna Est. Posizione **STIMATA** (la reference non indica la tribuna).
- **Scritta IACOVONE STADIUM** sul lato `east` (Tribuna Est, il lato di Campo B). Il lato è una **PROPOSTA** configurabile in `branding.js`.
- Nota d'uso: il pannello avverte «Nomi e orientamento dei settori sono indicativi» perché la denominazione ufficiale dei nuovi settori non è pubblica.

## Limiti
- La registrazione usa gli edifici OSM; lo stadio nuovo (Cecchetto&Associati, 2026) non è mappato in OSM: la sua forma è quella del modello, ancorata al campo principale.
- Lo scarto RMS di 9,7 m include le correzioni manuali con cui V3 aveva spostato alcuni edifici; non è errore di orientamento (che sarebbe di centinaia di metri).
- Nessun rilievo sul campo e nessuna foto georiferita: verifica solo cartografica.
