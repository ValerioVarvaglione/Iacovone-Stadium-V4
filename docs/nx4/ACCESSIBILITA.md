# NX-4 · Accessibilità

Obiettivo WCAG 2.2 AA. Prove automatiche: `scripts/nx4/e2e.mjs a11y`, `phone`, `nogl`; risultati in `e2e/`.

| Verifica | Esito |
|---|---|
| Contrasto dei testi, 7 passi × 2 interfacce | almeno 4,5:1 (3:1 per i testi grandi) |
| Nome di ogni comando, titoli, lingua, gruppi | nessun errore |
| Percorso intero da tastiera, fino alla conferma (UI B) | completato |
| Fuoco visibile; passa al titolo a ogni passo | sì |
| Frecce fra i posti, Invio per scegliere | sì |
| Annunci per lettori di schermo | presenti |
| Bersagli su telefono (UI B, 6 passi) | almeno 44×44 px |
| Nessuno scorrimento orizzontale della pagina | verificato a 414 px |
| Movimento ridotto | niente intro, niente voli di camera |
| Percorso intero senza WebGL, UI A e B | completato |
| Stati riconoscibili senza colore | forma e segno diversi |

## Limiti
- **Non provato con VoiceOver, NVDA o persone con disabilità.** I controlli automatici non bastano a dichiarare la conformità.
- La griglia dei posti scorre in orizzontale dentro il proprio riquadro.
- La maniglia del pannello è alta 28 px, con area di tocco estesa. La stessa azione è disponibile da tastiera.
- La vista 3D ha solo una descrizione breve; le informazioni equivalenti stanno nella scheda del posto.
