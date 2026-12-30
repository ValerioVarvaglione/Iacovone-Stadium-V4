# NX-4 · Analisi dell'esperienza

Fonti: apertura delle versioni V4–NX-2 (`docs/nx3/AUDIT.md`), mappe 3DDV di altri stadi (`docs/COMPETITOR_UX_AUDIT.md`), un modello di biglietteria sportiva (`docs/next-experience/FLOODLIT_E_PIANO_STARTER.md`). Sono osservazioni di interfaccia. **Non esistono dati di vendita** né prove con utenti.

## Funzioni delle versioni precedenti

| Funzione | Dove c'era | In NX-4 |
|---|---|---|
| Passi guidati settore → area → posto | V9, V10 R3; persa in NX-2 | tornata, con blocchi e ritorno indietro senza perdere la scelta |
| Scelta diretta sul sedile 3D | NX-2 | mantenuta |
| Pianta 2D | V10 R3, NX-2 | rifatta: completa anche senza 3D |
| Vista dal posto | V10 R3, NX-2 | rifatta: occhio sul posto vero, nessuno spostamento per evitare ostacoli |
| Più posti insieme | NX-2, anche trascinando un riquadro | per numero di biglietti, con vicinanza verificata. **Il riquadro è stato tolto**: su telefono confligge con lo scorrimento |
| Giorno e notte | V10 R3 | giorno, tramonto, notte |
| Intro | V9, V10 R3 | rifatta, si salta subito, una volta per browser |

## Ostacoli trovati e risposta

| Ostacolo | Risposta |
|---|---|
| Bisogna aspettare il 3D prima di fare qualcosa | l'interfaccia parte da sola; il 3D arriva dopo |
| Per arrivare a un posto servono zoom e mira | area → blocco → posto con tocchi su elementi grandi |
| Chi vuole solo «due posti buoni» deve esplorare | biglietti, prezzo, «Trova i posti migliori» |
| Numeri consecutivi non sono sempre vicini | la vicinanza si misura sui sedili, mai sui numeri |
| Non si sa quanto si spende | prezzo su tribune, blocchi, posto e barra fissa; costi demo separati |
| Un posto sparisce e non si capisce perché | avviso con il posto vicino più simile, da prendere con un tocco |
| Stati riconoscibili solo dal colore | forma e segno diversi per ogni stato |

## Percorsi

- **Rapido:** partita, numero di biglietti, prezzo, proposta, conferma. 3 tocchi se vanno bene i valori iniziali.
- **Diretto:** partita, area, blocco, posto. 4 tocchi.
- **Indietro:** pulsante, passaggi in alto e tasto del browser. La scelta resta.
- Ogni passo ha un indirizzo proprio: si può ricaricare o condividere.
