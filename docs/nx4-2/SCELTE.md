# NX-4.2: scelte tecniche

## Automobili: disegnate dal programma, non GLB

| | GLB pronti | Blender ed esportazione | Disegnate dal programma |
|---|---|---|---|
| Peso da scaricare | 0,5–3 MB per cinque modelli | 0,3–1 MB | 0 (è codice, circa 10 KB) |
| Licenza | da verificare una per una, spesso con marchi riconoscibili | del progetto | del progetto |
| Tre livelli di dettaglio | da ricavare | da esportare | dallo stesso profilo |
| Dettaglio massimo | il più alto | alto | medio, giusto per le distanze che la camera raggiunge |

Limite: a meno di due metri la carrozzeria resta più semplice di un modello fatto a mano. La camera della pagina non arriva così vicino.

## Livelli di dettaglio

| Livello | Quando | Cosa cambia |
|---|---|---|
| Leggero | telefoni con 3 GB o meno, oppure 4 core o meno, o dopo arresti ripetuti | meno pixel, auto sempre leggere, niente arredi minori |
| Telefono | gli altri telefoni | auto leggere, terreno completo |
| Computer | predefinito da computer | auto vicine dettagliate, arredi, tetti |
| Massimo | solo a richiesta | più pixel e più auto dettagliate |

Il livello si sceglie anche a mano dal pannello delle informazioni o con `?q=light`, `mobile`, `high`, `max`. Il massimo non parte mai da solo.

## Ambiente

Le auto seguono il lato destro della carreggiata e i posti segnati. `test/nx4/street.test.js` controlla che nessuna auto ne tocchi un'altra, un edificio, lo stadio o il Campo B.
La stessa prova confronta i 15.512 posti con l'impronta della 4.1.1: identici.

## Misure

Mediana di tre prove in serie su MacBook Air M1, linea 4G simulata. Telefono emulato, non un telefono vero. Dati in `bench/misure.jsonl`.

| Versione e livello | 3D pronto (4G) | Scaricato | Un’immagine | Fotogrammi al secondo | Chiamate | Triangoli | Texture |
|---|---|---|---|---|---|---|---|
| 4.1.1, computer | 4,3 s | 3,2 MB | 10,5 ms | 60 | 54 | 470.529 | 137 MB |
| 4.2, computer | 4,5 s | 3,3 MB | 10,5 ms | 60 | 63 | 634.759 | 152 MB |
| 4.2, massimo | 4,7 s | 3,3 MB | 18,5 ms | 60 | 258 | 708.447 | 197 MB |
| 4.1.1, telefono | 3,7 s | 2,7 MB | 9,5 ms | 60 | 52 | 461.333 | 64 MB |
| 4.2, telefono | 3,9 s | 2,8 MB | 10,7 ms | 60 | 58 | 610.373 | 68 MB |
| 4.2, leggero | 3,8 s | 2,8 MB | 9,2 ms | 60 | 56 | 490.785 | 68 MB |
