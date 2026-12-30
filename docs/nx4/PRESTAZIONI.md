# NX-4 · Prestazioni

Mac M1 con 8 GB, Chrome con GPU reale, pagina costruita, prove una alla volta (`scripts/nx4/measure.mjs`, dati in `bench/`). **«Telefono» è un formato emulato su questo Mac: non è una prova su iPhone.**

| Obiettivo | Esito |
|---|---|
| Interfaccia pronta entro 1 s in locale | **0,11 s**, raggiunto |
| p95 ≤ 16,7 ms su computer | **12,1 ms** nel caso peggiore, raggiunto (E: 15,6) |
| p95 ≤ 33,3 ms su telefono vero | **NON MISURATO**: serve l'iPhone 11 |
| Download vicino a E | **3,97 MB** (E: 5,19), raggiunto |
| Nessun blocco durante la scelta | raggiunto: 0 blocchi nelle transizioni |
| Nessuna perdita di memoria | raggiunto: stabile dopo 92 giri |
| Meno memoria grafica | **non raggiunto** su computer: 170,6 MB contro 168. Al tramonto e di notte 203,5 |

## Avvio, mediana di 3 prove
| | Computer | Telefono emulato |
|---|---|---|
| Interfaccia, a freddo | 111 ms | 122 ms |
| Stadio 3D, a freddo | 2,88 s | 2,78 s |
| Stadio 3D, a caldo | 0,65 s | 0,52 s |
| Blocco più lungo, durante il caricamento del 3D | 631 ms | 628 ms |
| Scaricato | 3,97 MB | 2,97 MB |
| Primo tocco mentre il 3D si carica | 20 ms | 99 ms |

Il blocco di circa 0,6 s capita una volta, mentre la scheda grafica prepara i materiali: un tocco in quell'istante risponde in ritardo. La rete non è compresa.

## Disegno, p50 / p95 in ms
| Vista | Giorno | Tramonto | Notte | Chiamate | Triangoli |
|---|---|---|---|---|---|
| Panoramica | 6,1 / 10,1 | 5,7 / 7,5 | 9,4 / 11,2 | 54–61 | 471 mila |
| Tribuna | 9,6 / 10,8 | 5,8 / 9,1 | 9,5 / 11,4 | 95–102 | 411 mila |
| Blocco | 8,5 / 11,2 | 4,1 / 6,0 | 7,7 / 10,3 | 44–51 | 548 mila |
| Posto | 9,1 / 11,6 | 9,7 / 12,1 | 9,3 / 11,9 | 91–98 | 589 mila |

Telefono emulato: p95 peggiore 11,7 ms, texture 72,7–81,7 MB.

**Transizioni vere:** 682 fotogrammi, p95 16,7 ms (60 al secondo), massimo 16,8.

## Uso prolungato
| | Prima | Dopo 40 giri | Dopo 80 giri |
|---|---|---|---|
| Memoria JavaScript | 40,0 MB | 40,9 MB | 41,1 MB |
| Geometrie | 54 | 281 | 281 |
| Texture | 28 | 28 | 28 |

Un giro è tribuna, blocco, scelta, vista, rimozione e cambio luce. Le geometrie crescono la prima volta che una zona viene vista, poi restano ferme.

## Rete lenta
Prova `e2e.mjs slow`: 1,6 Mbit/s, 150 ms di latenza, memoria vuota, formato telefono emulato, file non compressi.

| | |
|---|---|
| Prima immagine a schermo | circa 0,7 s |
| Interfaccia utilizzabile | circa 3,4 s |
| Stadio 3D | circa 18 s |

L'obiettivo di 1 s vale quindi in locale, **non** su rete lenta. Si possono scegliere due posti e arrivare al riepilogo prima che il 3D sia arrivato, e il riepilogo resta intatto quando arriva.

## Adattamento
Risoluzione dinamica, profilo ridotto su telefono, 3D in pausa a pagina nascosta, riavvio se la scheda grafica si interrompe, pianta 2D se il 3D manca.
