# V5.1 — analisi architettonica

3 dicembre 2026. Baseline: snapshot V4 fornito nella cartella `outputs/`. La cronologia originale con commit `0b9b8ea` è arrivata nell'archivio `cronologia-git.tar.gz` durante l'esecuzione; il suo albero è identico allo snapshot. Il branch V5.1 deriva dal commit originale.

## Confronto delle due fotografie con V4

| Elemento | Evidenza | V4 | Correzione V5.1 | Stato |
|---|---|---|---|---|
| Silhouette | Foto aerea originale: perimetro rettangolare raccordato, raccordi ampi, apertura centrale | Forma generale riconoscibile ma spigoli sfaccettati e corpo laterale a bande uniformi | Campionamento continuo del perimetro e pannelli con sezioni lievemente variabili; quote esterne e apertura conservate perché non esiste una tavola quotata confrontabile | OBSERVED per forma, ESTIMATED per quote |
| Copertura | Foto aerea originale: manto chiaro e nervature; foto notturna: manto scuro con struttura visibile attorno al vuoto | Una grande superficie liscia, bordo interno sottile | Pannelli metallici divisi in campate, giunti e nervature; bordi esistenti mantenuti come profilo | OBSERVED per disegno generale, ESTIMATED per passo |
| Facciata | Foto aerea/notturna: pelle metallica continua ma non piatta; descrizione del progettista: lamiera stirata/forata a tagli inclinati e sezioni variabili | Una superficie piena uniforme, tinta fredda e riflessi da plastico | Moduli con giunti reali, profondità e finitura zincata satinata, senza inventare un pattern esecutivo di fori | VERIFIED per tipologia, ESTIMATED per modulo |
| Basamento | Foto aerea: spazio aperto fra sostegni e ombre sotto il volume; foto notturna: struttura leggibile alle estremità | Poche colonne ai soli raccordi; plinto continuo e grande piattaforma piatta | Sostegni ripetuti lungo il perimetro, architrave, piedritti e aperture arretrate | OBSERVED per apertura, ESTIMATED per dettagli |
| Reticolari | Foto notturna e foto Gaballo: elementi ravvicinati, struttura spaziale a sbalzo | Batch unico con ingombro verticale anomalo; aste poco leggibili | Rifare aste e nodi in un mesh unico con limiti geometrici entro il tetto, senza elementi sporgenti | VERIFIED per tipologia, ESTIMATED per geometria |
| Materiali | Facciata zincata e pannelli metallici dichiarati da Gaballo; fotografie originali | Metallico azzurrato, rugosità bassa e variazione superficiale debole | Mappe procedurali originali di colore, roughness e normal, metalness e riflessione calibrate nel viewer | VERIFIED per famiglia, ESTIMATED per parametri |

Le foto originali sono `~/Desktop/iacovone-6.jpg` e `~/Desktop/777825442_122188180982650599_2376001546580180351_n.jpg`; la loro data e il metodo di produzione non sono accertati. Le immagini del progettista descrivono l'intento di progetto, non una misura dello stato costruito. Nessuna fotografia viene usata come texture.

## Fonti tecniche

- [Gaballo Engineering](https://gaballoengineering.it/stadio-e-iacovone/): pannelli metallici di copertura, travi reticolari spaziali a sbalzo, pelle in lamiera stirata zincata.
- [Cecchetto&Associati](https://www.cecchettoassociati.com/news/stadio-taranto-giochi-mediterraneo-2026/): sezioni variabili, modularità, lamiera stirata e forata con tagli inclinati, trasparenza dipendente dalla vista.
- [Commissario Giochi del Mediterraneo](https://commissariogiochimediterraneo.it/progetto/stadio-erasmo-iacovone/): progetto di ristrutturazione e organizzazione degli accessi.
- [Reference board V4](../outputs/REFERENCE_BOARD_V4.md): distingue immagini originali, cantiere, rendering e cartografia.

## Limiti di fedeltà

Mancano tavole esecutive quotate della facciata, misure dei moduli, campionature dei materiali e fotografie ravvicinate di tutte le fronti. Il modello non va presentato come as-built metrico. Coordinate dei settori e dei posti, Campo B e 661 edifici V4 non richiedono correzioni in questa milestone.
