# Integrità spaziale — stadio e contesto urbano

Strumenti: `outputs/iacovone-viewer/scripts/audit/spatial-audit.mjs` (GLB, coordinate mondo, vista in pianta), `src/urban-policy.js` (funzioni pure condivise da viewer, audit e test), `test/spatial-integrity.test.js`.

## Metodo
1. Dal GLB (`iacovone-v5-1-web.glb`) si leggono tutte le mesh con matrice mondo e campioni dei vertici.
2. **Zona di esclusione** = inviluppo convesso (pianta) di facciata, copertura, reticolari, basamento e ARCH_* (±96,8 × ±74,8 m) + margine di 3 m.
3. Ogni oggetto urbano è classificato per distanza dell'impronta dal perimetro: EXCLUDED, zona A (≤150 m), B (≤330 m), C (oltre).
4. Controlli aggiuntivi: duplicati (stesso bounding box), sovrapposizione con il piazzale `ENV_asphalt_forecourt`, georeferenziazione (confronto con GeoJSON).

## Esito
| Controllo | Risultato |
|---|---|
| Edifici dentro il perimetro dello stadio | **2** (OSM way/397710646 a x=−96,4 z=−40,6; way/397711074 a x=−98,6 z=−56,5) |
| Edifici entro 3 m dal perimetro | **1** (way/397711114, a 2,8 m) |
| Edifici che intersecano copertura/facciata/basamento | solo i precedenti (appartengono al perimetro) |
| Duplicati | 0 |
| Edifici nel piazzale | `397709778` (17,5 m dal perimetro) e `397710161` (27 m) toccano il bordo del rettangolo stimato del piazzale; sono edifici OSM reali **conservati**. Il rettangolo del piazzale (±123 × ±96 m) è una stima di progetto, non una planimetria: la causa è il piazzale sovradimensionato, non gli edifici |
| Campo B | sovrapposto al bordo nord-ovest del piazzale stimato: scenografia conservata |
| Alberi nel Campo B | 0 rilevati |
| Georeferenziazione | nessuno scostamento rilevato: le impronte coincidono con il GeoJSON (stessa origine) |

## Causa radice
**A — dati OSM obsoleti.** I tre edifici hanno `osm_timestamp` 2016-02-13, nessun tag oltre `building=yes`, e cadono dove oggi sorge il nuovo stadio: sono gli annessi del vecchio Iacovone (mappati prima della ristrutturazione). Non sono errori di coordinate (D), né duplicati (B), né posizionamento dello stadio (C), né oggetti procedurali (E).

## Azioni
| Oggetto | Stato | Motivo |
|---|---|---|
| 3 edifici (+3 tetti) | **Esclusi** dalla scena attiva (nel GLB e nel GeoJSON restano) | obsoleti, dentro la zona di esclusione |
| 33 edifici in zona A | **Conservati** | vicini reali |
| 106 in zona B | **Conservati** (batch semplificati) | contesto intermedio |
| 519 in zona C | **Fuori dalla scena attiva** (dati intatti) | oltre 330 m, nessuna inquadratura li valorizza |
| Piazzale stimato | **Conservato**, dichiarato ESTIMATED | |

Scena urbana attiva: da 661 a **139 edifici** (zone A+B), 790 oggetti→ ridotti secondo `window.__urban.report` (ultimo conteggio nel viewer).
Test: `npm test` fallisce se un edificio/albero/panchina attivo entra nel perimetro+3 m, se compaiono duplicati, o se cambia l'elenco degli esclusi.
