# NX-4 · Inventario dei posti

Riconteggio indipendente: `node scripts/nx4/inventory.mjs` (da `outputs/iacovone-viewer`). Elenchi completi in `inventario.json`.

## Tre livelli separati

| Livello | Quantità | Cosa significa |
|---|---|---|
| Identificativi storici | 15.512 | l'inventario approvato, impronta `0baa14cd…e0ce6` invariata |
| Sedili nel modello 3D | 21.466 | posizioni simulate, **non** sono posti in vendita |
| Identificativi con un sedile | 15.158 | gli unici che si possono scegliere |
| Sedili senza identificativo | 6.308 | visibili, scuri, non selezionabili |

## 354 posti senza luogo
Tutti nell'anello superiore: Tribuna Ovest 236, Curva Nord 59, Curva Sud 59. Il modello corretto ha 11 file, l'inventario storico 12. Stato «Mappatura da verificare»: **mai in vendita**, in nessuna partita. Nessuna posizione è stata inventata.

## 717 coppie separate su 14.903
| Motivo | Coppie |
|---|---|
| un corridoio passa in mezzo | 373 |
| almeno uno dei due posti non ha un luogo | 344 |

L'elenco coincide, identificativo per identificativo, con quello di NX-3.3. Conseguenza: due numeri consecutivi non bastano. La ricerca propone solo sedili della stessa fila fisica a meno di 75 cm.

## Blocchi
44 blocchi ricavati dai corridoi del modello. Una fila continua non viene mai divisa. **I numeri dei blocchi sono nostri**: non esiste una pianta ufficiale pubblica.

## Stati, in una partita di prova
| Stato | Campionato | Coppa | Amichevole |
|---|---|---|---|
| Disponibile | 9.008 | 12.466 | 7.236 |
| Abbonato | 3.340 | 0 | 0 |
| Occupato | 2.325 | 2.175 | 527 |
| Temporaneamente riservato | 113 | 145 | 93 |
| Non in vendita | 372 | 372 | 7.302 |
| Mappatura da verificare | 354 | 354 | 354 |

Vendite e abbonati sono **simulati**. L'accessibilità è un'informazione a parte, non uno stato: 18 posti dimostrativi, da sostituire con quelli veri. Gli abbonati cambiano per partita e non hanno alcun dato personale.

## Capienza
| Fonte | Dato |
|---|---|
| Agibilità, stampa del 2/12/2026 | 19.996 |
| Progetto, stampa | 16.306 |
| Inventario storico | 15.512, origine non documentata |
| Sedili del modello | 21.466 |

Nessun numero è stato forzato. **Serve la pianta ufficiale** con settori, file, numeri e posti accessibili.
