# V10 — Benchmark «3D Digital Venue» (video pubblico, solo osservazione)

Stato: 2026-12-10. Fonte: video YouTube «Mestalla Stadium 3D Map» del canale 3D Digital Venue (id y0vIYVJwWEs, durata 74,8 s, 1080×720). Visto nel browser integrato (cookie non essenziali rifiutati, un annuncio saltato), riga per riga con campionamento di fotogrammi a bassa risoluzione (≈384×216). **Nessun file è stato scaricato, nessun fotogramma è conservato nel repository, nessun codice né asset sono stati copiati.** Le osservazioni sono mie e di bassa risoluzione: tutto ciò che non si distingue a quella risoluzione è dichiarato come non valutabile.

## Che cosa mostra (OSSERVATO)
| Tempo (s) | Contenuto |
|---|---|
| 3–12 | panoramica aerea dello stadio: modello dall'alto con interfaccia «3D seatmap», selettore di settore e bottone «eventi»; il modello è chiaro e leggibile (prato verde saturo, gradinate arancio/rosso, tetto grigio) |
| ≈20 | transizione attraverso il nero, poi ingresso nella visuale del posto |
| 22–47 | visuale dal posto (settore, fila e posto in alto), sfondo che appare dopo il nero; in basso a sinistra una **mini-mappa** del settore con il posto evidenziato |
| 40, 47 | panorami ruotati: prima il campo e la gradinata opposta con cielo e nuvole, poi una vista laterale lungo la fila di sedili |
| 56–71 | stesso posto, la vista panoramica ruota lentamente; compaiono parapetto trasparente e **una porta lontana** (cornice bianca) |
## Confronto con le richieste
| Aspetto | Valutazione |
|---|---|
| Leggerezza dei movimenti | pochi movimenti, lenti, a ritmo costante; nessun volo lungo; la transizione è un taglio/dissolvenza al nero invece di un volo continuo |
| Transizioni tra visuali | dissolvenza al nero tra panoramica e posto: efficace e leggera, ma **non** un viaggio spaziale; il nostro Camera Engine con volo continuo è più ricco, purché breve |
| Porte da calcio | solo una cornice bianca lontana (71 s): **rete e profondità non valutabili** a questa risoluzione |
| Reti | non valutabili |
| Qualità del prato | ben riconoscibile: strisce di rasatura larghe e un verde ricco; sul modello la profondità del prato non è giudicabile da fermi |
| Visuale dal posto | è una **vista panoramica a punto fisso** (cielo con nuvole, sedili vicini nitidi, gradinata opposta con dettaglio elevato): non si capisce da questo video se sia un panorama fotografico o un rendering; per natura è statica salvo rotazione |
## Che cosa ne ricavo per V10 (decisioni mie, da non confondere con approvazioni)
1. Mantenere Three.js in tempo reale e il volo continuo del Camera Engine, ma **accorciare** i voli e usare ritmi lenti e costanti.
2. La **mini-mappa** del settore con il posto evidenziato nella visuale dal posto è un'idea utile: nel nostro viewer esiste già la mappa SVG; verificare se mostrarla anche dentro la vista dal posto (compito UX, non in questo ciclo).
3. Il cielo con nuvole e la luce naturale nella visuale dal posto contano molto per il realismo: ciò va nel pilota luce (`V10_LIGHTING_REPORT.md`).
4. Rete e porta: da modellare solo con evidenza fotografica del Iacovone (nel filmato del drone non compaiono): non inventare.
Nessuna asserzione su prestazioni o tecnologia del loro prodotto: il video non lo permette.
