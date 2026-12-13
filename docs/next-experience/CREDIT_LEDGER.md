# Registro crediti — Iacovone Next Experience

Regole: una riga per generazione; nessuna riga passa a `EXECUTED` senza (1) privacy confermata dal proprietario, (2) preventivo fresco, (3) approvazione esplicita della singola riga. I crediti reali si leggono con `get_account` prima e dopo. Gli asset generati si salvano in `outputs/next-experience/assets/` con questa riga come provenienza. Nessuna reference privata, nessuno stemma.

Budget: Free 90 crediti (saldo 2026-12-13: 90,00). Tetto di spesa pianificata 33,3; riserva minima 30 prima di valutare lo Starter. Starter ($19,99/360 crediti) solo se i gate della sezione sotto scattano e il proprietario approva.

| ID | Stato | Strumento / modello | Scopo (asset finale) | Prompt (sintesi, generico) | Preventivo | Costo reale | Risultato | Riutilizzabilità | Saldo dopo | Approvato da / data |
|---|---|---|---|---|---|---|---|---|---|---|
| G1 | PLANNED | create_image · Seedream 5 Lite 2K, 2:1 | Panorama notturno (cielo+bagliore) per lo sfondo | notte serena, orizzonte urbano lontano, tono blu-viola, nessun testo | 1,75 | — | — | Alta: sfondo di tutte le viste; formato 2:1 | — | — |
| G2 | PLANNED | create_image · Seedream 5 Lite 2K, 1:1 | Texture asfalto/parcheggio dall'alto, ripetibile | asfalto asciutto visto dall'alto, segni stradali sbiaditi, uniforme | 1,75 | — | — | Alta: parcheggi e viali | — | — |
| G3 | PLANNED | create_image · Seedream 5 Lite 2K, 1:1 | Texture cemento/acciaio ripetibile | cemento prefabbricato leggermente sporco, giunti, uniforme | 1,75 | — | — | Alta: gradinate, passerelle | — | — |
| G4 | PLANNED | create_3d_model · Tripo H3.1, prop 3K tri | Auto a basso numero di poligoni per parcheggi istanziati | utilitaria generica a 4 porte, colore neutro, senza marchi | 13,34 | — | — | Alta se la geometria regge: ×N istanze, tinte per istanza | — | — |
| G5 | PLANNED | create_image · GPT Image 2.6 (flare/sunburst), sfondo trasparente | Sagome di tifosi per i posti occupati | sagome frontali di spettatori seduti, colori sobri, trasparente | 4,5–9 | — | — | Media: sprite o texture atlas | — | — |
| R1–R2 | RESERVE | stessi strumenti | Ripetizioni se un asset non è utilizzabile | — | ≤ 20 | — | — | — | — | — |

Totale pianificato G1–G5: G1–G3 = 5,25 + G4 = 13,34 + G5 = 4,5–9 ⇒ **≈ 23–28 crediti**; con una ripetizione di G1–G3 (+5,25) **≤ 33**. I prezzi sono preventivi di 2026-12-13 su prompt analoghi (non ancora per i prompt finali).

## Gate per valutare lo Starter (tutti da approvare dal proprietario)
1. Riserva scesa sotto 15 crediti **e** almeno un asset G1–G5 ancora non utilizzabile; oppure
2. Serve un asset non preventivabile con la riserva (es. un secondo prop 3D HD), con costo già quotato.
Senza gate: nessun abbonamento. Nessun uso del website builder (addebito a consumo senza prezzo anticipato).
