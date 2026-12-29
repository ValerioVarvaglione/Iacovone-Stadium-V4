# Sostegni del tetto, angoli e schermo: modello contro reference (2026-12-29)

Fonte: reference private in sola lettura (foto 2, 8, 9, 11; filmato 13; filmato 14 a 57 s). Nessuna immagine è copiata nel repository. Misure del modello lette nel viewer (`public/nx2`). Nessuna modifica al modello.

| Tema | Reference | Modello | Classe |
|---|---|---|---|
| Sostegni del tetto | Dietro il muro in fondo all'anello superiore; **nessun pilone fra i posti** | 64 montanti (`V10I_truss_masts`, y 17→21) circa 4,5 m **davanti** all'ultima fila; 224 posti delle file 9–12 a meno di 1,2 m | OBSERVED (più immagini indipendenti) → **difetto del modello** |
| Anello superiore negli angoli | Interrotto in almeno due angoli: torri a traliccio e grande schermo sopra l'anello inferiore | Continuo nei quattro angoli: **1.440 posti** nelle curve d'angolo (774 liberi nella demo) | OBSERVED per due angoli, ESTIMATED per gli altri due |
| Tabelloni | Un grande schermo visto in un angolo privo di posti superiori | Due tabelloni (SE, NE) che coprono il campo a 240 posti (≥ 20 %) | OBSERVED per lo schermo; secondo schermo UNKNOWN |
| Tunnel giocatori | Nelle immagini esaminate non si vede un volume alto 3 m che sporge davanti a una tribuna; gli accessi sono ricavati nella gradinata | `DETAIL_player_tunnel_*` sporge dalla Est (58 posti ≥ 20 %) | UNKNOWN (nessuna vista ravvicinata di tutti i lati) |

## Conseguenze
- Gli avvisi «pilone» (386 posti con ≥ 20 % del campo coperto) nascono dal modello, non dallo stadio.
- Correzione proposta: spostare i 64 montanti dietro l'ultima fila (≈ 5 m verso l'esterno), solo nel modello NX-2, e rimisurare con `scripts/next/warn-truth.mjs`. Da verificare che restino dentro la pelle esterna.
- Angoli e schermo sono una decisione a parte: toccano l'inventario dei posti (gli identificativi vanno conservati; si possono segnare «non vendibili»).
