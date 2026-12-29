# Sostegni del tetto, angoli e schermo: modello contro reference (2026-12-29)

Fonte: reference private in sola lettura (foto 2, 8, 9, 11; filmato 13; filmato 14 a 57 s). Nessuna immagine è copiata nel repository. Misure del modello lette nel viewer (`public/nx2`). La tabella descrive il modello **prima** della correzione dei sostegni (in fondo).

| Tema | Reference | Modello | Classe |
|---|---|---|---|
| Sostegni del tetto | Dietro il muro in fondo all'anello superiore; **nessun pilone fra i posti** | 64 montanti (`V10I_truss_masts`, y 17→21) **davanti** all'ultima fila: 1,05 m nelle curve di estremità, 2,9 m sui lati lunghi, 3,8 m negli angoli (una prima stima di «circa 4,5 m» era errata); 224 posti delle file 9–12 a meno di 1,2 m | OBSERVED (più immagini indipendenti) → **difetto del modello** |
| Anello superiore negli angoli | Interrotto in almeno due angoli: torri a traliccio e grande schermo sopra l'anello inferiore | Continuo nei quattro angoli: **1.440 posti** nelle curve d'angolo (774 liberi nella demo) | OBSERVED per due angoli, ESTIMATED per gli altri due |
| Tabelloni | Un grande schermo visto in un angolo privo di posti superiori | Due tabelloni (SE, NE) che coprono il campo a 240 posti (≥ 20 %) | OBSERVED per lo schermo; secondo schermo UNKNOWN |
| Tunnel giocatori | Nelle immagini esaminate non si vede un volume alto 3 m che sporge davanti a una tribuna; gli accessi sono ricavati nella gradinata | `DETAIL_player_tunnel_*` sporge dalla Est (58 posti ≥ 20 %) | UNKNOWN (nessuna vista ravvicinata di tutti i lati) |

## Correzione applicata: sostegni (2026-12-29)
`scripts/next/move-masts.mjs` sposta i 64 montanti dietro l'ultima fila (0,8–4,2 m verso l'esterno) e li ricollega alla testa precedente con un traverso sopra la testa degli spettatori. Cambia solo quella mesh di `public/nx2/nx-truss.glb` (768 → 1.536 triangoli, +25 KB).
- Spazio disponibile prima del rivestimento: 0,5–2,4 m dal centro dell'ultimo posto. Spessore del montante 0,07–1,0 m; **ai quattro angoli diagonali è una lama di 7 cm** perché non ci sta altro.
- Misura su tutti i 15.512 posti (`warn-truth.mjs`, desktop): con ≥ 20 % del campo coperto **684 → 312** (pilone 386 → **0**; tabelloni 254; tunnel 58). Liberi senza avviso: 0. Falsi allarmi: 0. Posti sepolti: 0.
- `public/nx2` non è in git. Dopo averlo rigenerato (`glb-split-experiment.mjs work/nx2/nx2-web.glb public/nx2`) va rilanciato `move-masts.mjs`. Il sorgente Blender non è stato modificato.

## Ancora aperto
- **Profondità dell'anello superiore (difetto del modello):** sui lati lunghi il fondale a rete (`V10I_back_screen`) passa davanti all'ultima fila, e le ultime file arrivano quasi al rivestimento: la gradinata è più profonda di quanto l'involucro consenta. Non corretto.
- Angoli, secondo tabellone e tunnel: decisione a parte; toccano l'inventario dei posti (gli identificativi vanno conservati; si possono segnare «non vendibili»).
