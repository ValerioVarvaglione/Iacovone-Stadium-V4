# NX-4.2 · Rapporto

Concept visivo non ufficiale, nessuna vendita reale. Ramo `release/nx4-2`, sito in `/nx4-2/`, confronto in `/nx4-2/confronto/`.
Non esisteva un piano NX-4.2 precedente: valgono i vincoli dei documenti NX-4.1 e NX-4.1.1.

## Richieste e stato

| Punto | Fatto | Non fatto o parziale |
|---|---|---|
| 1. Automobili | cinque tipi, 421 auto, tre livelli di dettaglio, vetri, fari, specchietti, ombra a terra, nessun marchio | disegnate dal programma, non GLB: motivi in `SCELTE.md` |
| 2. Terreno | asfalto, cemento, terra, erba spontanea, marciapiedi, cordoli, parcheggi e strisce con materiali distinti e variazioni di colore | |
| 3. Ambiente | 121 lampioni, 42 segnali stradali, 353 piccoli arredi fra cui dissuasori, 677 elementi sui tetti, manto del Campo B | recinzioni, balconi, infissi e ombre alla base degli edifici non rifatti; pini e ulivi toccati solo in parte |
| 4. Identità | tema pubblico rifinito; tema con stemma solo in locale, fuori da Git | il sito del club pubblica lo stemma solo come PNG e JPG, senza vettoriale né condizioni d'uso; i social non sono stati analizzati |
| 5. Caratteri | quattro proposte provabili, WOFF2 locali, licenza OFL | |
| 6. Fotorealismo | parapetti in vetro, panchine, erba vicina, zoom più ampio e progressivo | facciata microforata e seggiolini invariati |
| 7. Cinema | comandi a richiesta, giro lento, zoom, ritorno all'acquisto | |
| 8. Prestazioni | quattro livelli, misure in `SCELTE.md` | telefoni solo emulati |
| 9. Confronto | camere sincronizzate, video, giorno, tramonto, notte, caratteri, computer e telefono | foto reali e temi A/B solo nella copia locale |

## Invariati

I 15.512 posti: codici, coordinate, orientamento e prezzi hanno la stessa impronta della 4.1.1. Invariati anche forma dello stadio e viste dal sedile.

## Prove

| Dove | Esito |
|---|---|
| Unitarie | 313: 310 superate, 3 saltate |
| Chromium sul Mac, separato | 104 su 104; suite completa 317 su 317 |
| Chromium su Linux senza scheda grafica | 104 su 104 in un giro; nel successivo 7 NO della prova stessa (la macchina non disegnava, il messaggio era già sparito), poi corretta |
| Firefox su Linux | 101 su 101; sessione lunga non finita nel tempo dato |
| iPhone simulato | 25 su 25 |
| Chrome su Android emulato | 28 su 28; in un giro precedente il 3D si era fermato passando alla notte ed era ripartito da solo |
| WebKit | avvio, luci, acquisto, schermi e durata superati; errori e recupero superati solo sulla 4.1.1, che ha lo stesso codice di recupero |
| Safari sul Mac | non eseguita: macchina non assegnata da GitHub |
| Sito pubblicato | 528 file su 528 uguali, acquisto e luci 27 su 27, Cinema 25 su 25 |

## Limiti


- Nessuna prova su un telefono vero: iPhone simulato e Android emulato.
- Il livello massimo ha tenuto 60 fotogrammi al secondo su un MacBook Air M1 in tre prove; in una prova precedente era sceso a 30. Per questo non parte mai da solo.
- Lo stemma e i colori del club non si possono pubblicare senza autorizzazione scritta della società.
